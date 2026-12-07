import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import type { Pool, PoolClient, QueryResultRow } from "pg";
import {
  canonicalConversationUsers,
  validateDashboardTheme,
  validateWeeklyTimetable,
} from "./collaboration-validation.js";
import {
  BOARD_MEETING_JOIN_EARLY_MINUTES,
  canJoinBoardMeetingAt,
  canJoinBoardMeeting,
  canManageBoardMeeting,
  getGroupDeletionAction,
  normalizeBoardMeetingSchedule,
  normalizeBoardMeetingInvitees,
} from "./board-meetings.js";
import {
  getRecordingStorageErrorDetails,
  isLegacyCloudinaryRecordingUrl,
  recordingStorage,
} from "./recording-storage.js";
import {
  authorizeLiveSessionJoin,
  transitionLiveSessionStatus,
} from "./live-session-validation.js";
import {
  isRecordingCleanupCandidate,
  moveRecordingToTrash,
  permanentlyDeleteFailedRecording,
  permanentlyDeleteRecordingFromTrash,
} from "./recording-trash.js";
import { validateRecordingTitle } from "./recording-title.js";
import { listWeeklyLiveAttendance } from "./weekly-live-attendance.js";
import {
  markBoardMeetingParticipantJoined,
  listLiveSessionAttendees,
  markLiveSessionParticipantJoined,
  markLiveSessionParticipantLeft,
} from "./live-session-attendance.js";
import { validateMessageAttachment } from "./message-validation.js";
import {
  canShowLiveClassChatEmail,
  isLiveClassChatMessageId,
  normalizeLiveClassChatBody,
} from "./live-session-chat.js";
import {
  isPeerMediaUuid,
  normalizePeerMediaSignal,
} from "./live-session-peer.js";
import { buildLiveClassIceConfiguration } from "./live-class-ice.js";

interface CollaborationAccount {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_frozen: boolean;
  must_change_password: boolean;
  account_status?: string;
}

interface CollaborationServices {
  pool: Pool;
  scheduleBackgroundTask: (task: () => Promise<void>) => void;
  getAccountForSession: (request: Request) => Promise<CollaborationAccount | null>;
  hasSameOrigin: (request: Request) => boolean;
  jsonResponse: (status: number, value: object, headers?: HeadersInit) => Response;
  safeLogFailure: (operation: string, error: unknown) => void;
  getMessageAttachmentMaxBytes: () => number;
  uploadPrivateCloudinaryFile: (
    file: File,
    userId: string,
    category: "message-attachments",
    validatedFile: { contentType: string; format: string; filename: string },
  ) => Promise<{ publicId: string; format: string }>;
  destroyPrivateCloudinaryAsset: (publicId: string) => Promise<void>;
  cloudinaryParameterSignature: (parameters: Record<string, string>) => string;
}

interface PeerConversationRow extends QueryResultRow {
  id: string;
  conversation_kind: "tutor" | "classmate";
  programme_id: string;
  programme_title: string;
  user_one_id: string;
  user_two_id: string;
  partner_id: string;
  partner_name: string;
  partner_email: string;
  partner_role: string;
  last_message_at: Date | null;
  last_body: string | null;
  unread_count: string;
}

const MAX_CHAT_BODY_LENGTH = 2000;
const MAX_CHAT_FILES = 5;
const MAX_CHAT_TOTAL_BYTES = 100 * 1024 * 1024;
// Rotate before Vercel's 300-second function cap; EventSource reconnects on EOF.
const COLLABORATION_EVENT_STREAM_LIFETIME_MS = 240_000;
const ADMIN_EVENT_CHANNEL = "tgf_chat_admin";
const CAMEROON_TIMEZONE = "Africa/Douala";
let lastLiveClassIceWarning = "";

function getLiveClassIceConfiguration() {
  const configuration = buildLiveClassIceConfiguration();
  const warning = configuration.warnings.join(" ");
  if (warning && warning !== lastLiveClassIceWarning) {
    console.warn("[live-class-media] " + warning);
  }
  lastLiveClassIceWarning = warning;
  return configuration;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

async function isBoardMeetingInvitee(
  sessionId: string,
  userId: string,
  services: CollaborationServices,
): Promise<boolean> {
  const result = await services.pool.query(
    `SELECT 1
     FROM tgf_live_session_invites invite
     JOIN tgf_board_meetings meeting ON meeting.session_id = invite.session_id
       AND meeting.deleted_at IS NULL
     JOIN tgf_users teacher ON teacher.id = invite.user_id
       AND teacher.role = 'teacher' AND teacher.account_status = 'active'
       AND teacher.is_frozen = FALSE AND teacher.must_change_password = FALSE
     WHERE invite.session_id = $1 AND invite.user_id = $2`,
    [sessionId, userId],
  );
  return Boolean(result.rowCount);
}

async function expireBoardMeetings(
  services: CollaborationServices,
  sessionId?: string,
): Promise<void> {
  const expired = await services.pool.query<{
    id: string;
    host_user_id: string | null;
  }>(
    `UPDATE tgf_live_sessions
     SET class_status = 'ended',
         ended_at = COALESCE(ended_at, NOW()),
         recording_status = CASE
           WHEN recording_status = 'recording' THEN 'uploading'
           ELSE recording_status
         END,
         updated_at = NOW()
     WHERE session_kind = 'board'
       AND (
         (class_status = 'live' AND ended_at IS NULL
           AND max_end_at IS NOT NULL AND max_end_at <= NOW()) OR
         (class_status = 'scheduled' AND EXISTS (
           SELECT 1 FROM tgf_board_meeting_schedule schedule
           WHERE schedule.session_id = tgf_live_sessions.id
             AND schedule.scheduled_start_at +
               ((schedule.duration_minutes + 15) * INTERVAL '1 minute') <= NOW()
         ))
       )
       AND ($1::uuid IS NULL OR id = $1)
     RETURNING id, host_user_id`,
    [sessionId && isUuid(sessionId) ? sessionId : null],
  );
  for (const meeting of expired.rows) {
    await services.pool.query(
      `UPDATE tgf_live_session_attendance
       SET total_seconds = total_seconds +
             GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - current_joined_at)))::integer),
           current_joined_at = NULL, last_left_at = NOW()
       WHERE session_id = $1 AND current_joined_at IS NOT NULL`,
      [meeting.id],
    );
    await services.pool.query(
      "DELETE FROM tgf_live_class_media_signals WHERE session_id = $1",
      [meeting.id],
    );
    await services.pool.query(
      "DELETE FROM tgf_live_class_media_participants WHERE session_id = $1",
      [meeting.id],
    );
    await services.pool.query(
      `DELETE FROM tgf_notifications
       WHERE notification_type = 'live-class-invitation'
         AND data ->> 'liveSessionId' = $1`,
      [meeting.id],
    );
    const invitees = await services.pool.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [meeting.id],
    );
    const recipients = invitees.rows.map((invitee) => invitee.user_id);
    if (meeting.host_user_id) recipients.push(meeting.host_user_id);
    recipients.push("administrator");
    await Promise.all(recipients.map((recipient) =>
      publishCollaborationEvent(services.pool, recipient, "live-session-ended", meeting.id)));
  }
}

interface LiveClassChatSession extends QueryResultRow {
  id: string;
  room_name: string;
  session_kind: "course" | "board";
  programme_id: string | null;
  teacher_id: string | null;
  host_user_id: string | null;
  started_at: Date | null;
  ended_at: Date | null;
  class_status: "scheduled" | "live" | "ended" | "cancelled";
  scheduled_start_at: Date | null;
  duration_minutes: number | null;
  server_now: Date;
}

interface LiveClassChatMessageRow extends QueryResultRow {
  id: string;
  sender_user_id: string | null;
  sender_name: string;
  is_board_host: boolean;
  body: string;
  created_at: Date;
  full_name: string;
  email: string;
  profile_photo_url: string;
  teacher_profile_visible: boolean;
  gender: string;
  role: string;
}

async function getLiveClassChatSession(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<LiveClassChatSession> {
  await expireBoardMeetings(services, sessionId);
  const result = await services.pool.query<LiveClassChatSession>(
    `SELECT session.id, session.room_name, session.session_kind, session.programme_id,
            session.teacher_id, session.host_user_id, session.started_at, session.ended_at,
            session.class_status, schedule.scheduled_start_at, schedule.duration_minutes,
            NOW() AS server_now
     FROM tgf_live_sessions session
     LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
     WHERE session.id = $1 AND (
       session.session_kind = 'course' OR EXISTS (
         SELECT 1 FROM tgf_board_meetings meeting WHERE meeting.session_id = session.id
       )
     )`,
    [sessionId],
  );
  const session = result.rows[0];
  if (!session) throw Object.assign(new Error("This live class was not found."), { status: 404 });
  if (session.session_kind === "board") {
    const isInvitee = account.role === "teacher"
      ? await isBoardMeetingInvitee(sessionId, account.id, services)
      : false;
    if (canJoinBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: session.host_user_id,
      isInvitee,
    })) {
      if (canJoinBoardMeetingAt({
        classStatus: session.class_status,
        scheduledAt: session.scheduled_start_at?.toISOString(),
        durationMinutes: Number(session.duration_minutes),
        now: session.server_now.getTime(),
      })) return session;
      throw Object.assign(new Error("This meeting chat is available 15 minutes before the scheduled start."), { status: 409 });
    }
    throw Object.assign(new Error("Only the meeting administrator and invited teachers can access this chat."), { status: 403 });
  }
  if (account.role === "administrator" ||
      (account.role === "teacher" && account.id === session.teacher_id)) {
    return session;
  }
  if (account.role === "learner") {
    const enrollment = await services.pool.query(
      `SELECT 1
       FROM tgf_enrollments enrollment
       JOIN tgf_users learner ON learner.id = enrollment.user_id
       WHERE enrollment.user_id = $1 AND enrollment.programme_id = $2
         AND enrollment.approval_status = 'approved'
         AND learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE`,
      [account.id, session.programme_id],
    );
    if (enrollment.rowCount === 1) return session;
  }
  throw Object.assign(new Error("You are not enrolled in this course."), { status: 403 });
}

function liveClassChatMessageForViewer(
  row: LiveClassChatMessageRow,
  account: CollaborationAccount,
): Record<string, unknown> {
  const showAllEmails = process.env.LIVE_CLASS_CHAT_SHOW_STUDENT_EMAILS?.trim().toLowerCase() === "true";
  return {
    id: row.id,
    senderId: row.sender_user_id || "board-host",
    name: row.full_name || row.sender_name || "Administrator",
    email: canShowLiveClassChatEmail({
      viewerId: account.id,
      viewerRole: account.role,
      senderId: row.sender_user_id,
      showAllEmails,
    }) ? row.email : "",
    profilePhotoUrl: row.role === "teacher" && row.sender_user_id
      ? (row.teacher_profile_visible
          ? `/api/teacher-profiles/${encodeURIComponent(row.sender_user_id)}/photo`
          : "")
      : "",
    gender: row.gender,
    role: row.role === "teacher" || row.role === "administrator" ? row.role : "learner",
    body: row.body,
    createdAt: row.created_at.toISOString(),
  };
}

async function readLiveClassChatMessages(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
  messageId?: string,
): Promise<Record<string, unknown>[]> {
  const result = await services.pool.query<LiveClassChatMessageRow>(
    `SELECT message.id, message.sender_user_id, message.sender_name, message.is_board_host,
            message.body, message.created_at,
            COALESCE(sender.full_name, message.sender_name, 'Administrator') AS full_name,
            COALESCE(sender.email, '') AS email,
            COALESCE(
              NULLIF(to_jsonb(sender)->>'profile_photo_url', ''),
              NULLIF(to_jsonb(sender)->>'teacher_profile_photo_url', ''),
              ''
            ) AS profile_photo_url,
            COALESCE(to_jsonb(sender)->>'gender', 'unspecified') AS gender,
            COALESCE(sender.teacher_profile_visible, FALSE) AS teacher_profile_visible,
            CASE WHEN message.is_board_host THEN 'administrator'
                 ELSE sender.role END AS role
     FROM tgf_live_session_chat_messages message
     LEFT JOIN tgf_users sender ON sender.id = message.sender_user_id
     WHERE message.session_id = $1 AND ($2::uuid IS NULL OR message.id = $2)
     ORDER BY message.created_at, message.id`,
    [sessionId, messageId || null],
  );
  return result.rows.map((row) => liveClassChatMessageForViewer(row, account));
}

async function getLiveClassChat(
  sessionId: string,
  messageId: string | undefined,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId) || (messageId && !isLiveClassChatMessageId(messageId))) {
    return services.jsonResponse(404, { error: "This chat message was not found." });
  }
  await getLiveClassChatSession(sessionId, account, services);
  const messages = await readLiveClassChatMessages(sessionId, account, services, messageId);
  if (messageId) {
    if (!messages[0]) return services.jsonResponse(404, { error: "This chat message was not found." });
    return services.jsonResponse(200, { message: messages[0] });
  }
  return services.jsonResponse(200, { messages });
}

async function sendLiveClassChatMessage(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId)) return services.jsonResponse(404, { error: "This live class was not found." });
  const { clientMessageId: rawMessageId, body: rawBody } = await readJson(request);
  if (typeof rawMessageId !== "string" || !isLiveClassChatMessageId(rawMessageId)) {
    return services.jsonResponse(400, { error: "A valid message ID is required." });
  }
  const body = normalizeLiveClassChatBody(rawBody);
  if (!body) return services.jsonResponse(400, { error: "Enter a message of 1–2000 characters." });

  const session = await getLiveClassChatSession(sessionId, account, services);
  if ((session.session_kind === "course" && !session.started_at) || session.ended_at) {
    return services.jsonResponse(409, { error: "Chat is available while the class is live." });
  }

  const inserted = await services.pool.query<{ id: string }>(
    `INSERT INTO tgf_live_session_chat_messages
       (session_id, sender_user_id, client_message_id, body)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (session_id, sender_user_id, client_message_id) DO NOTHING
     RETURNING id`,
    [sessionId, account.id, rawMessageId, body],
  );
  const messageId = inserted.rows[0]?.id || (await services.pool.query<{ id: string }>(
    `SELECT id FROM tgf_live_session_chat_messages
     WHERE session_id = $1 AND sender_user_id = $2 AND client_message_id = $3`,
    [sessionId, account.id, rawMessageId],
  )).rows[0]?.id;
  if (!messageId) {
    return services.jsonResponse(409, { error: "The class chat is no longer available." });
  }

  const [message] = await readLiveClassChatMessages(sessionId, account, services, messageId);
  if (!message) throw new Error("The saved live-class message could not be loaded.");
  const recipients = new Set<string>([account.id, "administrator"]);
  if (session.session_kind === "board") {
    const invitees = await services.pool.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    );
    if (session.host_user_id) recipients.add(session.host_user_id);
    for (const invitee of invitees.rows) recipients.add(invitee.user_id);
  } else {
    const enrolled = await services.pool.query<{ user_id: string }>(
      `SELECT user_id
       FROM tgf_enrollments
       WHERE programme_id = $1 AND approval_status = 'approved'`,
      [session.programme_id],
    );
    if (session.teacher_id) recipients.add(session.teacher_id);
    for (const student of enrolled.rows) recipients.add(student.user_id);
  }
  await Promise.all([...recipients].map((recipient) =>
    publishCollaborationEvent(services.pool, recipient, "live-session-chat-message", sessionId)));
  return services.jsonResponse(200, { message });
}

function isActiveAccount(account: CollaborationAccount | null): account is CollaborationAccount {
  return Boolean(account && account.account_status === "active" &&
    !account.is_frozen && !account.must_change_password);
}

function channelForUser(userId: string): string {
  return `tgf_chat_${userId.replace(/-/g, "").toLowerCase()}`;
}

export async function publishCollaborationEvent(
  pool: Pool,
  recipient: string,
  eventType: string,
  relatedId = "",
): Promise<void> {
  const channel = recipient === "administrator" ? ADMIN_EVENT_CHANNEL : channelForUser(recipient);
  try {
    await pool.query("SELECT pg_notify($1, $2)", [
      channel,
      JSON.stringify({ type: eventType, relatedId }),
    ]);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code || "unexpected")
      : "unexpected";
    console.error(`Collaboration event delivery failed (error code: ${code}).`);
  }
}

async function publishRecordingListsChanged(pool: Pool, sessionId: string): Promise<void> {
  try {
    const session = await pool.query<{ teacher_id: string; programme_id: string }>(
      `SELECT teacher_id, programme_id
       FROM tgf_live_sessions
       WHERE id = $1`,
      [sessionId],
    );
    const row = session.rows[0];
    if (!row) return;
    const learners = await pool.query<{ user_id: string }>(
      `SELECT user_id
       FROM tgf_enrollments
       WHERE programme_id = $1 AND approval_status = 'approved'`,
      [row.programme_id],
    );
    const recipients = new Set([
      "administrator",
      row.teacher_id,
      ...learners.rows.map((learner) => learner.user_id),
    ]);
    await Promise.all([...recipients].map((recipient) =>
      publishCollaborationEvent(pool, recipient, "recording-dismissed", sessionId)));
  } catch (error) {
    const code = isRecord(error) && typeof error.code === "string" ? error.code : "unexpected";
    console.error(`Recording list refresh notification failed (error code: ${code}).`);
  }
}

async function createNotification(
  services: CollaborationServices,
  recipient: string,
  notificationType: string,
  title: string,
  body: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  const isAdministrator = recipient === "administrator";
  await services.pool.query(
    `INSERT INTO tgf_notifications (user_id, target_role, notification_type, title, body, data)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      isAdministrator ? null : recipient,
      isAdministrator ? "administrator" : null,
      notificationType,
      title.slice(0, 160),
      body.slice(0, 1000),
      JSON.stringify(data),
    ],
  );
  await publishCollaborationEvent(services.pool, recipient, "notification", "");
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw Object.assign(new Error("Enter valid request details."), { status: 400 });
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw Object.assign(new Error("Enter valid request details."), { status: 400 });
  }
  return value as Record<string, unknown>;
}

function errorResponse(
  services: CollaborationServices,
  operation: string,
  error: unknown,
  fallback: string,
): Response {
  if (error && typeof error === "object" && "status" in error) {
    const status = Number((error as { status: unknown }).status);
    if (status >= 400 && status <= 599) {
      return services.jsonResponse(status, {
        error: error instanceof Error ? error.message : fallback,
      });
    }
  }
  const referenceCode = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  const message = error instanceof Error
    ? error.message
    : error && typeof error === "object" && "message" in error &&
        typeof (error as { message: unknown }).message === "string"
      ? (error as { message: string }).message
      : String(error);
  const stack = error instanceof Error ? error.stack || "" : "";
  const redactSensitiveText = (value: string) => value
    .replace(/\b((?:postgres(?:ql)?|https?):\/\/)[^/@\s]+@/gi, "$1[REDACTED]@")
    .replace(/\b(password|passphrase|secret|token|api[_-]?key)\b(\s*[:=]\s*)[^\s,;]+/gi, "$1$2[REDACTED]");
  console.error(`${operation} failed (reference ${referenceCode}).`, {
    message: redactSensitiveText(message),
    stack: redactSensitiveText(stack),
  });
  return services.jsonResponse(503, {
    error: `${fallback} (Reference: ${referenceCode})`,
    referenceCode,
  });
}

function getRecordingDeleteErrorDetails(error: unknown) {
  const record = isRecord(error) ? error : null;
  const code = typeof record?.code === "string"
    ? record.code.slice(0, 100)
    : typeof record?.providerCode === "string"
      ? record.providerCode.slice(0, 100)
      : "RECORDING_DELETE_FAILED";
  let message = typeof record?.message === "string"
    ? record.message
    : "The recording delete operation failed.";
  if (record?.name === "RecordingStorageError") {
    message = getRecordingStorageErrorDetails(error).message;
  }
  const secrets = [
    process.env.CLOUDINARY_API_SECRET,
    process.env.CLOUDINARY_API_KEY,
    process.env.DATABASE_URL,
  ].filter((value): value is string => Boolean(value));
  for (const secret of secrets) message = message.split(secret).join("[REDACTED]");
  message = message
    .replace(/(password|secret|token|authorization|api[_-]?key)\s*[:=]\s*[^,\s;]+/gi, "$1=[REDACTED]")
    .replace(/(?:postgres|postgresql):\/\/[^\s]+/gi, "[REDACTED_DATABASE_URL]")
    .slice(0, 500);
  return { code, message };
}

function logRecordingDeleteFailure(operation: string, error: unknown) {
  const details = getRecordingDeleteErrorDetails(error);
  console.error(`[recording-delete] ${operation} failed ${JSON.stringify(details)}`);
  return details;
}

async function notifyConversationParticipants(
  services: CollaborationServices,
  conversationId: string,
  eventType: string,
): Promise<void> {
  const participants = await services.pool.query<{ user_one_id: string; user_two_id: string }>(
    `SELECT user_one_id, user_two_id
     FROM tgf_peer_conversations WHERE id = $1`,
    [conversationId],
  );
  const row = participants.rows[0];
  if (!row) return;
  await Promise.all([
    publishCollaborationEvent(services.pool, row.user_one_id, eventType, conversationId),
    publishCollaborationEvent(services.pool, row.user_two_id, eventType, conversationId),
  ]);
}

async function openRealtimeStream(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const channel = account.role === "administrator"
    ? ADMIN_EVENT_CHANNEL
    : channelForUser(account.id);
  let client: PoolClient;
  try {
    client = await services.pool.connect();
    await client.query(`LISTEN "${channel}"`);
  } catch (error) {
    services.safeLogFailure("Collaboration event stream", error);
    return services.jsonResponse(503, { error: "Live updates are temporarily unavailable." });
  }

  const encoder = new TextEncoder();
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let streamLifetime: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    if (streamLifetime) clearTimeout(streamLifetime);
    client.removeListener("notification", onNotification);
    try {
      await client.query("UNLISTEN *");
    } catch (error) {
      services.safeLogFailure("Collaboration event stream cleanup", error);
    } finally {
      client.release();
    }
  };
  const onNotification = (notification: { payload?: string }) => {
    if (!notification.payload) return;
    try {
      const event = JSON.parse(notification.payload) as { type?: string; relatedId?: string };
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
    } catch (error) {
      services.safeLogFailure("Collaboration event stream payload", error);
    }
  };
  let controller: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value;
      client.on("notification", onNotification);
      controller.enqueue(encoder.encode(": connected\n\n"));
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          void cleanup();
        }
      }, 20000);
      streamLifetime = setTimeout(() => {
        try {
          controller.close();
        } catch (error) {
          services.safeLogFailure("Collaboration event stream rotation", error);
        }
        void cleanup();
      }, COLLABORATION_EVENT_STREAM_LIFETIME_MS);
    },
    cancel() {
      void cleanup();
    },
  });
  request.signal.addEventListener("abort", () => void cleanup(), { once: true });
  return new Response(stream, {
    status: 200,
    headers: {
      "Cache-Control": "no-cache, no-transform",
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

async function listChatContacts(
  account: CollaborationAccount,
  search: string,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "learner" && account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Student or teacher access is required." });
  }
  const searchValue = `%${search.slice(0, 100)}%`;
  if (account.role === "learner") {
    const [tutors, classmates] = await Promise.all([
      services.pool.query(
        `SELECT p.id AS programme_id, p.title AS programme_title,
                teacher.id AS user_id, teacher.full_name, teacher.email
         FROM tgf_enrollments enrollment
         JOIN tgf_programmes p ON p.id = enrollment.programme_id
         JOIN tgf_programme_teachers assignment ON assignment.programme_id = p.id
         JOIN tgf_users teacher ON teacher.id = assignment.teacher_id
           AND teacher.role = 'teacher' AND teacher.account_status = 'active'
           AND teacher.is_frozen = FALSE
         WHERE enrollment.user_id = $1 AND enrollment.approval_status = 'approved'
           AND ($2 = '%%' OR CONCAT_WS(' ', teacher.full_name, teacher.email, p.title) ILIKE $2)
         ORDER BY p.sort_order, lower(teacher.full_name)`,
        [account.id, searchValue],
      ),
      services.pool.query(
        `SELECT DISTINCT p.id AS programme_id, p.title AS programme_title,
                lower(p.title) AS programme_title_sort,
                classmate.id AS user_id, classmate.full_name, classmate.email,
                lower(classmate.full_name) AS person_name_sort
         FROM tgf_enrollments mine
         JOIN tgf_enrollments theirs ON theirs.programme_id = mine.programme_id
           AND theirs.user_id <> mine.user_id AND theirs.approval_status = 'approved'
         JOIN tgf_programmes p ON p.id = mine.programme_id
         JOIN tgf_users classmate ON classmate.id = theirs.user_id
           AND classmate.role = 'learner' AND classmate.account_status = 'active'
           AND classmate.is_frozen = FALSE
         WHERE mine.user_id = $1 AND mine.approval_status = 'approved'
           AND ($2 = '%%' OR CONCAT_WS(' ', classmate.full_name, classmate.email, p.title) ILIKE $2)
         ORDER BY programme_title_sort, person_name_sort`,
        [account.id, searchValue],
      ),
    ]);
    return services.jsonResponse(200, {
      administrator: { label: "Message Admin", href: "#student-support" },
      contacts: [
        ...tutors.rows.map((row) => ({
          kind: "tutor",
          userId: row.user_id,
          name: row.full_name,
          email: row.email,
          programmeId: row.programme_id,
          programmeTitle: row.programme_title,
          label: `Message Tutor · ${row.programme_title}`,
        })),
        ...classmates.rows.map((row) => ({
          kind: "classmate",
          userId: row.user_id,
          name: row.full_name,
          email: row.email,
          programmeId: row.programme_id,
          programmeTitle: row.programme_title,
          label: `Classmate · ${row.programme_title}`,
        })),
      ],
    });
  }

  const students = await services.pool.query(
    `SELECT DISTINCT p.id AS programme_id, p.title AS programme_title,
            lower(p.title) AS programme_title_sort,
            learner.id AS user_id, learner.full_name, learner.email,
            lower(learner.full_name) AS person_name_sort
     FROM tgf_programme_teachers assignment
     JOIN tgf_programmes p ON p.id = assignment.programme_id
     JOIN tgf_enrollments enrollment ON enrollment.programme_id = p.id
       AND enrollment.approval_status = 'approved'
     JOIN tgf_users learner ON learner.id = enrollment.user_id
       AND learner.role = 'learner' AND learner.account_status = 'active'
       AND learner.is_frozen = FALSE
     WHERE assignment.teacher_id = $1
       AND ($2 = '%%' OR CONCAT_WS(' ', learner.full_name, learner.email, p.title) ILIKE $2)
     ORDER BY programme_title_sort, person_name_sort`,
    [account.id, searchValue],
  );
  return services.jsonResponse(200, {
    administrator: { label: "Message Admin", href: "#teacher-support" },
    contacts: students.rows.map((row) => ({
      kind: "tutor",
      userId: row.user_id,
      name: row.full_name,
      email: row.email,
      programmeId: row.programme_id,
      programmeTitle: row.programme_title,
      label: `Student · ${row.programme_title}`,
    })),
  });
}

async function listPeerConversations(
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const result = await services.pool.query<PeerConversationRow>(
    `SELECT conversation.id, conversation.conversation_kind, conversation.programme_id,
            programme.title AS programme_title, conversation.user_one_id, conversation.user_two_id,
            CASE WHEN conversation.user_one_id = $1 THEN conversation.user_two_id
                 ELSE conversation.user_one_id END AS partner_id,
            partner.full_name AS partner_name, partner.email AS partner_email, partner.role AS partner_role,
            conversation.last_message_at, latest.body AS last_body,
            COALESCE(unread.total, 0)::text AS unread_count
     FROM tgf_peer_conversations conversation
     JOIN tgf_programmes programme ON programme.id = conversation.programme_id
     JOIN tgf_users partner ON partner.id = CASE
       WHEN conversation.user_one_id = $1 THEN conversation.user_two_id
       ELSE conversation.user_one_id END
     LEFT JOIN LATERAL (
       SELECT message.body FROM tgf_peer_messages message
       WHERE message.conversation_id = conversation.id
       ORDER BY message.created_at DESC, message.id DESC LIMIT 1
     ) latest ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*) AS total FROM tgf_peer_messages message
       LEFT JOIN tgf_peer_conversation_reads read_state
         ON read_state.conversation_id = conversation.id AND read_state.user_id = $1
       WHERE message.conversation_id = conversation.id AND message.sender_user_id <> $1
         AND message.created_at > COALESCE(read_state.read_at, '-infinity'::timestamptz)
     ) unread ON TRUE
     WHERE $1 IN (conversation.user_one_id, conversation.user_two_id)
     ORDER BY conversation.last_message_at DESC NULLS LAST, conversation.created_at DESC
     LIMIT 200`,
    [account.id],
  );
  return services.jsonResponse(200, {
    conversations: result.rows.map((row) => ({
      id: row.id,
      kind: row.conversation_kind,
      programmeId: row.programme_id,
      programmeTitle: row.programme_title,
      partnerId: row.partner_id,
      partnerName: row.partner_name,
      partnerEmail: row.partner_email,
      partnerRole: row.partner_role,
      lastMessage: row.last_body || "No messages yet",
      lastMessageAt: row.last_message_at,
      unreadCount: Number(row.unread_count),
    })),
  });
}

async function createPeerConversation(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const body = await readJson(request);
  const targetUserId = typeof body.userId === "string" ? body.userId : "";
  const programmeId = typeof body.programmeId === "string" ? body.programmeId : "";
  const kind = body.kind === "tutor" || body.kind === "classmate" ? body.kind : "";
  if (!isUuid(targetUserId) || !isUuid(programmeId) || !kind ||
      account.role === "administrator" || targetUserId === account.id) {
    return services.jsonResponse(400, { error: "Choose a valid course contact." });
  }
  const canonicalUsers = canonicalConversationUsers(account.id, targetUserId);
  if (!canonicalUsers) return services.jsonResponse(400, { error: "Choose another account." });

  let authorized = false;
  if (kind === "tutor") {
    const studentId = account.role === "learner" ? account.id : targetUserId;
    const teacherId = account.role === "teacher" ? account.id : targetUserId;
    const check = await services.pool.query(
      `SELECT 1
       FROM tgf_enrollments enrollment
       JOIN tgf_programme_teachers assignment
         ON assignment.programme_id = enrollment.programme_id
       JOIN tgf_users learner ON learner.id = enrollment.user_id
         AND learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE
       JOIN tgf_users teacher ON teacher.id = assignment.teacher_id
         AND teacher.role = 'teacher' AND teacher.account_status = 'active'
         AND teacher.is_frozen = FALSE
       WHERE enrollment.user_id = $1 AND assignment.teacher_id = $2
         AND enrollment.programme_id = $3 AND enrollment.approval_status = 'approved'`,
      [studentId, teacherId, programmeId],
    );
    authorized = (check.rowCount || 0) > 0;
  } else if (account.role === "learner") {
    const check = await services.pool.query(
      `SELECT 1 FROM tgf_enrollments mine
       JOIN tgf_enrollments theirs ON theirs.programme_id = mine.programme_id
         AND theirs.user_id = $2 AND theirs.approval_status = 'approved'
       JOIN tgf_users classmate ON classmate.id = theirs.user_id
         AND classmate.role = 'learner' AND classmate.account_status = 'active'
         AND classmate.is_frozen = FALSE
       WHERE mine.user_id = $1 AND mine.programme_id = $3
         AND mine.approval_status = 'approved'`,
      [account.id, targetUserId, programmeId],
    );
    authorized = (check.rowCount || 0) > 0;
  }
  if (!authorized) {
    return services.jsonResponse(403, { error: "You cannot message this person for that course." });
  }

  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO tgf_peer_conversations
         (conversation_kind, programme_id, user_one_id, user_two_id, created_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (conversation_kind, programme_id, user_one_id, user_two_id) DO NOTHING
       RETURNING id`,
      [kind, programmeId, canonicalUsers[0], canonicalUsers[1], account.id],
    );
    const conversation = inserted.rows[0] || (await client.query<{ id: string }>(
      `SELECT id FROM tgf_peer_conversations
       WHERE conversation_kind = $1 AND programme_id = $2
         AND user_one_id = $3 AND user_two_id = $4`,
      [kind, programmeId, canonicalUsers[0], canonicalUsers[1]],
    )).rows[0];
    if (!conversation) throw new Error("The conversation could not be opened.");
    await client.query("COMMIT");
    return services.jsonResponse(200, { conversationId: conversation.id });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function getPeerConversation(
  conversationId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const access = await services.pool.query(
    `SELECT conversation.id, conversation.conversation_kind, conversation.programme_id,
            programme.title AS programme_title,
            CASE WHEN conversation.user_one_id = $2 THEN other.id ELSE first.id END AS partner_id,
            CASE WHEN conversation.user_one_id = $2 THEN other.full_name ELSE first.full_name END AS partner_name,
            CASE WHEN conversation.user_one_id = $2 THEN other.email ELSE first.email END AS partner_email,
            CASE WHEN conversation.user_one_id = $2 THEN other.role ELSE first.role END AS partner_role
     FROM tgf_peer_conversations conversation
     JOIN tgf_programmes programme ON programme.id = conversation.programme_id
     JOIN tgf_users first ON first.id = conversation.user_one_id
     JOIN tgf_users other ON other.id = conversation.user_two_id
     WHERE conversation.id = $1 AND $2 IN (conversation.user_one_id, conversation.user_two_id)`,
    [conversationId, account.id],
  );
  if (!access.rows[0]) {
    return services.jsonResponse(404, { error: "This conversation is unavailable." });
  }

  await services.pool.query(
    `INSERT INTO tgf_peer_conversation_reads (conversation_id, user_id, read_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (conversation_id, user_id) DO UPDATE SET read_at = NOW()`,
    [conversationId, account.id],
  );
  const messages = await services.pool.query(
    `SELECT message.id, message.sender_user_id, message.sender_name, message.body,
            message.created_at,
            COALESCE(
              json_agg(json_build_object(
                'id', attachment.id,
                'fileName', attachment.original_filename,
                'contentType', attachment.content_type,
                'fileSize', attachment.file_size
              ) ORDER BY attachment.created_at)
              FILTER (WHERE attachment.id IS NOT NULL),
              '[]'::json
            ) AS attachments
     FROM tgf_peer_messages message
     LEFT JOIN tgf_peer_message_attachments attachment ON attachment.message_id = message.id
     WHERE message.conversation_id = $1
     GROUP BY message.id
     ORDER BY message.created_at DESC, message.id DESC
     LIMIT 500`,
    [conversationId],
  );
  const partnerRead = await services.pool.query<{ read_at: Date | null }>(
    `SELECT read_at FROM tgf_peer_conversation_reads
     WHERE conversation_id = $1 AND user_id = $2`,
    [conversationId, access.rows[0].partner_id],
  );
  const readAt = partnerRead.rows[0]?.read_at?.getTime() ?? 0;
  return services.jsonResponse(200, {
    conversation: {
      id: conversationId,
      kind: access.rows[0].conversation_kind,
      programmeId: access.rows[0].programme_id,
      programmeTitle: access.rows[0].programme_title,
      partnerId: access.rows[0].partner_id,
      partnerName: access.rows[0].partner_name,
      partnerEmail: access.rows[0].partner_email,
      partnerRole: access.rows[0].partner_role,
    },
    messages: messages.rows.reverse().map((message) => ({
      id: message.id,
      senderName: message.sender_name,
      body: message.body,
      createdAt: message.created_at,
      isOwn: message.sender_user_id === account.id,
      readStatus: message.sender_user_id === account.id
        ? readAt >= new Date(message.created_at).getTime() ? "Read" : "Sent"
        : null,
      attachments: (message.attachments || []).map((attachment: {
        id: string;
        fileName: string;
        contentType: string;
        fileSize: string | number;
      }) => ({
        ...attachment,
        fileSize: Number(attachment.fileSize),
        url: `/api/collaboration/chat/attachments/${encodeURIComponent(attachment.id)}`,
      })),
    })),
  });
}

async function sendPeerMessage(
  request: Request,
  conversationId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const uploaded: Array<{
    publicId: string;
    file: File;
    validated: { contentType: string; format: string; filename: string };
  }> = [];
  try {
    const maxBytes = services.getMessageAttachmentMaxBytes();
    const totalLimit = Math.min(maxBytes * MAX_CHAT_FILES, MAX_CHAT_TOTAL_BYTES);
    const length = Number(request.headers.get("content-length") || 0);
    if (length > totalLimit + 512 * 1024) {
      return services.jsonResponse(413, { error: "The attachments exceed the message size limit." });
    }
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data;")) {
      return services.jsonResponse(415, { error: "Send messages using the supported attachment form." });
    }
    const form = await request.formData();
    const bodyValue = form.get("body");
    const messageBody = typeof bodyValue === "string" ? bodyValue.trim() : "";
    if (messageBody.length > MAX_CHAT_BODY_LENGTH) {
      return services.jsonResponse(400, { error: "Messages must be 2,000 characters or fewer." });
    }
    const entries = form.getAll("attachments");
    if (entries.some((entry) => !(entry instanceof File))) {
      return services.jsonResponse(400, { error: "One or more attachments are invalid." });
    }
    const files = (entries as File[]).filter((file) => file.name.length > 0);
    if (files.length > MAX_CHAT_FILES) {
      return services.jsonResponse(400, { error: `Attach no more than ${MAX_CHAT_FILES} files per message.` });
    }
    if (!messageBody && files.length === 0) {
      return services.jsonResponse(400, { error: "Write a message or attach at least one file." });
    }
    if (files.reduce((total, file) => total + file.size, 0) > totalLimit) {
      return services.jsonResponse(413, { error: "The attachments exceed the message size limit." });
    }
    const validatedFiles = [];
    for (const file of files) {
      const validation = validateMessageAttachment({
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        header: new Uint8Array(await file.slice(0, 512).arrayBuffer()),
        maxBytes,
      });
      if (typeof validation.error === "string") {
        return services.jsonResponse(400, { error: validation.error });
      }
      validatedFiles.push({
        file,
        validated: {
          contentType: validation.contentType,
          format: validation.format,
          filename: validation.filename,
        },
      });
    }
    const conversationAccess = await services.pool.query(
      `SELECT 1 FROM tgf_peer_conversations
       WHERE id = $1 AND $2 IN (user_one_id, user_two_id)`,
      [conversationId, account.id],
    );
    if (!conversationAccess.rowCount) {
      return services.jsonResponse(404, { error: "This conversation is unavailable." });
    }
    for (const { file, validated } of validatedFiles) {
      const asset = await services.uploadPrivateCloudinaryFile(
        file,
        account.id,
        "message-attachments",
        validated,
      );
      uploaded.push({ publicId: asset.publicId, file, validated });
    }

    const client = await services.pool.connect();
    try {
      await client.query("BEGIN");
      const message = await client.query<{ id: string }>(
        `INSERT INTO tgf_peer_messages
           (conversation_id, sender_user_id, sender_name, body)
         SELECT $1, $2, $3, $4
         WHERE EXISTS (
           SELECT 1 FROM tgf_peer_conversations
           WHERE id = $1 AND $2 IN (user_one_id, user_two_id)
         )
         RETURNING id`,
        [conversationId, account.id, account.full_name, messageBody],
      );
      if (!message.rowCount) {
        await client.query("ROLLBACK");
        return services.jsonResponse(404, { error: "This conversation is unavailable." });
      }
      for (const asset of uploaded) {
        await client.query(
          `INSERT INTO tgf_peer_message_attachments
             (message_id, cloudinary_public_id, original_filename, content_type, file_size, cloudinary_format)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            message.rows[0].id,
            asset.publicId,
            asset.validated.filename,
            asset.validated.contentType,
            asset.file.size,
            asset.validated.format,
          ],
        );
      }
      await client.query(
        `UPDATE tgf_peer_conversations SET last_message_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [conversationId],
      );
      await client.query(
        `INSERT INTO tgf_peer_conversation_reads (conversation_id, user_id, read_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (conversation_id, user_id) DO UPDATE SET read_at = NOW()`,
        [conversationId, account.id],
      );
      await client.query("COMMIT");
      uploaded.length = 0;
      let warning = "";
      try {
        await notifyConversationParticipants(services, conversationId, "chat-message");
      } catch (error) {
        services.safeLogFailure("Course message live update", error);
        warning = "Message sent, but live updates are temporarily unavailable.";
      }
      return services.jsonResponse(201, { sent: true, warning });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    for (const asset of uploaded) await services.destroyPrivateCloudinaryAsset(asset.publicId);
    return errorResponse(services, "Course message send", error, "The message could not be sent.");
  }
}

async function validateTeacherProgrammeAccess(
  account: CollaborationAccount,
  programmeId: string | null,
  services: CollaborationServices,
): Promise<Response | null> {
  if (account.role !== "teacher" || programmeId === null) return null;
  if (!isUuid(programmeId)) {
    return services.jsonResponse(400, { error: "Choose an assigned course." });
  }
  const assignment = await services.pool.query(
    `SELECT 1
     FROM tgf_programme_teachers assigned
     JOIN tgf_programmes programme ON programme.id = assigned.programme_id
     WHERE assigned.teacher_id = $1 AND assigned.programme_id = $2
       AND programme.is_active = TRUE AND programme.deleted_at IS NULL`,
    [account.id, programmeId],
  );
  return assignment.rowCount
    ? null
    : services.jsonResponse(403, { error: "You can only view an assigned course." });
}

async function listTimetables(
  account: CollaborationAccount,
  services: CollaborationServices,
  programmeId: string | null,
): Promise<Response> {
  if (!["administrator", "teacher", "learner"].includes(account.role)) {
    return services.jsonResponse(403, { error: "Dashboard access is required." });
  }
  const programmeAccessError = await validateTeacherProgrammeAccess(account, programmeId, services);
  if (programmeAccessError) return programmeAccessError;
  const userId = isUuid(account.id) ? account.id : null;
  const result = await services.pool.query(
    `SELECT timetable.id, timetable.programme_id, programme.title AS programme_title,
            timetable.teacher_id, teacher.full_name AS teacher_name, timetable.status,
            timetable.timezone, timetable.rejection_reason, timetable.submitted_at,
            timetable.reviewed_at,
            COALESCE(
              json_agg(json_build_object(
                'id', slot.id,
                'weekday', slot.weekday,
                'startsAt', to_char(slot.starts_at, 'HH24:MI'),
                'endsAt', to_char(slot.ends_at, 'HH24:MI')
              ) ORDER BY slot.weekday, slot.starts_at)
              FILTER (WHERE slot.id IS NOT NULL),
              '[]'::json
            ) AS slots
     FROM tgf_course_timetables timetable
     JOIN tgf_programmes programme ON programme.id = timetable.programme_id
     JOIN tgf_users teacher ON teacher.id = timetable.teacher_id
     LEFT JOIN tgf_course_timetable_slots slot ON slot.timetable_id = timetable.id
     WHERE timetable.deleted_at IS NULL AND timetable.status <> 'superseded'
       AND programme.deleted_at IS NULL
       AND ($3::uuid IS NULL OR timetable.programme_id = $3)
       AND (
       $2::text = 'administrator' OR
       ($2 = 'teacher' AND timetable.teacher_id = $1 AND EXISTS (
         SELECT 1 FROM tgf_programme_teachers assigned
         WHERE assigned.teacher_id = $1 AND assigned.programme_id = timetable.programme_id
       )) OR
       ($2 = 'learner' AND timetable.status = 'approved' AND programme.is_active = TRUE AND EXISTS (
         SELECT 1 FROM tgf_enrollments enrollment
         WHERE enrollment.user_id = $1 AND enrollment.programme_id = timetable.programme_id
           AND enrollment.approval_status = 'approved'
       ))
     )
     GROUP BY timetable.id, programme.id, teacher.id
     ORDER BY CASE timetable.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
              timetable.submitted_at DESC`,
    [userId, account.role, programmeId],
  );
  return services.jsonResponse(200, {
    timetables: result.rows.map((row) => ({
      id: row.id,
      programmeId: row.programme_id,
      programmeTitle: row.programme_title,
      teacherId: row.teacher_id,
      teacherName: row.teacher_name,
      status: row.status,
      timezone: row.timezone,
      rejectionReason: row.rejection_reason,
      submittedAt: row.submitted_at,
      reviewedAt: row.reviewed_at,
      slots: row.slots || [],
    })),
  });
}

async function deleteTimetable(
  request: Request,
  timetableId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  if (!services.hasSameOrigin(request)) {
    return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
  }
  if (!isUuid(timetableId)) {
    return services.jsonResponse(404, { error: "This timetable was not found." });
  }
  const result = await services.pool.query<{ id: string }>(
    `UPDATE tgf_course_timetables
     SET deleted_at = NOW(), deleted_by = $2
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING id`,
    [timetableId, account.id],
  );
  if (!result.rowCount) return services.jsonResponse(404, { error: "This timetable was not found." });
  return services.jsonResponse(200, { deleted: true });
}

async function updateTimetable(
  request: Request,
  timetableId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  if (!services.hasSameOrigin(request)) {
    return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
  }
  if (!isUuid(timetableId)) {
    return services.jsonResponse(404, { error: "This timetable was not found." });
  }
  const body = await readJson(request);
  const validation = validateWeeklyTimetable(body);
  if (validation.error || !validation.timetable) {
    return services.jsonResponse(400, {
      error: validation.error || "Enter valid weekly timetable details.",
    });
  }

  const client = await services.pool.connect();
  let updated: {
    id: string;
    status: "pending" | "approved";
    teacher_id: string;
    programme_id: string;
    programme_title: string;
  } | null = null;
  try {
    await client.query("BEGIN");
    const current = await client.query<{
      status: "pending" | "approved";
      teacher_id: string;
      programme_id: string;
      programme_title: string;
    }>(
      `SELECT timetable.status, timetable.teacher_id, timetable.programme_id,
              programme.title AS programme_title
       FROM tgf_course_timetables timetable
       JOIN tgf_programmes programme ON programme.id = timetable.programme_id
       WHERE timetable.id = $1 AND timetable.status IN ('pending', 'approved')
         AND timetable.deleted_at IS NULL AND programme.deleted_at IS NULL
       FOR UPDATE OF timetable`,
      [timetableId],
    );
    if (!current.rows[0]) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This timetable is no longer editable." });
    }
    const activeSession = await client.query(
      `SELECT 1
       FROM tgf_live_sessions session
       JOIN tgf_course_timetable_slots slot ON slot.id = session.timetable_slot_id
       WHERE slot.timetable_id = $1 AND session.started_at IS NOT NULL
         AND session.ended_at IS NULL
       LIMIT 1`,
      [timetableId],
    );
    if (activeSession.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This timetable cannot be edited while a class is live." });
    }

    updated = {
      id: "",
      status: current.rows[0].status,
      teacher_id: current.rows[0].teacher_id,
      programme_id: current.rows[0].programme_id,
      programme_title: current.rows[0].programme_title,
    };
    if (updated.status === "approved") {
      await client.query(
        `UPDATE tgf_course_timetables SET status = 'superseded'
         WHERE programme_id = $1 AND status = 'approved'`,
        [updated.programme_id],
      );
    } else {
      await client.query(
        `UPDATE tgf_course_timetables SET status = 'superseded'
         WHERE id = $1`,
        [timetableId],
      );
    }
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO tgf_course_timetables
         (programme_id, teacher_id, status, timezone, reviewed_at, reviewed_by)
       VALUES ($1, $2, $3, $4, CASE WHEN $3 = 'approved' THEN NOW() ELSE NULL END,
               CASE WHEN $3 = 'approved' THEN $5 ELSE NULL END)
       RETURNING id`,
      [
        updated.programme_id,
        updated.teacher_id,
        updated.status,
        validation.timetable.timezone,
        isUuid(account.id) ? account.id : null,
      ],
    );
    updated.id = inserted.rows[0].id;
    for (const slot of validation.timetable.slots) {
      await client.query(
        `INSERT INTO tgf_course_timetable_slots
           (timetable_id, weekday, starts_at, ends_at)
         VALUES ($1, $2, $3::time, $4::time)`,
        [updated.id, slot.weekday, slot.startsAt, slot.endsAt],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (!updated) throw new Error("The timetable edit did not produce an updated schedule.");
  let warning = "";
  try {
    await createNotification(
      services,
      updated.teacher_id,
      "timetable-updated",
      "Weekly timetable edited",
      `An administrator updated the weekly timetable for ${updated.programme_title}.`,
      { timetableId: updated.id, programmeId: updated.programme_id },
    );
    await publishCollaborationEvent(services.pool, updated.teacher_id, "timetable-updated", updated.id);
  } catch (error) {
    services.safeLogFailure("Tutor timetable edit notification", error);
    warning = "The timetable was saved, but the tutor notification could not be delivered.";
  }
  if (updated.status === "approved") {
    try {
      await notifyProgrammeStudents(
        services,
        updated.programme_id,
        "timetable-updated",
        "Course timetable updated",
        `The approved timetable for ${updated.programme_title} has changed.`,
        { timetableId: updated.id, programmeId: updated.programme_id },
      );
    } catch (error) {
      services.safeLogFailure("Student timetable edit notifications", error);
      warning = "The timetable was saved, but one or more student notifications could not be delivered.";
    }
  }
  return services.jsonResponse(200, {
    updated: true,
    timetableId: updated.id,
    programmeTitle: updated.programme_title,
    status: updated.status,
    warning,
  });
}

async function submitTimetable(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Teacher access is required." });
  }
  const body = await readJson(request);
  const programmeId = typeof body.programmeId === "string" ? body.programmeId : "";
  if (!isUuid(programmeId)) {
    return services.jsonResponse(400, { error: "Choose an assigned course." });
  }
  const validation = validateWeeklyTimetable(body);
  if (validation.error || !validation.timetable) {
    return services.jsonResponse(400, {
      error: validation.error || "Enter valid weekly timetable details.",
    });
  }
  const assignment = await services.pool.query(
    `SELECT 1 FROM tgf_programme_teachers assignment
     JOIN tgf_programmes programme ON programme.id = assignment.programme_id
     WHERE assignment.teacher_id = $1 AND assignment.programme_id = $2
       AND programme.is_active = TRUE`,
    [account.id, programmeId],
  );
  if (!assignment.rowCount) {
    return services.jsonResponse(403, { error: "You can only submit a timetable for an assigned course." });
  }

  const client = await services.pool.connect();
  let timetableId = "";
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE tgf_course_timetables SET status = 'superseded'
       WHERE programme_id = $1 AND teacher_id = $2 AND status = 'pending'`,
      [programmeId, account.id],
    );
    const timetable = await client.query<{ id: string }>(
      `INSERT INTO tgf_course_timetables (programme_id, teacher_id, timezone)
       VALUES ($1, $2, $3) RETURNING id`,
      [programmeId, account.id, validation.timetable.timezone],
    );
    timetableId = timetable.rows[0].id;
    for (const slot of validation.timetable.slots) {
      await client.query(
        `INSERT INTO tgf_course_timetable_slots
           (timetable_id, weekday, starts_at, ends_at)
         VALUES ($1, $2, $3::time, $4::time)`,
        [timetableId, slot.weekday, slot.startsAt, slot.endsAt],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  let warning = "";
  try {
    await createNotification(
      services,
      "administrator",
      "timetable-submitted",
      "Weekly timetable awaiting review",
      `${account.full_name} submitted a timetable for administrator approval.`,
      { timetableId, programmeId },
    );
  } catch (error) {
    services.safeLogFailure("Timetable submission notification", error);
    warning = "Timetable submitted, but the administrator notification could not be delivered.";
  }
  return services.jsonResponse(201, { submitted: true, timetableId, warning });
}

async function reviewTimetable(
  request: Request,
  timetableId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  const body = await readJson(request);
  const action = body.action === "approve" || body.action === "reject" ? body.action : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!action || reason.length > 1000) {
    return services.jsonResponse(400, { error: "Choose approve or reject and enter a reason of 1,000 characters or fewer." });
  }
  const client = await services.pool.connect();
  let reviewed: { teacher_id: string; programme_id: string; programme_title: string } | null = null;
  try {
    await client.query("BEGIN");
    const current = await client.query<{
      teacher_id: string;
      programme_id: string;
      programme_title: string;
    }>(
      `SELECT timetable.teacher_id, timetable.programme_id, programme.title AS programme_title
       FROM tgf_course_timetables timetable
       JOIN tgf_programmes programme ON programme.id = timetable.programme_id
       WHERE timetable.id = $1 AND timetable.status = 'pending'
         AND timetable.deleted_at IS NULL AND programme.deleted_at IS NULL
       FOR UPDATE OF timetable`,
      [timetableId],
    );
    if (!current.rows[0]) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This timetable is no longer awaiting review." });
    }
    reviewed = current.rows[0];
    if (action === "approve") {
      await client.query(
        `UPDATE tgf_course_timetables SET status = 'superseded'
         WHERE programme_id = $1 AND status = 'approved' AND id <> $2`,
        [current.rows[0].programme_id, timetableId],
      );
    }
    await client.query(
      `UPDATE tgf_course_timetables
       SET status = $2, rejection_reason = $3, reviewed_at = NOW(), reviewed_by = $4
       WHERE id = $1`,
      [timetableId, action === "approve" ? "approved" : "rejected", reason,
        isUuid(account.id) ? account.id : null],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  let warning = "";
  if (reviewed) {
    try {
      await createNotification(
        services,
        reviewed.teacher_id,
        action === "approve" ? "timetable-approved" : "timetable-rejected",
        action === "approve" ? "Weekly timetable approved" : "Weekly timetable declined",
        action === "approve"
          ? `Your timetable for ${reviewed.programme_title} is now visible to enrolled students.`
          : reason || `Your timetable for ${reviewed.programme_title} was declined.`,
        { timetableId, programmeId: reviewed.programme_id },
      );
    } catch (error) {
      services.safeLogFailure("Tutor timetable decision notification", error);
      warning = "The timetable decision was saved, but the tutor notification could not be delivered.";
    }
  }
  if (reviewed && action === "approve") {
    try {
      await notifyProgrammeStudents(
        services,
        reviewed.programme_id,
        "timetable-updated",
        "Course timetable updated",
        `The approved timetable for ${reviewed.programme_title} has changed.`,
        { timetableId, programmeId: reviewed.programme_id },
      );
    } catch (error) {
      services.safeLogFailure("Student timetable update notifications", error);
      warning = "The timetable was approved, but one or more student notifications could not be delivered.";
    }
  }
  return services.jsonResponse(200, {
    reviewed: true,
    status: action === "approve" ? "approved" : "rejected",
    warning,
  });
}

async function notifyProgrammeStudents(
  services: CollaborationServices,
  programmeId: string,
  notificationType: string,
  title: string,
  body: string,
  data: Record<string, unknown>,
): Promise<void> {
  const students = await services.pool.query<{ id: string }>(
    `SELECT enrollment.user_id AS id
     FROM tgf_enrollments enrollment
     JOIN tgf_users learner ON learner.id = enrollment.user_id
       AND learner.role = 'learner' AND learner.account_status = 'active'
       AND learner.is_frozen = FALSE
     WHERE enrollment.programme_id = $1 AND enrollment.approval_status = 'approved'`,
    [programmeId],
  );
  await Promise.all(students.rows.map((student) =>
    createNotification(services, student.id, notificationType, title, body, data)));
}

async function listScheduleOccurrences(
  account: CollaborationAccount,
  services: CollaborationServices,
  programmeId: string | null,
): Promise<Response> {
  if (!["administrator", "teacher", "learner"].includes(account.role)) {
    return services.jsonResponse(403, { error: "Dashboard access is required." });
  }
  const programmeAccessError = await validateTeacherProgrammeAccess(account, programmeId, services);
  if (programmeAccessError) return programmeAccessError;
  const userId = account.role === "administrator" ? null : account.id;
  const result = await services.pool.query(
    `SELECT timetable.id AS timetable_id, slot.id AS slot_id,
            programme.id AS programme_id, programme.title AS programme_title,
            timetable.teacher_id, teacher.full_name AS teacher_name,
            timetable.timezone, calendar.class_date::date AS class_date,
            ((calendar.class_date::date + slot.starts_at) AT TIME ZONE timetable.timezone) AS starts_at,
            ((calendar.class_date::date + slot.ends_at) AT TIME ZONE timetable.timezone) AS ends_at,
            session.id AS session_id, session.started_at, session.ended_at,
            session.recording_status, session.recording_url,
            attendance.first_joined_at, attendance.total_seconds, attendance.current_joined_at
     FROM tgf_course_timetables timetable
     JOIN tgf_course_timetable_slots slot ON slot.timetable_id = timetable.id
     JOIN tgf_programmes programme ON programme.id = timetable.programme_id AND programme.is_active = TRUE
     JOIN tgf_users teacher ON teacher.id = timetable.teacher_id
     CROSS JOIN LATERAL generate_series(
       (NOW() AT TIME ZONE timetable.timezone)::date - 35,
       (NOW() AT TIME ZONE timetable.timezone)::date + 62,
       INTERVAL '1 day'
     ) AS calendar(class_date)
     LEFT JOIN tgf_live_sessions session
       ON session.timetable_slot_id = slot.id AND session.class_date = calendar.class_date::date
     LEFT JOIN tgf_live_session_attendance attendance
       ON attendance.session_id = session.id AND attendance.user_id = $1
     WHERE timetable.deleted_at IS NULL AND programme.deleted_at IS NULL
       AND ($3::uuid IS NULL OR timetable.programme_id = $3)
       AND (timetable.status = 'approved' OR session.id IS NOT NULL)
       AND slot.weekday = EXTRACT(ISODOW FROM calendar.class_date)::smallint
       AND (
         $2 = 'administrator' OR
         ($2 = 'teacher' AND timetable.teacher_id = $1 AND EXISTS (
           SELECT 1 FROM tgf_programme_teachers assigned
           WHERE assigned.teacher_id = $1 AND assigned.programme_id = timetable.programme_id
         )) OR
         ($2 = 'learner' AND EXISTS (
           SELECT 1 FROM tgf_enrollments enrollment
           WHERE enrollment.user_id = $1 AND enrollment.programme_id = timetable.programme_id
             AND enrollment.approval_status = 'approved'
         ))
       )
     ORDER BY starts_at, programme.title`,
    [userId, account.role, programmeId],
  );
  const clock = await services.pool.query<{ server_now: Date }>("SELECT NOW() AS server_now");
  const serverNow = clock.rows[0]?.server_now || new Date();
  const now = serverNow.getTime();
  return services.jsonResponse(200, {
    serverNow: serverNow.toISOString(),
    occurrences: result.rows.map((row) => {
      const startsAt = new Date(row.starts_at);
      const endsAt = new Date(row.ends_at);
      const startedAt = row.started_at ? new Date(row.started_at) : null;
      const endedAt = row.ended_at ? new Date(row.ended_at) : null;
      const attended = Boolean(row.first_joined_at);
      const inFuture = startsAt.getTime() > now;
      return {
        timetableId: row.timetable_id,
        slotId: row.slot_id,
        programmeId: row.programme_id,
        programmeTitle: row.programme_title,
        teacherId: row.teacher_id,
        teacherName: row.teacher_name,
        timezone: row.timezone,
        classDate: String(row.class_date).slice(0, 10),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        sessionId: row.session_id,
        startedAt: startedAt?.toISOString() || null,
        endedAt: endedAt?.toISOString() || null,
        sessionStatus: endedAt ? "ended" : startedAt ? "live" : "scheduled",
        recordingStatus: row.recording_status || "pending",
        attendanceStatus: attended ? "present" : endsAt.getTime() > now ? "upcoming" : "absent",
        attendanceSeconds: Number(row.total_seconds || 0) +
          (row.current_joined_at ? Math.max(0, Math.floor((now - new Date(row.current_joined_at).getTime()) / 1000)) : 0),
      };
    }),
  });
}

async function listRecordings(
  account: CollaborationAccount,
  services: CollaborationServices,
  programmeId: string | null,
): Promise<Response> {
  const programmeAccessError = await validateTeacherProgrammeAccess(account, programmeId, services);
  if (programmeAccessError) return programmeAccessError;
  await services.pool.query(
    `UPDATE tgf_live_sessions
     SET recording_status = 'failed',
         recording_error = CASE
           WHEN recording_error = '' THEN 'The recording upload stalled. Retry it from the tutor live-class page.'
           ELSE recording_error
         END,
         updated_at = NOW()
     WHERE ended_at IS NOT NULL
       AND recording_status = 'uploading'
       AND updated_at < NOW() - INTERVAL '24 hours'
       AND recording_deleted_at IS NULL
       AND recording_purge_started_at IS NULL`,
  );
  const userId = account.role === "administrator" ? null : account.id;
  const result = await services.pool.query<{
    id: string;
    class_date: string | Date;
    recording_status: string;
    recording_error: string;
    started_at: Date | null;
    recording_title: string;
    recording_url: string;
    recording_duration_seconds: number | string | null;
    parts_upload_status: string | null;
    parts_upload_error: string | null;
    recording_parts: Array<{ partNumber: number; title: string; durationSeconds: number }> | null;
    programme_id: string;
    programme_title: string;
    teacher_id: string;
    teacher_name: string;
    upload_total_bytes: string | number | null;
    upload_range_count: number | null;
    upload_sign_duration_ms: string | number | null;
    upload_duration_ms: string | number | null;
    upload_finalize_duration_ms: string | number | null;
    upload_ready_duration_ms: string | number | null;
    notification_status: string | null;
  }>(
    `SELECT session.id, session.class_date, session.recording_status,
            session.recording_error, session.started_at, session.recording_url,
            session.recording_title,
            COALESCE(recording.duration_seconds, 0) AS recording_duration_seconds,
            recording.upload_status AS parts_upload_status,
            recording.last_error AS parts_upload_error,
            COALESCE((
              SELECT json_agg(json_build_object(
                'partNumber', part.part_number,
                'title', part.part_title,
                'durationSeconds', part.duration_seconds
              ) ORDER BY part.part_number)
              FROM tgf_live_recording_parts part
              WHERE part.recording_id = recording.id AND part.upload_status = 'ready'
            ), '[]'::json) AS recording_parts,
            programme.id AS programme_id, programme.title AS programme_title,
            teacher.id AS teacher_id, teacher.full_name AS teacher_name,
            CASE WHEN $2 = 'administrator' THEN metrics.total_bytes END AS upload_total_bytes,
            CASE WHEN $2 = 'administrator' THEN metrics.range_count END AS upload_range_count,
            CASE WHEN $2 = 'administrator' THEN metrics.sign_duration_ms END AS upload_sign_duration_ms,
            CASE WHEN $2 = 'administrator' THEN metrics.upload_duration_ms END AS upload_duration_ms,
            CASE WHEN $2 = 'administrator' THEN metrics.finalize_duration_ms END AS upload_finalize_duration_ms,
            CASE WHEN $2 = 'administrator' THEN metrics.ready_duration_ms END AS upload_ready_duration_ms,
            CASE WHEN $2 = 'administrator' THEN notification_job.status END AS notification_status
     FROM tgf_live_sessions session
     JOIN tgf_programmes programme ON programme.id = session.programme_id
     JOIN tgf_users teacher ON teacher.id = session.teacher_id
     LEFT JOIN tgf_live_recordings recording ON recording.session_id = session.id
     LEFT JOIN tgf_live_recording_upload_metrics metrics ON metrics.session_id = session.id
     LEFT JOIN tgf_live_recording_notification_jobs notification_job ON notification_job.session_id = session.id
     WHERE (
       $2 = 'administrator' OR
       ($2 = 'teacher' AND session.teacher_id = $1 AND EXISTS (
         SELECT 1 FROM tgf_programme_teachers assigned
         WHERE assigned.teacher_id = $1 AND assigned.programme_id = session.programme_id
       )) OR
       ($2 = 'learner' AND session.recording_status = 'ready' AND EXISTS (
         SELECT 1 FROM tgf_enrollments enrollment
         WHERE enrollment.user_id = $1 AND enrollment.programme_id = session.programme_id
           AND enrollment.approval_status = 'approved'
       ))
     )
       AND ($3::uuid IS NULL OR session.programme_id = $3)
       AND session.recording_deleted_at IS NULL
       AND ($2 <> 'administrator' OR session.recording_hidden_from_admin_at IS NULL)
       AND ($2 <> 'teacher' OR session.recording_hidden_from_teacher_at IS NULL)
     ORDER BY session.class_date DESC, COALESCE(session.started_at, session.created_at) DESC
     LIMIT 500`,
    [userId, account.role, programmeId],
  );
  return services.jsonResponse(200, {
    recordings: result.rows.map((row) => {
      const recordingParts = Array.isArray(row.recording_parts) ? row.recording_parts : [];
      const partsReady = row.parts_upload_status === "ready" && recordingParts.length > 0;
      const recordingError = row.recording_error || row.parts_upload_error || "";
      const legacyUnavailable = isLegacyCloudinaryRecordingUrl(row.recording_url);
      return {
        sessionId: row.id,
        classDate: String(row.class_date).slice(0, 10),
        recordingStatus: partsReady
          ? "ready"
          : row.recording_status === "failed"
            ? "failed-retry"
            : row.recording_status,
        title: row.recording_title || `${row.programme_title} · ${String(row.class_date).slice(0, 10)}`,
        recordingError: recordingError
          ? account.role === "administrator"
            ? "The recording couldn't be saved."
            : "The recording couldn't be saved. Retry from the device used to record the class."
          : "",
        programmeId: row.programme_id,
        programmeTitle: row.programme_title,
        teacherId: row.teacher_id,
        teacherName: row.teacher_name,
        startsAt: row.started_at,
        durationSeconds: Number(row.recording_duration_seconds || 0),
        legacyUnavailable,
        playbackUrl: row.recording_status === "ready" && row.recording_url && !legacyUnavailable
          ? `/api/collaboration/sessions/${encodeURIComponent(row.id)}/video`
          : "",
        recordingParts: partsReady && !legacyUnavailable
          ? recordingParts.map((part) => ({
            partNumber: part.partNumber,
            title: part.title,
            durationSeconds: part.durationSeconds,
            playbackUrl: `/api/collaboration/sessions/${encodeURIComponent(row.id)}/recording-parts/${part.partNumber}`,
          }))
          : [],
        ...(account.role === "administrator" && row.upload_total_bytes !== null
          ? {
            uploadMetrics: {
              totalBytes: Number(row.upload_total_bytes),
              rangeCount: Number(row.upload_range_count || 0),
              signDurationMs: Number(row.upload_sign_duration_ms || 0),
              uploadDurationMs: Number(row.upload_duration_ms || 0),
              finalizeDurationMs: Number(row.upload_finalize_duration_ms || 0),
              readyDurationMs: Number(row.upload_ready_duration_ms || 0),
              notificationStatus: row.notification_status || "pending",
            },
          }
          : {}),
      };
    }),
  });
}

async function renameRecording(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator" && account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Teacher or administrator access is required." });
  }
  const body = await readJson(request);
  const validation = validateRecordingTitle(body.title);
  if (validation.error || !validation.title) {
    return services.jsonResponse(400, { error: validation.error || "Enter a valid recording title." });
  }
  const result = await services.pool.query(
    `UPDATE tgf_live_sessions
     SET recording_title = $2, updated_at = NOW()
     WHERE id = $1 AND recording_status = 'ready'
       AND recording_deleted_at IS NULL
       AND (
         ($3 = 'administrator' AND (
           session_kind = 'course' OR
           (session_kind = 'board' AND
             (host_user_id = $4 OR host_user_id IS NULL))
         )) OR
         ($3 = 'teacher' AND session_kind = 'course' AND teacher_id = $4 AND EXISTS (
           SELECT 1 FROM tgf_programme_teachers assigned
           WHERE assigned.teacher_id = $4 AND assigned.programme_id = tgf_live_sessions.programme_id
         ))
       )
     RETURNING id`,
    [sessionId, validation.title, account.role, isUuid(account.id) ? account.id : null],
  );
  if (!result.rowCount) {
    return services.jsonResponse(404, { error: "This recording is unavailable for your account." });
  }
  await publishRecordingListsChanged(services.pool, sessionId);
  return services.jsonResponse(200, {
    renamed: true,
    title: validation.title,
  });
}

async function dismissFailedRecording(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator" && account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Only the assigned tutor or an administrator can delete a failed recording." });
  }
  const existing = await services.pool.query<{
    recording_status: string;
    teacher_id: string;
    programme_id: string;
    recording_hidden_from_admin_at: Date | null;
  }>(
    `SELECT recording_status, teacher_id, programme_id, recording_hidden_from_admin_at
     FROM tgf_live_sessions WHERE id = $1`,
    [sessionId],
  );
  if (!existing.rows[0]) {
    return services.jsonResponse(200, { deleted: true, alreadyGone: true });
  }
  if (account.role === "teacher" && existing.rows[0].teacher_id !== account.id) {
    return services.jsonResponse(403, { error: "Only the assigned tutor can delete this failed recording." });
  }
  const programmeAccessError = account.role === "teacher"
    ? await validateTeacherProgrammeAccess(account, existing.rows[0].programme_id, services)
    : null;
  if (programmeAccessError) return programmeAccessError;
  if (account.role === "administrator" && existing.rows[0].recording_hidden_from_admin_at) {
    return services.jsonResponse(200, { deleted: true, alreadyGone: true });
  }
  if (existing.rows[0].recording_status !== "failed") {
    return services.jsonResponse(409, { error: "Only failed class recordings can be deleted from this list." });
  }
  const deleted = await permanentlyDeleteFailedRecording(services.pool, sessionId);
  if (!deleted) return services.jsonResponse(200, { deleted: true, alreadyGone: true });
  await publishRecordingListsChanged(services.pool, sessionId);
  return services.jsonResponse(200, {
    deleted: true,
    message: "Recording deleted.",
  });
}

async function removeTeacherRecordingMetadata(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Only a tutor can remove this recording from their dashboard." });
  }
  const existing = await services.pool.query<{ teacher_id: string; programme_id: string }>(
    "SELECT teacher_id, programme_id FROM tgf_live_sessions WHERE id = $1",
    [sessionId],
  );
  if (!existing.rows[0]) {
    return services.jsonResponse(200, { deleted: true, alreadyGone: true });
  }
  if (existing.rows[0].teacher_id !== account.id) {
    return services.jsonResponse(403, { error: "Only the assigned tutor can delete this recording." });
  }
  const programmeAccessError = await validateTeacherProgrammeAccess(
    account,
    existing.rows[0].programme_id,
    services,
  );
  if (programmeAccessError) return programmeAccessError;
  const trashed = await moveRecordingToTrash(services.pool, sessionId, account.id);
  if (!trashed) {
    return services.jsonResponse(409, {
      error: "We couldn't delete this recording right now. Please try again or contact the admin.",
    });
  }
  await publishRecordingListsChanged(services.pool, sessionId);
  return services.jsonResponse(200, { deleted: true, movedToTrash: true, message: "Recording deleted." });
}

async function removeRecordingFromList(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role === "administrator") {
    const trashed = await moveRecordingToTrash(services.pool, sessionId, account.id);
    if (trashed) {
      await publishRecordingListsChanged(services.pool, sessionId);
      return services.jsonResponse(200, {
        deleted: true,
        movedToTrash: true,
        message: trashed.recording_status === "failed"
          ? "Entry moved to Trash."
          : "Recording moved to Trash.",
      });
    }

    const existing = await services.pool.query<{
      recording_status: string;
      recording_deleted_at: Date | null;
      recording_hidden_from_admin_at: Date | null;
    }>(
      `SELECT recording_status, recording_deleted_at, recording_hidden_from_admin_at
       FROM tgf_live_sessions WHERE id = $1 AND recording_deleted_at IS NULL`,
      [sessionId],
    );
    if (!existing.rows[0]) {
      return services.jsonResponse(200, { deleted: true, alreadyGone: true });
    }
    if (existing.rows[0].recording_deleted_at || existing.rows[0].recording_hidden_from_admin_at) {
      return services.jsonResponse(200, { deleted: true, alreadyGone: true });
    }
    if (existing.rows[0].recording_status !== "failed") {
      return services.jsonResponse(409, { error: "Only an uploaded class recording can be moved to Trash." });
    }
    return services.jsonResponse(409, {
      error: "This failed recording could not be moved to Trash. Refresh and retry.",
    });
  }
  if (account.role === "teacher") {
    return await removeTeacherRecordingMetadata(sessionId, account, services);
  }
  return dismissFailedRecording(sessionId, account, services);
}

async function resolveScheduledClassDate(
  slotId: string,
  dateLabel: string,
  services: CollaborationServices,
): Promise<string | null> {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateLabel)) return dateLabel;
  if (!/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2}$/.test(dateLabel)) {
    return null;
  }
  const result = await services.pool.query<{ class_date: string | Date }>(
    `SELECT calendar.class_date::date AS class_date
     FROM tgf_course_timetable_slots slot
     JOIN tgf_course_timetables timetable ON timetable.id = slot.timetable_id
     CROSS JOIN LATERAL generate_series(
       (NOW() AT TIME ZONE timetable.timezone)::date,
       (NOW() AT TIME ZONE timetable.timezone)::date + 370,
       INTERVAL '1 day'
     ) AS calendar(class_date)
     WHERE slot.id = $1
       AND slot.weekday = EXTRACT(ISODOW FROM calendar.class_date)::smallint
       AND to_char(calendar.class_date, 'Dy Mon DD') = $2
     ORDER BY calendar.class_date
     LIMIT 1`,
    [slotId, dateLabel],
  );
  const classDate = result.rows[0]?.class_date;
  if (!classDate) return null;
  return classDate instanceof Date ? classDate.toISOString().slice(0, 10) : String(classDate).slice(0, 10);
}

async function joinScheduledSession(
  request: Request,
  slotId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const body = await readJson(request);
  const requestedDate = typeof body.classDate === "string" ? body.classDate.trim() : "";
  const classDate = await resolveScheduledClassDate(slotId, requestedDate, services);
  if (!classDate) {
    return services.jsonResponse(400, { error: "Choose a valid class date." });
  }
  const schedule = await services.pool.query<{
    timetable_id: string;
    programme_id: string;
    programme_title: string;
    teacher_id: string;
    teacher_name: string;
    starts_at: Date;
    ends_at: Date;
    server_now: Date;
  }>(
    `SELECT timetable.id AS timetable_id, programme.id AS programme_id,
            programme.title AS programme_title, timetable.teacher_id,
            teacher.full_name AS teacher_name,
            (( $2::date + slot.starts_at) AT TIME ZONE timetable.timezone) AS starts_at,
            (( $2::date + slot.ends_at) AT TIME ZONE timetable.timezone) AS ends_at,
            NOW() AS server_now
     FROM tgf_course_timetable_slots slot
     JOIN tgf_course_timetables timetable ON timetable.id = slot.timetable_id
       AND timetable.status = 'approved'
     JOIN tgf_programmes programme ON programme.id = timetable.programme_id
       AND programme.is_active = TRUE
     JOIN tgf_users teacher ON teacher.id = timetable.teacher_id
       AND teacher.role = 'teacher' AND teacher.account_status = 'active'
       AND teacher.is_frozen = FALSE
     WHERE slot.id = $1 AND slot.weekday = EXTRACT(ISODOW FROM $2::date)::smallint`,
    [slotId, classDate],
  );
  const slot = schedule.rows[0];
  if (!slot) return services.jsonResponse(404, { error: "This timetable slot is unavailable." });
  let enrolled = false;
  if (account.role === "learner") {
    const enrollment = await services.pool.query(
      `SELECT 1 FROM tgf_enrollments
       WHERE user_id = $1 AND programme_id = $2 AND approval_status = 'approved'`,
      [account.id, slot.programme_id],
    );
    enrolled = Boolean(enrollment.rowCount);
  }
  const authorization = authorizeLiveSessionJoin({
    role: account.role,
    userId: account.id,
    teacherId: slot.teacher_id,
    enrolled,
  });
  if (!authorization.allowed ||
      (authorization.role !== "teacher" && authorization.role !== "learner" &&
       authorization.role !== "administrator")) {
    const message = account.role === "learner"
      ? "You must be enrolled in this course to join."
      : account.role === "teacher"
        ? "Only the assigned tutor can join this class."
        : "Student, tutor, or administrator access is required.";
    return services.jsonResponse(authorization.status, { error: message });
  }
  if (authorization.role === "administrator") {
    return services.jsonResponse(403, { error: "Only the assigned tutor and enrolled students can join this class." });
  }
  if (slot.server_now.getTime() < slot.starts_at.getTime() - 15 * 60 * 1000) {
    return services.jsonResponse(403, { error: "This class opens 15 minutes before it starts." });
  }
  if (slot.server_now.getTime() > slot.ends_at.getTime()) {
    return services.jsonResponse(403, { error: "This class has ended." });
  }

  const roomName = `tgf-live-${randomUUID()}`;
  const sessionResult = await services.pool.query<{
    id: string;
    room_name: string;
    started_at: Date | null;
    ended_at: Date | null;
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    recording_status: string;
  }>(
    `INSERT INTO tgf_live_sessions
       (timetable_slot_id, programme_id, teacher_id, class_date, room_name)
     VALUES ($1, $4, $5, $2::date, $3)
     ON CONFLICT (timetable_slot_id, class_date)
     DO UPDATE SET updated_at = NOW()
     RETURNING id, room_name, started_at, ended_at, class_status, recording_status`,
    [slotId, classDate, roomName, slot.programme_id, slot.teacher_id],
  );
  let session = sessionResult.rows[0];
  if (session.class_status === "cancelled") {
    return services.jsonResponse(409, { error: "This class was cancelled." });
  }
  return services.jsonResponse(200, {
    transport: "browser-recording",
    role: authorization.role,
    waitingForTeacher: authorization.role === "learner" && session.class_status === "scheduled",
    recordingAvailable: session.recording_status === "recording",
    sessionId: session.id,
    roomName: session.room_name,
    classStatus: session.class_status,
    recordingStatus: session.recording_status,
    programmeTitle: slot.programme_title,
    teacherName: slot.teacher_name,
    teacherId: slot.teacher_id,
    started: session.class_status === "live",
    startsAt: slot.starts_at,
    endsAt: slot.ends_at,
    serverNow: slot.server_now,
  });
}

function getBrowserRecordingFailureDetails(error: unknown) {
  return getRecordingStorageErrorDetails(error);
}

function logBrowserRecordingFailure(operation: string, error: unknown) {
  const details = getBrowserRecordingFailureDetails(error);
  console.error(`[browser-recording] ${operation} failed ${JSON.stringify({
    name: details.name,
    http_code: details.http_code,
    code: details.code,
    message: details.message,
  })}`);
  return details;
}

async function previewRecordingCleanup(
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  const missingConfiguration = recordingStorage.getMissingConfiguration();
  if (missingConfiguration.length > 0) {
    return services.jsonResponse(503, {
      error: "We couldn't prepare recording cleanup right now. Please try again in a moment.",
      dryRun: true,
      deleted: 0,
    });
  }
  const result = await services.pool.query<{
    session_id: string;
    recording_status: string;
    ended_at: Date | null;
    recording_url: string;
    cloudinary_public_id: string;
    recording_format: string | null;
    recording_deleted_at: Date | null;
    recording_purge_started_at: Date | null;
    recording_hidden_from_teacher_at: Date | null;
    recording_hidden_from_admin_at: Date | null;
    recording_id: string | null;
    upload_status: string | null;
    parts: Array<{ publicId: string | null; secureUrl: string; status: string }> | null;
  }>(
    `SELECT session.id::text AS session_id, session.recording_status,
            session.ended_at, session.recording_url, session.cloudinary_public_id,
            session.recording_format, session.recording_deleted_at,
            session.recording_purge_started_at,
            session.recording_hidden_from_teacher_at, session.recording_hidden_from_admin_at,
            recording.id::text AS recording_id,
            recording.upload_status,
            COALESCE((
              SELECT json_agg(json_build_object(
                'publicId', NULLIF(part.cloudinary_public_id, ''),
                'secureUrl', part.secure_url,
                'status', part.upload_status
              ) ORDER BY part.part_number)
              FROM tgf_live_recording_parts part
              WHERE part.recording_id = recording.id
            ), '[]'::json) AS parts
     FROM tgf_live_sessions session
     LEFT JOIN tgf_live_recordings recording ON recording.session_id = session.id
     ORDER BY session.created_at, session.id`,
  );
  const recordings = [];
  for (const row of result.rows) {
    const parts = Array.isArray(row.parts) ? row.parts : [];
    const partAssets = parts.filter((part) => typeof part.publicId === "string" && part.publicId);
    const legacyUnavailable = isLegacyCloudinaryRecordingUrl(row.recording_url) ||
      parts.some((part) => isLegacyCloudinaryRecordingUrl(part.secureUrl));
    const unidentifiedCurrentAsset = Boolean(
      row.recording_url && !row.cloudinary_public_id &&
      !isLegacyCloudinaryRecordingUrl(row.recording_url),
    ) || parts.some((part) =>
      part.secureUrl && !part.publicId && !isLegacyCloudinaryRecordingUrl(part.secureUrl));
    const publicIds = [...new Set([
      row.cloudinary_public_id,
      ...partAssets.map((part) => part.publicId),
    ].filter(Boolean))];
    if (publicIds.length === 0) {
      publicIds.push(`tgfvp/recordings/${row.session_id}`);
    }

    const assetChecks = [];
    for (const publicId of publicIds) {
      try {
        const check = await recordingStorage.inspectAsset(publicId);
        assetChecks.push({ exists: check.exists });
      } catch (error) {
        const details = getBrowserRecordingFailureDetails(error);
        assetChecks.push({
          exists: details.http_code === 404 ? false : null,
        });
      }
    }
    const assetExists = assetChecks.some((check) => check.exists === true)
      ? true
      : assetChecks.every((check) => check.exists === false)
        ? false
        : null;
    const assetStatus = assetExists === true
      ? assetChecks.some((check) => check.exists === false) ? "partial" : "exists"
      : assetExists === false ? "missing" : "unknown";

    let videoRoute: { works: boolean; status: number; message: string };
    try {
      const request = new Request(
        `https://localhost/api/collaboration/sessions/${encodeURIComponent(row.session_id)}/video`,
        { headers: { Range: "bytes=0-0" } },
      );
      const response = await serveRecording(request, row.session_id, account, services);
      let message = response.ok ? "The video route returned playable video data." : `The video route returned HTTP ${response.status}.`;
      if ((response.headers.get("content-type") || "").includes("application/json")) {
        const body: unknown = await response.json();
        if (isRecord(body) && typeof body.error === "string") message = body.error;
      } else if (response.body) {
        await response.body.cancel();
      }
      videoRoute = {
        works: response.status === 200 || response.status === 206,
        status: response.status,
        message,
      };
    } catch (error) {
      logBrowserRecordingFailure("Recording cleanup video check", error);
      videoRoute = {
        works: false,
        status: 503,
        message: "Video availability could not be verified.",
      };
    }

    const cleanupCandidate = isRecordingCleanupCandidate({
      ended: Boolean(row.ended_at),
      recordingStatus: row.recording_status,
      inTrash: Boolean(row.recording_deleted_at),
      purgeStarted: Boolean(row.recording_purge_started_at),
      legacyUnavailable,
      unidentifiedAsset: unidentifiedCurrentAsset,
      assetExists,
      videoRouteWorks: videoRoute.works,
      videoRouteStatus: videoRoute.status,
    });
    recordings.push({
      sessionId: row.session_id,
      status: row.recording_status,
      ended: Boolean(row.ended_at),
      legacyUnavailable,
      inTrash: Boolean(row.recording_deleted_at),
      hiddenFromTeacher: Boolean(row.recording_hidden_from_teacher_at),
      hiddenFromAdministrator: Boolean(row.recording_hidden_from_admin_at),
      assetExists,
      assetStatus,
      videoRoute,
      cleanupCandidate,
      hasRecordingRow: Boolean(row.recording_id),
      recordingUploadStatus: row.upload_status,
      recordingPartCount: partAssets.length,
    });
  }
  return services.jsonResponse(200, {
    dryRun: true,
    deleted: 0,
    count: recordings.length,
    cleanupCandidateCount: recordings.filter((recording) => recording.cleanupCandidate).length,
    recordings,
    cleanupCandidateSessionIds: recordings
      .filter((recording) => recording.cleanupCandidate)
      .map((recording) => recording.sessionId),
  }, { "Cache-Control": "no-store" });
}

async function deleteAllFailedAndLegacyRecordings(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  let payload: Record<string, unknown>;
  try {
    payload = await readJson(request);
  } catch {
    return services.jsonResponse(400, { error: "Choose valid recording entries from the cleanup preview." });
  }
  if (!Array.isArray(payload.sessionIds) ||
      payload.sessionIds.length > 500 ||
      payload.sessionIds.some((sessionId) => typeof sessionId !== "string" || !isUuid(sessionId))) {
    return services.jsonResponse(400, { error: "Choose valid recording entries from the cleanup preview." });
  }
  const requestedIds = [...new Set(payload.sessionIds as string[])];
  if (requestedIds.length === 0) {
    return services.jsonResponse(200, { deletedCount: 0, skippedCount: 0, results: [] });
  }

  const previewResponse = await previewRecordingCleanup(account, services);
  if (!previewResponse.ok) return previewResponse;
  const preview = await previewResponse.json() as {
    cleanupCandidateSessionIds?: string[];
    recordings?: Array<{ sessionId: string; status: string; cleanupCandidate: boolean }>;
  };
  const safeCandidates = new Set(preview.cleanupCandidateSessionIds || []);
  const candidateDetails = new Map(
    (preview.recordings || [])
      .filter((recording) => recording.cleanupCandidate)
      .map((recording) => [recording.sessionId, recording]),
  );
  const results: Array<{ sessionId: string; status: "deleted" | "skipped" | "failed"; message: string }> = [];
  for (const sessionId of requestedIds) {
    if (!safeCandidates.has(sessionId)) {
      results.push({
        sessionId,
        status: "skipped",
        message: "The recording is no longer eligible or a current-account asset could not be ruled out.",
      });
      continue;
    }
    const candidate = candidateDetails.get(sessionId);
    try {
      let deleted = null;
      if (candidate?.status === "failed") {
        deleted = await permanentlyDeleteFailedRecording(
          services.pool,
          sessionId,
        );
      } else if (candidate?.status === "ready") {
        const trashed = await moveRecordingToTrash(services.pool, sessionId, account.id);
        if (trashed) {
          deleted = await permanentlyDeleteRecordingFromTrash(
            services.pool,
            sessionId,
          );
        }
      }
      if (!deleted) {
        results.push({
          sessionId,
          status: "skipped",
          message: "The recording changed before cleanup and was kept.",
        });
        continue;
      }
      await publishRecordingListsChanged(services.pool, sessionId);
      results.push({
        sessionId,
        status: "deleted",
        message: "Recording entry and confirmed storage assets removed.",
      });
    } catch (error) {
      logRecordingDeleteFailure("Bulk recording cleanup", error);
      results.push({
        sessionId,
        status: "failed",
        message: "We couldn't delete this recording right now. Please try again or contact the admin.",
      });
    }
  }

  return services.jsonResponse(200, {
    deletedCount: results.filter((result) => result.status === "deleted").length,
    skippedCount: results.filter((result) => result.status === "skipped").length,
    failedCount: results.filter((result) => result.status === "failed").length,
    results,
  });
}

async function listTeacherLiveGroups(
  programmeId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Teacher access is required to manage live-class groups." });
  }
  const assignment = await services.pool.query(
    `SELECT 1
     FROM tgf_programme_teachers assignment
     JOIN tgf_programmes programme ON programme.id = assignment.programme_id
     WHERE assignment.teacher_id = $1 AND assignment.programme_id = $2
       AND programme.is_active = TRUE AND programme.deleted_at IS NULL`,
    [account.id, programmeId],
  );
  if (!assignment.rowCount) {
    return services.jsonResponse(403, { error: "You can only manage groups for an assigned course." });
  }
  const [students, groups, deletedGroups] = await Promise.all([
    services.pool.query<{ id: string; full_name: string; email: string }>(
      `SELECT learner.id, learner.full_name, learner.email
       FROM tgf_users learner
       WHERE learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE
         AND EXISTS (
           SELECT 1 FROM tgf_enrollments enrollment
           WHERE enrollment.user_id = learner.id
             AND enrollment.programme_id = $1
             AND enrollment.approval_status = 'approved'
         )
       ORDER BY lower(learner.full_name), learner.id`,
      [programmeId],
    ),
    services.pool.query<{
      id: string;
      name: string;
      member_ids: string[];
      live_session_count: number;
      upcoming_session_count: number;
    }>(
      `SELECT live_group.id, live_group.name,
              (SELECT COUNT(*)::int FROM tgf_live_sessions session
               WHERE session.group_id = live_group.id AND session.class_status = 'live'
                 AND session.ended_at IS NULL) AS live_session_count,
              (SELECT COUNT(*)::int FROM tgf_live_sessions session
               WHERE session.group_id = live_group.id AND session.class_status = 'scheduled'
                 AND session.ended_at IS NULL) AS upcoming_session_count,
              COALESCE((
                SELECT jsonb_agg(group_member.user_id::text ORDER BY lower(learner.full_name))
                FROM tgf_live_class_group_members group_member
                JOIN tgf_users learner ON learner.id = group_member.user_id
                  AND learner.role = 'learner' AND learner.account_status = 'active'
                  AND learner.is_frozen = FALSE
                WHERE group_member.group_id = live_group.id
                  AND EXISTS (
                    SELECT 1 FROM tgf_enrollments enrollment
                    WHERE enrollment.user_id = group_member.user_id
                      AND enrollment.programme_id = live_group.programme_id
                      AND enrollment.approval_status = 'approved'
                  )
              ), '[]'::jsonb) AS member_ids
       FROM tgf_live_class_groups live_group
       WHERE live_group.teacher_id = $1 AND live_group.programme_id = $2
         AND live_group.deleted_at IS NULL
       ORDER BY lower(live_group.name), live_group.created_at`,
      [account.id, programmeId],
    ),
    services.pool.query<{
      id: string;
      name: string;
      deleted_at: Date;
      member_count: number;
    }>(
      `SELECT live_group.id, live_group.name, live_group.deleted_at,
              (SELECT COUNT(*)::int FROM tgf_live_class_group_members member
               WHERE member.group_id = live_group.id) AS member_count
       FROM tgf_live_class_groups live_group
       WHERE live_group.teacher_id = $1 AND live_group.programme_id = $2
         AND live_group.deleted_at IS NOT NULL
       ORDER BY live_group.deleted_at DESC, lower(live_group.name)`,
      [account.id, programmeId],
    ),
  ]);
  return services.jsonResponse(200, {
    students: students.rows.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      email: row.email,
    })),
    groups: groups.rows.map((row) => ({
      id: row.id,
      name: row.name,
      memberIds: row.member_ids,
      liveSessionCount: Number(row.live_session_count),
      upcomingSessionCount: Number(row.upcoming_session_count),
    })),
    deletedGroups: deletedGroups.rows.map((row) => ({
      id: row.id,
      name: row.name,
      deletedAt: row.deleted_at,
      memberCount: Number(row.member_count),
    })),
  }, { "Cache-Control": "no-store" });
}

async function saveTeacherLiveGroup(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Teacher access is required to manage live-class groups." });
  }
  const body = await readJson(request);
  const programmeId = typeof body.programmeId === "string" ? body.programmeId : "";
  const groupId = typeof body.groupId === "string" ? body.groupId.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!isUuid(programmeId)) {
    return services.jsonResponse(400, { error: "Choose an assigned course." });
  }
  if (groupId && !isUuid(groupId)) {
    return services.jsonResponse(400, { error: "Choose a valid saved group." });
  }
  if (name.length < 2 || name.length > 80) {
    return services.jsonResponse(400, { error: "Enter a group name between 2 and 80 characters." });
  }
  if (!Array.isArray(body.memberIds) || body.memberIds.length === 0 || body.memberIds.length > 200 ||
      body.memberIds.some((id) => typeof id !== "string" || !isUuid(id))) {
    return services.jsonResponse(400, { error: "Select between 1 and 200 eligible students." });
  }
  const memberIds = body.memberIds as string[];
  if (new Set(memberIds).size !== memberIds.length) {
    return services.jsonResponse(400, { error: "Each student can only be selected once." });
  }

  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const assignment = await client.query(
      `SELECT programme.id
       FROM tgf_programme_teachers assignment
       JOIN tgf_programmes programme ON programme.id = assignment.programme_id
       WHERE assignment.teacher_id = $1 AND assignment.programme_id = $2
         AND programme.is_active = TRUE AND programme.deleted_at IS NULL
       FOR SHARE OF assignment, programme`,
      [account.id, programmeId],
    );
    if (!assignment.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "You can only manage groups for an assigned course." });
    }

    const eligibleMembers = await client.query<{ id: string }>(
      `SELECT learner.id
       FROM unnest($2::uuid[]) AS selected(user_id)
       JOIN tgf_users learner ON learner.id = selected.user_id
         AND learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE
       WHERE EXISTS (
         SELECT 1 FROM tgf_enrollments enrollment
         WHERE enrollment.user_id = learner.id
           AND enrollment.programme_id = $1
           AND enrollment.approval_status = 'approved'
       )
       ORDER BY learner.id
       FOR SHARE OF learner`,
      [programmeId, memberIds],
    );
    if (eligibleMembers.rowCount !== memberIds.length) {
      await client.query("ROLLBACK");
      return services.jsonResponse(400, {
        error: "Groups can include only active, approved students enrolled in this course.",
      });
    }

    let savedGroupId = groupId;
    let previousName = "";
    if (groupId) {
      const current = await client.query<{ name: string }>(
        `SELECT name FROM tgf_live_class_groups
         WHERE id = $1 AND teacher_id = $2 AND programme_id = $3
           AND deleted_at IS NULL
         FOR UPDATE`,
        [groupId, account.id, programmeId],
      );
      if (!current.rowCount) {
        await client.query("ROLLBACK");
        return services.jsonResponse(404, { error: "This saved group could not be found." });
      }
      previousName = current.rows[0].name;
      const updated = await client.query<{ id: string }>(
        `UPDATE tgf_live_class_groups
         SET name = $4, updated_at = NOW()
         WHERE id = $1 AND teacher_id = $2 AND programme_id = $3
           AND deleted_at IS NULL
         RETURNING id`,
        [groupId, account.id, programmeId, name],
      );
      if (!updated.rowCount) {
        await client.query("ROLLBACK");
        return services.jsonResponse(404, { error: "This saved group could not be found." });
      }
      savedGroupId = updated.rows[0].id;
    } else {
      const created = await client.query<{ id: string }>(
        `INSERT INTO tgf_live_class_groups (teacher_id, programme_id, name)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [account.id, programmeId, name],
      );
      savedGroupId = created.rows[0].id;
    }
    await client.query(
      `DELETE FROM tgf_live_class_group_members WHERE group_id = $1`,
      [savedGroupId],
    );
    await client.query(
      `INSERT INTO tgf_live_class_group_members (group_id, user_id)
       SELECT $1, selected.user_id
       FROM unnest($2::uuid[]) AS selected(user_id)`,
      [savedGroupId, memberIds],
    );
    await client.query(
      `INSERT INTO tgf_live_class_group_audit
         (group_id, owner_id, actor_id, programme_id, action,
          group_name, previous_name, member_count)
       VALUES ($1, $2, $2, $3, $4, $5, $6, $7)`,
      [
        savedGroupId,
        account.id,
        programmeId,
        groupId ? "updated" : "created",
        name,
        previousName,
        memberIds.length,
      ],
    );
    await client.query("COMMIT");
    return services.jsonResponse(groupId ? 200 : 201, {
      groupId: savedGroupId,
      name,
      memberIds,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error && typeof error === "object" && "code" in error &&
        String((error as { code: unknown }).code) === "23505") {
      return services.jsonResponse(409, { error: "A group with this name already exists for the selected course." });
    }
    throw error;
  } finally {
    client.release();
  }
}

async function deleteTeacherLiveGroup(
  request: Request,
  groupId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Only the group owner can delete a student group." });
  }
  const body = await readJson(request);
  const requestedAction = body.upcomingAction;
  if (requestedAction !== undefined && requestedAction !== "detach" && requestedAction !== "cancel") {
    return services.jsonResponse(400, { error: "Choose whether to keep or cancel upcoming classes." });
  }

  const client = await services.pool.connect();
  let cancelledSessionIds: string[] = [];
  let cancellationRecipients = new Set<string>();
  try {
    await client.query("BEGIN");
    const groupResult = await client.query<{
      programme_id: string;
      name: string;
    }>(
      `SELECT live_group.programme_id, live_group.name
       FROM tgf_live_class_groups live_group
       JOIN tgf_programme_teachers assignment
         ON assignment.programme_id = live_group.programme_id
        AND assignment.teacher_id = live_group.teacher_id
       JOIN tgf_programmes programme
         ON programme.id = live_group.programme_id
        AND programme.is_active = TRUE AND programme.deleted_at IS NULL
       WHERE live_group.id = $1 AND live_group.teacher_id = $2
         AND live_group.deleted_at IS NULL
       FOR UPDATE OF live_group, assignment, programme`,
      [groupId, account.id],
    );
    const group = groupResult.rows[0];
    if (!group) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This saved group could not be found." });
    }

    const linkedSessions = await client.query<{
      id: string;
      class_status: "scheduled" | "live" | "ended" | "cancelled";
    }>(
      `SELECT id, class_status
       FROM tgf_live_sessions
       WHERE group_id = $1 AND ended_at IS NULL
         AND class_status IN ('scheduled', 'live')
       FOR UPDATE`,
      [groupId],
    );
    const liveCount = linkedSessions.rows.filter((session) => session.class_status === "live").length;
    const upcoming = linkedSessions.rows.filter((session) => session.class_status === "scheduled");
    const deletionPlan = getGroupDeletionAction({
      liveSessionCount: liveCount,
      upcomingSessionCount: upcoming.length,
      action: requestedAction,
    });
    if (deletionPlan.error === "end_live") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, {
        error: "End the live class before deleting this group.",
        liveSessionCount: liveCount,
      });
    }
    if (deletionPlan.error === "choose_upcoming_action") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, {
        error: "Choose whether to keep or cancel the upcoming classes linked to this group.",
        upcomingSessionCount: upcoming.length,
        code: "group_upcoming_sessions",
      });
    }
    if (deletionPlan.error) {
      await client.query("ROLLBACK");
      return services.jsonResponse(400, { error: "Choose whether to keep or cancel the upcoming classes." });
    }

    if (upcoming.length && deletionPlan.action === "detach") {
      await client.query(
        `UPDATE tgf_live_sessions
         SET group_id = NULL, updated_at = NOW()
         WHERE group_id = $1 AND class_status = 'scheduled' AND ended_at IS NULL`,
        [groupId],
      );
    } else if (upcoming.length && deletionPlan.action === "cancel") {
      const sessionIds = upcoming.map((session) => session.id);
      const invitees = await client.query<{ user_id: string }>(
        `SELECT DISTINCT user_id
         FROM tgf_live_session_invites
         WHERE session_id = ANY($1::uuid[])`,
        [sessionIds],
      );
      cancellationRecipients = new Set([
        account.id,
        ...invitees.rows.map((row) => row.user_id),
      ]);
      cancelledSessionIds = sessionIds;
      await client.query(
        `UPDATE tgf_live_sessions
         SET class_status = 'cancelled', ended_at = COALESCE(ended_at, NOW()),
             updated_at = NOW()
         WHERE id = ANY($1::uuid[]) AND class_status = 'scheduled' AND ended_at IS NULL`,
        [sessionIds],
      );
      await client.query(
        `UPDATE tgf_live_session_attendance
         SET total_seconds = total_seconds +
               GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - current_joined_at)))::integer),
             current_joined_at = NULL, last_left_at = NOW()
         WHERE session_id = ANY($1::uuid[]) AND current_joined_at IS NOT NULL`,
        [sessionIds],
      );
      await client.query(
        `DELETE FROM tgf_notifications
         WHERE notification_type = 'live-class-invitation'
           AND data ->> 'liveSessionId' = ANY($1::text[])`,
        [sessionIds],
      );
    }

    const memberCountResult = await client.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM tgf_live_class_group_members WHERE group_id = $1",
      [groupId],
    );
    const updated = await client.query(
      `UPDATE tgf_live_class_groups
       SET deleted_at = NOW(), deleted_by = $2, updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [groupId, account.id],
    );
    if (!updated.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This group has already been deleted." });
    }
    await client.query(
      `INSERT INTO tgf_live_class_group_audit
         (group_id, owner_id, actor_id, programme_id, action, group_name,
          member_count, linked_session_count)
       VALUES ($1, $2, $2, $3, 'deleted', $4, $5, $6)`,
      [
        groupId,
        account.id,
        group.programme_id,
        group.name,
        Number(memberCountResult.rows[0]?.count || 0),
        linkedSessions.rowCount,
      ],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  await Promise.all(cancelledSessionIds.flatMap((sessionId) =>
    [...cancellationRecipients].map((recipient) =>
      publishCollaborationEvent(services.pool, recipient, "live-session-cancelled", sessionId))));
  return services.jsonResponse(200, {
    deleted: true,
    undoAvailable: true,
    message: "Group moved to deleted groups. You can restore it at any time.",
  });
}

async function restoreTeacherLiveGroup(
  groupId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Only the group owner can restore a student group." });
  }
  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const restored = await client.query<{ id: string; programme_id: string; name: string }>(
      `UPDATE tgf_live_class_groups live_group
       SET deleted_at = NULL, deleted_by = NULL, updated_at = NOW()
       FROM tgf_programme_teachers assignment, tgf_programmes programme
       WHERE live_group.id = $1 AND live_group.teacher_id = $2
         AND live_group.deleted_at IS NOT NULL
         AND assignment.teacher_id = live_group.teacher_id
         AND assignment.programme_id = live_group.programme_id
         AND programme.id = live_group.programme_id
         AND programme.is_active = TRUE AND programme.deleted_at IS NULL
       RETURNING live_group.id, live_group.programme_id, live_group.name`,
      [groupId, account.id],
    );
    if (!restored.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This deleted group could not be restored." });
    }
    await client.query(
      `INSERT INTO tgf_live_class_group_audit
         (group_id, owner_id, actor_id, programme_id, action, group_name)
       VALUES ($1, $2, $2, $3, 'restored', $4)`,
      [groupId, account.id, restored.rows[0].programme_id, restored.rows[0].name],
    );
    await client.query("COMMIT");
    return services.jsonResponse(200, { restored: true, groupId });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error && typeof error === "object" && "code" in error &&
        String((error as { code: unknown }).code) === "23505") {
      return services.jsonResponse(409, {
        error: "A current group already uses this name. Rename that group before restoring this one.",
      });
    }
    throw error;
  } finally {
    client.release();
  }
}

async function permanentlyDeleteTeacherLiveGroup(
  groupId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Only the group owner can permanently delete a student group." });
  }
  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const group = await client.query<{ programme_id: string; name: string; member_count: number }>(
      `SELECT live_group.programme_id, live_group.name,
              (SELECT COUNT(*)::int FROM tgf_live_class_group_members member
               WHERE member.group_id = live_group.id) AS member_count
       FROM tgf_live_class_groups live_group
       JOIN tgf_programme_teachers assignment
         ON assignment.teacher_id = live_group.teacher_id
        AND assignment.programme_id = live_group.programme_id
       WHERE live_group.id = $1 AND live_group.teacher_id = $2
         AND live_group.deleted_at IS NOT NULL
       FOR UPDATE OF live_group`,
      [groupId, account.id],
    );
    if (!group.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This deleted group could not be found." });
    }
    const liveSession = await client.query(
      `SELECT 1 FROM tgf_live_sessions
       WHERE group_id = $1 AND class_status = 'live' AND ended_at IS NULL
       LIMIT 1`,
      [groupId],
    );
    if (liveSession.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "End the live class before permanently deleting this group." });
    }
    await client.query(
      `INSERT INTO tgf_live_class_group_audit
         (group_id, owner_id, actor_id, programme_id, action, group_name, member_count)
       VALUES ($1, $2, $2, $3, 'permanently_deleted', $4, $5)`,
      [
        groupId,
        account.id,
        group.rows[0].programme_id,
        group.rows[0].name,
        Number(group.rows[0].member_count),
      ],
    );
    await client.query("DELETE FROM tgf_live_class_groups WHERE id = $1", [groupId]);
    await client.query("COMMIT");
    return services.jsonResponse(200, {
      deleted: true,
      message: "Group and saved member list permanently deleted. Past class history was kept.",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function listBoardMeetings(
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator" && account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Board meeting access is required." });
  }
  await services.pool.query(
    `UPDATE tgf_live_sessions
     SET recording_status = 'failed',
         recording_error = 'Recording upload timed out.',
         updated_at = NOW()
     WHERE session_kind = 'board'
       AND class_status = 'ended'
       AND recording_status = 'uploading'
       AND ended_at IS NOT NULL
       AND ended_at <= NOW() - INTERVAL '1 hour'`,
  );
  await expireBoardMeetings(services);
  const viewerId = isUuid(account.id) ? account.id : null;
  const result = await services.pool.query<{
    session_id: string;
    host_user_id: string | null;
    title: string;
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    class_date: string | Date;
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
    started_at: Date | null;
    ended_at: Date | null;
    max_end_at: Date | null;
    recording_status: string;
    recording_title: string;
    recording_shared: boolean;
    host_name: string;
    created_at: Date;
    recording_duration_seconds: number | string | null;
    recording_upload_status: string | null;
    invitees: Array<{
      id: string;
      name: string;
      photoUrl: string;
      invitedAt: Date;
    }> | null;
    attendees: Array<{
      id: string;
      name: string;
      photoUrl: string;
      role: string;
      firstJoinedAt: Date;
      lastLeftAt: Date | null;
      attendanceSeconds: number;
      isPresent: boolean;
    }> | null;
    recording_parts: Array<{
      partNumber: number;
      title: string;
      durationSeconds: number;
    }> | null;
  }>(
    `SELECT session.id AS session_id, session.host_user_id, meeting.title, session.class_status,
            session.class_date, session.started_at, session.ended_at, session.max_end_at,
            schedule.scheduled_start_at, schedule.duration_minutes, NOW() AS server_now,
            session.recording_status, session.recording_title,
            (EXISTS (
              SELECT 1 FROM tgf_board_meeting_audit shared
              WHERE shared.session_id = session.id AND shared.action = 'recording_shared'
            ) OR (session.ended_at IS NOT NULL AND session.recording_status = 'ready'))
              AS recording_shared,
            COALESCE(host.full_name, 'Administrator') AS host_name,
            session.created_at,
            COALESCE(recording.duration_seconds, 0) AS recording_duration_seconds,
            recording.upload_status AS recording_upload_status,
            COALESCE((
              SELECT json_agg(json_build_object(
                'id', teacher.id::text,
                'name', teacher.full_name,
                'photoUrl', COALESCE(
                  NULLIF(to_jsonb(teacher)->>'profile_photo_url', ''),
                  NULLIF(to_jsonb(teacher)->>'teacher_profile_photo_url', ''),
                  ''
                ),
                'invitedAt', invite.invited_at
              ) ORDER BY lower(teacher.full_name), teacher.id)
              FROM tgf_live_session_invites invite
              JOIN tgf_users teacher ON teacher.id = invite.user_id
              WHERE invite.session_id = session.id AND teacher.role = 'teacher'
            ), '[]'::json) AS invitees,
            COALESCE((
              SELECT json_agg(json_build_object(
                'id', attendee.id::text,
                'name', attendee.full_name,
                'photoUrl', COALESCE(
                  NULLIF(to_jsonb(attendee)->>'profile_photo_url', ''),
                  NULLIF(to_jsonb(attendee)->>'teacher_profile_photo_url', ''),
                  ''
                ),
                'role', attendance.participant_role,
                'firstJoinedAt', attendance.first_joined_at,
                'lastLeftAt', attendance.last_left_at,
                'attendanceSeconds', attendance.total_seconds +
                  CASE WHEN attendance.current_joined_at IS NOT NULL
                    THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - attendance.current_joined_at)))::int)
                    ELSE 0
                  END,
                'isPresent', attendance.current_joined_at IS NOT NULL
              ) ORDER BY attendance.first_joined_at, lower(attendee.full_name))
              FROM tgf_live_session_attendance attendance
              JOIN tgf_users attendee ON attendee.id = attendance.user_id
              WHERE attendance.session_id = session.id
            ), '[]'::json) AS attendees,
            COALESCE((
              SELECT json_agg(json_build_object(
                'partNumber', part.part_number,
                'title', part.part_title,
                'durationSeconds', part.duration_seconds
              ) ORDER BY part.part_number)
              FROM tgf_live_recording_parts part
              WHERE part.recording_id = recording.id AND part.upload_status = 'ready'
            ), '[]'::json) AS recording_parts
     FROM tgf_live_sessions session
     JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
     LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
     LEFT JOIN tgf_users host ON host.id = session.host_user_id
     LEFT JOIN tgf_live_recordings recording ON recording.session_id = session.id
     WHERE session.session_kind = 'board' AND meeting.deleted_at IS NULL
       AND (
         $2::text = 'administrator' OR
         EXISTS (
           SELECT 1 FROM tgf_live_session_invites invite
           WHERE invite.session_id = session.id AND invite.user_id = $1
         )
       )
     ORDER BY
       CASE WHEN session.class_status IN ('scheduled', 'live') THEN 0 ELSE 1 END,
       CASE WHEN session.class_status IN ('scheduled', 'live')
         THEN schedule.scheduled_start_at END ASC NULLS LAST,
       session.created_at DESC
     LIMIT 200`,
    [viewerId, account.role],
  );
  return services.jsonResponse(200, {
    meetings: result.rows.map((row) => {
      const parts = Array.isArray(row.recording_parts) ? row.recording_parts : [];
      const partsReady = row.recording_upload_status === "ready" && parts.length > 0;
      const recordingTitle = row.recording_title || row.title;
      const canManage = canManageBoardMeeting({
        role: account.role,
        userId: account.id,
        hostUserId: row.host_user_id,
      });
      const scheduledAt = row.scheduled_start_at?.toISOString() || null;
      return {
        sessionId: row.session_id,
        title: row.title,
        classDate: String(row.class_date).slice(0, 10),
        scheduledAt,
        durationMinutes: Number(row.duration_minutes || 60),
        joinOpensAt: scheduledAt
          ? new Date(new Date(scheduledAt).getTime() -
            BOARD_MEETING_JOIN_EARLY_MINUTES * 60_000).toISOString()
          : null,
        serverNow: row.server_now.toISOString(),
        timeZone: CAMEROON_TIMEZONE,
        joinAvailable: (account.role !== "administrator" || canManage) &&
          canJoinBoardMeetingAt({
            classStatus: row.class_status,
            scheduledAt,
            durationMinutes: Number(row.duration_minutes || 60),
            now: row.server_now.getTime(),
          }),
        classStatus: row.class_status,
        startedAt: row.started_at?.toISOString() || null,
        endedAt: row.ended_at?.toISOString() || null,
        maxEndAt: row.max_end_at?.toISOString() || null,
        hostName: row.host_name,
        createdAt: row.created_at.toISOString(),
        invitees: Array.isArray(row.invitees) ? row.invitees : [],
        attendees: Array.isArray(row.attendees) ? row.attendees : [],
        recordingStatus: partsReady
          ? "ready"
          : row.class_status === "ended" && row.recording_status === "pending"
            ? "no recording"
            : row.recording_status === "failed"
              ? "failed - retry"
              : row.recording_status,
        recordingTitle,
        recordingShared: row.recording_shared,
        durationSeconds: Number(row.recording_duration_seconds || 0),
        playbackUrl: row.recording_status === "ready" &&
          (account.role === "administrator" || row.recording_shared)
          ? `/api/collaboration/sessions/${encodeURIComponent(row.session_id)}/video`
          : "",
        recordingParts: partsReady &&
          (account.role === "administrator" || row.recording_shared)
          ? parts.map((part) => ({
            ...part,
            playbackUrl: `/api/collaboration/sessions/${encodeURIComponent(row.session_id)}/recording-parts/${part.partNumber}`,
          }))
          : [],
        canManage,
      };
    }),
  }, { "Cache-Control": "no-store" });
}

async function listBoardMeetingTeachers(
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  const result = await services.pool.query<{
    id: string;
    name: string;
    photo_url: string;
  }>(
    `SELECT id, full_name AS name,
            COALESCE(
              NULLIF(to_jsonb(teacher)->>'profile_photo_url', ''),
              NULLIF(to_jsonb(teacher)->>'teacher_profile_photo_url', ''),
              ''
            ) AS photo_url
     FROM tgf_users teacher
     WHERE role = 'teacher' AND account_status = 'active'
       AND is_frozen = FALSE AND must_change_password = FALSE
     ORDER BY lower(full_name), id`,
  );
  return services.jsonResponse(200, {
    teachers: result.rows.map((teacher) => ({
      id: teacher.id,
      name: teacher.name,
      photoUrl: teacher.photo_url
        ? `/api/teacher-profiles/${encodeURIComponent(teacher.id)}/photo`
        : "",
    })),
  }, { "Cache-Control": "no-store" });
}

async function createBoardMeeting(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to create a Board meeting." });
  }
  const body = await readJson(request);
  const validation = normalizeBoardMeetingInvitees(body.inviteeIds);
  if (validation.error || !validation.inviteeIds) {
    return services.jsonResponse(400, { error: validation.error || "Select active teachers to invite." });
  }
  const startNow = body.mode === undefined || body.mode === "startNow";
  const scheduleValidation = normalizeBoardMeetingSchedule({
    mode: startNow ? "startNow" : body.mode,
    scheduledAt: body.scheduledAt,
    durationMinutes: body.durationMinutes,
  });
  if (scheduleValidation.error || !scheduleValidation.schedule) {
    return services.jsonResponse(400, {
      error: scheduleValidation.error || "Choose a meeting time.",
    });
  }
  const schedule = scheduleValidation.schedule;
  const dateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMEROON_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const meetingDate = dateFormatter.format(new Date(schedule.scheduledAt));
  const meetingTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: CAMEROON_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(schedule.scheduledAt));
  const title = typeof body.title === "string" && body.title.trim()
    ? body.title.trim()
    : `Board meeting · ${meetingDate}`;
  if (title.length < 2 || title.length > 120) {
    return services.jsonResponse(400, { error: "Enter a meeting title between 2 and 120 characters." });
  }

  const inviteeIds = validation.inviteeIds;
  const sessionId = randomUUID();
  const roomName = `tgf-board-${randomUUID()}`;
  const hostUserId = isUuid(account.id) ? account.id : null;
  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const teachers = await client.query<{ id: string }>(
      `SELECT id FROM tgf_users
       WHERE id = ANY($1::uuid[]) AND role = 'teacher'
         AND account_status = 'active' AND is_frozen = FALSE
         AND must_change_password = FALSE
       ORDER BY id
       FOR SHARE`,
      [inviteeIds],
    );
    if (teachers.rowCount !== inviteeIds.length) {
      await client.query("ROLLBACK");
      return services.jsonResponse(400, { error: "Choose only active, approved teacher accounts." });
    }

    await client.query(
      `INSERT INTO tgf_live_sessions
         (id, timetable_slot_id, programme_id, teacher_id, host_user_id,
          group_id, session_kind, class_date, room_name, recording_status)
       VALUES ($1, NULL, NULL, NULL, $2, NULL, 'board',
               (($4::timestamptz AT TIME ZONE 'Africa/Douala')::date), $3, 'pending')`,
      [sessionId, hostUserId, roomName, schedule.scheduledAt],
    );
    await client.query(
      `INSERT INTO tgf_board_meetings (session_id, title, created_by)
       VALUES ($1, $2, $3)`,
      [sessionId, title, hostUserId],
    );
    await client.query(
      `INSERT INTO tgf_board_meeting_schedule
         (session_id, scheduled_start_at, duration_minutes, updated_at)
       VALUES ($1, $2::timestamptz, $3, NOW())`,
      [sessionId, schedule.scheduledAt, schedule.durationMinutes],
    );
    await client.query(
      `INSERT INTO tgf_live_session_invites (session_id, user_id)
       SELECT $1, invitee.user_id
       FROM unnest($2::uuid[]) AS invitee(user_id)`,
      [sessionId, inviteeIds],
    );
    await client.query(
      `INSERT INTO tgf_notifications
         (user_id, notification_type, title, body, data)
       SELECT invite.user_id, 'board-meeting-invitation',
              'Board meeting invitation', $2::text,
              jsonb_build_object(
                'liveSessionId', $3::text, 'boardMeeting', TRUE, 'title', $4::text,
                'scheduledAt', $5::text, 'durationMinutes', $6::integer
              )
       FROM tgf_live_session_invites invite
       WHERE invite.session_id = $1`,
      [
        sessionId,
        startNow
          ? `You are invited to ${title}. The meeting is ready to join.`
          : `You are invited to ${title}, scheduled for ${meetingDate} at ${meetingTime} Cameroon time.`,
        sessionId,
        title,
        schedule.scheduledAt,
        schedule.durationMinutes,
      ],
    );
    await client.query(
      `INSERT INTO tgf_board_meeting_audit (session_id, actor_id, action, details)
       VALUES ($1, $2, 'created', jsonb_build_object(
         'title', $3::text, 'inviteeCount', $4::integer,
         'scheduledAt', $5::text, 'durationMinutes', $6::integer
       ))`,
      [sessionId, hostUserId, title, inviteeIds.length, schedule.scheduledAt, schedule.durationMinutes],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  await Promise.all(inviteeIds.map((teacherId) =>
    publishCollaborationEvent(services.pool, teacherId, "notification")));
  return services.jsonResponse(201, {
    sessionId,
    title,
    invitedCount: inviteeIds.length,
    scheduledAt: schedule.scheduledAt,
    durationMinutes: schedule.durationMinutes,
    timeZone: CAMEROON_TIMEZONE,
  });
}

async function updateBoardMeeting(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to reschedule a Board meeting." });
  }
  const body = await readJson(request);
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 2 || title.length > 120) {
    return services.jsonResponse(400, { error: "Enter a meeting title between 2 and 120 characters." });
  }
  const validation = normalizeBoardMeetingInvitees(body.inviteeIds);
  if (validation.error || !validation.inviteeIds) {
    return services.jsonResponse(400, { error: validation.error || "Select active teachers to invite." });
  }
  const scheduleValidation = normalizeBoardMeetingSchedule({
    mode: "schedule",
    scheduledAt: body.scheduledAt,
    durationMinutes: body.durationMinutes,
  });
  if (scheduleValidation.error || !scheduleValidation.schedule) {
    return services.jsonResponse(400, {
      error: scheduleValidation.error || "Choose a future meeting time.",
    });
  }
  const schedule = scheduleValidation.schedule;
  const scheduledDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMEROON_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(schedule.scheduledAt));
  const scheduledTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: CAMEROON_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(schedule.scheduledAt));

  const client = await services.pool.connect();
  let affectedTeachers: string[] = [];
  try {
    await client.query("BEGIN");
    const meeting = await client.query<{
      host_user_id: string | null;
      class_status: string;
      ended_at: Date | null;
    }>(
      `SELECT session.host_user_id, session.class_status, session.ended_at
       FROM tgf_live_sessions session
       JOIN tgf_board_meetings board ON board.session_id = session.id
         AND board.deleted_at IS NULL
       WHERE session.id = $1 AND session.session_kind = 'board'
       FOR UPDATE OF session, board`,
      [sessionId],
    );
    const row = meeting.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This Board meeting could not be found." });
    }
    if (!canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: row.host_user_id,
    })) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "Only the meeting administrator can reschedule this meeting." });
    }
    if (row.class_status !== "scheduled" || row.ended_at) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "Only a meeting that has not started can be edited." });
    }

    const eligible = await client.query<{ id: string }>(
      `SELECT id FROM tgf_users
       WHERE id = ANY($1::uuid[]) AND role = 'teacher'
         AND account_status = 'active' AND is_frozen = FALSE
         AND must_change_password = FALSE
       ORDER BY id
       FOR SHARE`,
      [validation.inviteeIds],
    );
    if (eligible.rowCount !== validation.inviteeIds.length) {
      await client.query("ROLLBACK");
      return services.jsonResponse(400, { error: "Choose only active, approved teacher accounts." });
    }
    const existing = await client.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    );
    const selected = new Set(validation.inviteeIds);
    const removed = existing.rows
      .map(({ user_id }) => user_id)
      .filter((userId) => !selected.has(userId));
    if (removed.length) {
      await client.query(
        `DELETE FROM tgf_live_session_invites
         WHERE session_id = $1 AND user_id = ANY($2::uuid[])`,
        [sessionId, removed],
      );
    }
    await client.query(
      `INSERT INTO tgf_live_session_invites (session_id, user_id)
       SELECT $1, invitee.user_id
       FROM unnest($2::uuid[]) AS invitee(user_id)
       ON CONFLICT (session_id, user_id) DO NOTHING`,
      [sessionId, validation.inviteeIds],
    );
    await client.query(
      `UPDATE tgf_board_meetings
       SET title = $2, updated_at = NOW()
       WHERE session_id = $1`,
      [sessionId, title],
    );
    await client.query(
      `INSERT INTO tgf_board_meeting_schedule
         (session_id, scheduled_start_at, duration_minutes, updated_at)
       VALUES ($1, $2::timestamptz, $3, NOW())
       ON CONFLICT (session_id) DO UPDATE SET
         scheduled_start_at = EXCLUDED.scheduled_start_at,
         duration_minutes = EXCLUDED.duration_minutes,
         updated_at = NOW()`,
      [sessionId, schedule.scheduledAt, schedule.durationMinutes],
    );
    await client.query(
      `UPDATE tgf_live_sessions
       SET class_date = ($2::timestamptz AT TIME ZONE 'Africa/Douala')::date,
           updated_at = NOW()
       WHERE id = $1 AND session_kind = 'board'`,
      [sessionId, schedule.scheduledAt],
    );
    await client.query(
      `INSERT INTO tgf_board_meeting_audit (session_id, actor_id, action, details)
       VALUES ($1, $2, 'rescheduled', jsonb_build_object(
         'title', $3::text, 'scheduledAt', $4::text,
         'durationMinutes', $5::integer,
         'inviteeIds', $6::jsonb, 'removedInviteeIds', $7::jsonb
       ))`,
      [
        sessionId,
        isUuid(account.id) ? account.id : null,
        title,
        schedule.scheduledAt,
        schedule.durationMinutes,
        JSON.stringify(validation.inviteeIds),
        JSON.stringify(removed),
      ],
    );
    await client.query(
      `INSERT INTO tgf_notifications
         (user_id, notification_type, title, body, data)
       SELECT invite.user_id, 'board-meeting-updated',
              'Board meeting updated', $2::text,
              jsonb_build_object(
                'liveSessionId', $3::text, 'boardMeeting', TRUE, 'title', $4::text,
                'scheduledAt', $5::text, 'durationMinutes', $6::integer
              )
       FROM tgf_live_session_invites invite
       WHERE invite.session_id = $1`,
      [
        sessionId,
        `${title} has been updated and is scheduled for ${scheduledDate} at ${scheduledTime} Cameroon time.`,
        sessionId,
        title,
        schedule.scheduledAt,
        schedule.durationMinutes,
      ],
    );
    if (removed.length) {
      await client.query(
        `INSERT INTO tgf_notifications
           (user_id, notification_type, title, body, data)
         SELECT removed.user_id, 'board-meeting-cancelled',
                'Board meeting invitation updated',
                'You are no longer invited to this Board meeting.',
                jsonb_build_object(
                  'liveSessionId', $1::text, 'boardMeeting', TRUE, 'meetingCancelled', TRUE
                )
         FROM unnest($2::uuid[]) AS removed(user_id)`,
        [sessionId, removed],
      );
    }
    affectedTeachers = [...new Set([...validation.inviteeIds, ...removed])];
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  await Promise.all(affectedTeachers.map((teacherId) =>
    publishCollaborationEvent(services.pool, teacherId, "notification", sessionId)));
  return services.jsonResponse(200, {
    updated: true,
    scheduledAt: schedule.scheduledAt,
    durationMinutes: schedule.durationMinutes,
    timeZone: CAMEROON_TIMEZONE,
  });
}

async function moveBoardMeetingToTrash(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to delete a Board meeting." });
  }
  const current = await services.pool.query<{
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    deleted_at: Date | null;
  }>(
    `SELECT session.class_status, meeting.deleted_at
     FROM tgf_live_sessions session
     JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
     WHERE session.id = $1 AND session.session_kind = 'board'`,
    [sessionId],
  );
  const meeting = current.rows[0];
  if (!meeting) return services.jsonResponse(404, { error: "This Board meeting could not be found." });
  if (meeting.deleted_at) {
    return services.jsonResponse(200, { movedToTrash: true, alreadyInTrash: true });
  }

  const transition = meeting.class_status === "live"
    ? await endLiveSession(sessionId, account, services, true)
    : meeting.class_status === "scheduled"
      ? await cancelLiveSession(sessionId, account, services, true)
      : null;
  if (transition && !transition.ok) return transition;

  const result = await services.pool.query(
    `UPDATE tgf_board_meetings
     SET deleted_at = NOW(), deleted_by = $2, updated_at = NOW()
     WHERE session_id = $1 AND deleted_at IS NULL
     RETURNING session_id`,
    [sessionId, isUuid(account.id) ? account.id : null],
  );
  return services.jsonResponse(200, {
    movedToTrash: true,
    alreadyInTrash: !result.rowCount,
    message: "Meeting moved to Trash. Class, attendance and recording history are kept.",
  });
}

async function permanentlyDeleteBoardMeeting(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to permanently delete a Board meeting." });
  }
  const client = await services.pool.connect();
  let recipients: string[] = [];
  let title = "";
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const locked = await client.query<{
      title: string;
      class_status: "scheduled" | "live" | "ended" | "cancelled";
      cloudinary_public_id: string;
    }>(
      `SELECT meeting.title, session.class_status, session.cloudinary_public_id
       FROM tgf_live_sessions session
       JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
       WHERE session.id = $1 AND session.session_kind = 'board'
       FOR UPDATE OF session, meeting`,
      [sessionId],
    );
    const meeting = locked.rows[0];
    if (!meeting) {
      await client.query("ROLLBACK");
      transactionOpen = false;
      return services.jsonResponse(404, { error: "This Board meeting could not be found." });
    }
    if (meeting.class_status === "live") {
      await client.query("ROLLBACK");
      transactionOpen = false;
      return services.jsonResponse(409, {
        error: "This meeting is still live. End the meeting before permanently deleting it.",
      });
    }
    title = meeting.title;

    const recordingResult = await client.query<{ cloudinary_public_id: string }>(
      `SELECT part.cloudinary_public_id
       FROM tgf_live_recordings recording
       JOIN tgf_live_recording_parts part ON part.recording_id = recording.id
       WHERE recording.session_id = $1
         AND part.cloudinary_public_id <> ''`,
      [sessionId],
    );
    const publicIds = new Set<string>();
    if (meeting.cloudinary_public_id) publicIds.add(meeting.cloudinary_public_id);
    for (const part of recordingResult.rows) {
      if (part.cloudinary_public_id) publicIds.add(part.cloudinary_public_id);
    }
    if (publicIds.size) {
      try {
        const deleted = await recordingStorage.deleteAssets([...publicIds]);
        if (deleted?.skippedPublicIds?.length) {
          await client.query("ROLLBACK");
          transactionOpen = false;
          return services.jsonResponse(502, {
            error: "The recording asset could not be verified and deleted. The meeting was kept.",
          });
        }
      } catch (error) {
        services.safeLogFailure("board-meeting-permanent-delete-cloudinary", error);
        await client.query("ROLLBACK");
        transactionOpen = false;
        return services.jsonResponse(502, {
          error: "The recording asset could not be deleted. The meeting was kept.",
        });
      }
    }

    const invitees = await client.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    );
    recipients = invitees.rows.map((row) => row.user_id);

    await client.query(
      `DELETE FROM tgf_notifications
       WHERE data ->> 'liveSessionId' = $1
          OR (notification_type IN ('board-meeting-invitation', 'recording-ready', 'recording-failed')
              AND data ->> 'sessionId' = $1)`,
      [sessionId],
    );
    await client.query(
      `INSERT INTO tgf_board_meeting_deletion_audit (session_id, deleted_by_id)
       VALUES ($1, $2)`,
      [
        sessionId,
        isUuid(account.id) ? account.id : "super-admin",
      ],
    );
    await client.query("DELETE FROM tgf_live_sessions WHERE id = $1", [sessionId]);
    await client.query("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const eventRecipients = new Set(recipients);
  eventRecipients.add("administrator");
  await Promise.all([...eventRecipients].map((recipient) =>
    publishCollaborationEvent(services.pool, recipient, "notification", sessionId)));
  return services.jsonResponse(200, {
    deleted: true,
    sessionId,
    title,
  });
}

async function bulkPermanentlyDeleteBoardMeetings(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to delete Board meetings." });
  }
  const body = await readJson(request);
  const ids = Array.isArray(body.ids) ? body.ids : [];
  if (!ids.length) {
    return services.jsonResponse(400, { error: "Select at least one Board meeting." });
  }
  if (ids.length > 50) {
    return services.jsonResponse(400, { error: "Delete no more than 50 Board meetings at once." });
  }
  const uniqueIds = [...new Set(ids)].filter((id) => typeof id === "string");
  if (uniqueIds.length !== ids.length || uniqueIds.some((id) => !isUuid(id))) {
    return services.jsonResponse(400, { error: "Every selected meeting ID must be valid." });
  }

  const results = [];
  for (const sessionId of uniqueIds) {
    try {
      const response = await permanentlyDeleteBoardMeeting(sessionId, account, services);
      const body = await response.json();
      results.push(response.ok
        ? { sessionId, deleted: true, title: body.title || "" }
        : { sessionId, deleted: false, reason: body.error || "The meeting could not be deleted." });
    } catch (error) {
      services.safeLogFailure("board-meeting-bulk-delete-item", error);
      results.push({
        sessionId,
        deleted: false,
        reason: "The meeting could not be deleted.",
      });
    }
  }
  const deletedCount = results.filter((result) => result.deleted).length;
  return services.jsonResponse(200, {
    deletedCount,
    message: deletedCount
      ? `Deleted ${deletedCount} meeting${deletedCount === 1 ? "" : "s"}.`
      : "No meetings were deleted.",
    results,
  });
}

async function addBoardMeetingInvitees(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to update meeting invitations." });
  }
  const body = await readJson(request);
  const validation = normalizeBoardMeetingInvitees(body.inviteeIds);
  if (validation.error || !validation.inviteeIds) {
    return services.jsonResponse(400, { error: validation.error || "Select active teachers to invite." });
  }
  const client = await services.pool.connect();
  let newInvitees: string[] = [];
  let recordingShared = false;
  let title = "";
  let scheduledAt: Date | null = null;
  let durationMinutes = 60;
  try {
    await client.query("BEGIN");
    const meeting = await client.query<{
      host_user_id: string | null;
      title: string;
      class_status: string;
      recording_status: string;
      recording_shared: boolean;
      scheduled_start_at: Date | null;
      duration_minutes: number | null;
    }>(
      `SELECT session.host_user_id, meeting.title, session.class_status,
              session.recording_status, schedule.scheduled_start_at,
              schedule.duration_minutes,
              (EXISTS (
                SELECT 1 FROM tgf_board_meeting_audit shared
                WHERE shared.session_id = session.id AND shared.action = 'recording_shared'
              ) OR (session.ended_at IS NOT NULL AND session.recording_status = 'ready'))
                AS recording_shared
       FROM tgf_live_sessions session
       JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
         AND meeting.deleted_at IS NULL
       LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
       WHERE session.id = $1 AND session.session_kind = 'board'
       FOR UPDATE OF session, meeting`,
      [sessionId],
    );
    const row = meeting.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This Board meeting could not be found." });
    }
    if (!canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: row.host_user_id,
    })) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "Only the meeting administrator can add invitees." });
    }
    if (row.class_status !== "scheduled") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "Teachers can only be added before the meeting starts." });
    }
    title = row.title;
    scheduledAt = row.scheduled_start_at;
    durationMinutes = Number(row.duration_minutes || 60);
    recordingShared = row.recording_status === "ready" && row.recording_shared;
    const eligible = await client.query<{ id: string }>(
      `SELECT id FROM tgf_users
       WHERE id = ANY($1::uuid[]) AND role = 'teacher'
         AND account_status = 'active' AND is_frozen = FALSE
         AND must_change_password = FALSE
       ORDER BY id
       FOR SHARE`,
      [validation.inviteeIds],
    );
    if (eligible.rowCount !== validation.inviteeIds.length) {
      await client.query("ROLLBACK");
      return services.jsonResponse(400, { error: "Choose only active, approved teacher accounts." });
    }
    const inserted = await client.query<{ user_id: string }>(
      `INSERT INTO tgf_live_session_invites (session_id, user_id)
       SELECT $1, invitee.user_id
       FROM unnest($2::uuid[]) AS invitee(user_id)
       ON CONFLICT (session_id, user_id) DO NOTHING
       RETURNING user_id`,
      [sessionId, validation.inviteeIds],
    );
    newInvitees = inserted.rows.map((invitee) => invitee.user_id);
    if (newInvitees.length) {
      await client.query(
        `INSERT INTO tgf_notifications
           (user_id, notification_type, title, body, data)
         SELECT invite.user_id, 'board-meeting-invitation',
                'Board meeting invitation', $2::text,
                jsonb_build_object(
                  'liveSessionId', $3::text, 'boardMeeting', TRUE, 'title', $4::text,
                  'scheduledAt', $6::text, 'durationMinutes', $7::integer
                )
         FROM tgf_live_session_invites invite
         WHERE invite.session_id = $1 AND invite.user_id = ANY($5::uuid[])`,
        [
          sessionId,
          scheduledAt
            ? `You are invited to ${title}, scheduled for ${new Intl.DateTimeFormat("en-CA", {
              timeZone: CAMEROON_TIMEZONE,
              dateStyle: "medium",
            }).format(scheduledAt)} at ${new Intl.DateTimeFormat("en-GB", {
              timeZone: CAMEROON_TIMEZONE,
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }).format(scheduledAt)} Cameroon time.`
            : `You are invited to ${title}. Open the meeting from your teacher dashboard.`,
          sessionId,
          title,
          newInvitees,
          scheduledAt?.toISOString() || "",
          durationMinutes,
        ],
      );
      await client.query(
        `INSERT INTO tgf_board_meeting_audit (session_id, actor_id, action, details)
         VALUES ($1, $2, 'invited', jsonb_build_object('inviteeIds', $3::jsonb))`,
        [sessionId, isUuid(account.id) ? account.id : null, JSON.stringify(newInvitees)],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (recordingShared && newInvitees.length) {
    await services.pool.query(
      `INSERT INTO tgf_live_recording_notification_jobs (session_id)
       VALUES ($1)
       ON CONFLICT (session_id) DO UPDATE
       SET status = 'pending', attempts = 0, available_at = NOW(),
           locked_at = NULL, last_error = '', updated_at = NOW()`,
      [sessionId],
    );
    services.scheduleBackgroundTask(() => processRecordingNotificationJob(sessionId, services));
  }
  await Promise.all(newInvitees.map((teacherId) =>
    publishCollaborationEvent(services.pool, teacherId, "notification", sessionId)));
  return services.jsonResponse(200, {
    invitedCount: newInvitees.length,
    message: newInvitees.length
      ? `${newInvitees.length} teacher${newInvitees.length === 1 ? "" : "s"} invited.`
      : "Those teachers were already invited.",
  });
}

async function shareBoardMeetingRecording(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required to share this recording." });
  }
  const client = await services.pool.connect();
  let invitees: string[] = [];
  let title = "";
  try {
    await client.query("BEGIN");
    const meeting = await client.query<{ host_user_id: string | null; title: string; recording_status: string }>(
      `SELECT session.host_user_id, meeting.title, session.recording_status
       FROM tgf_live_sessions session
       JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
         AND meeting.deleted_at IS NULL
       WHERE session.id = $1 AND session.session_kind = 'board'
       FOR UPDATE OF session, meeting`,
      [sessionId],
    );
    const row = meeting.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This Board meeting could not be found." });
    }
    if (!canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: row.host_user_id,
    })) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "Only the meeting administrator can share this recording." });
    }
    if (row.recording_status !== "ready") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "The recording is not ready to share yet." });
    }
    title = row.title;
    const inviteResult = await client.query<{ user_id: string }>(
      `SELECT invite.user_id
       FROM tgf_live_session_invites invite
       JOIN tgf_users teacher ON teacher.id = invite.user_id
         AND teacher.role = 'teacher' AND teacher.account_status = 'active'
         AND teacher.is_frozen = FALSE
       WHERE invite.session_id = $1
       ORDER BY invite.user_id`,
      [sessionId],
    );
    invitees = inviteResult.rows.map((invitee) => invitee.user_id);
    await client.query(
      `INSERT INTO tgf_board_meeting_audit (session_id, actor_id, action, details)
       VALUES ($1, $2, 'recording_shared', jsonb_build_object('recipientCount', $3::integer))`,
      [sessionId, isUuid(account.id) ? account.id : null, invitees.length],
    );
    await client.query(
      `INSERT INTO tgf_live_recording_notification_jobs (session_id)
       VALUES ($1)
       ON CONFLICT (session_id) DO UPDATE
       SET status = 'pending', attempts = 0, available_at = NOW(),
           locked_at = NULL, last_error = '', updated_at = NOW()`,
      [sessionId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  services.scheduleBackgroundTask(() => processRecordingNotificationJob(sessionId, services));
  return services.jsonResponse(200, {
    sharedCount: invitees.length,
    message: `Recording shared with ${invitees.length} invited teacher${invitees.length === 1 ? "" : "s"}.`,
  });
}

async function listLiveSessions(
  account: CollaborationAccount,
  services: CollaborationServices,
  programmeId: string | null,
): Promise<Response> {
  if (account.role !== "teacher" && account.role !== "learner") {
    return services.jsonResponse(403, { error: "Teacher or learner access is required." });
  }
  const programmeAccessError = await validateTeacherProgrammeAccess(account, programmeId, services);
  if (programmeAccessError) return programmeAccessError;
  const result = await services.pool.query<{
    id: string;
    programme_id: string;
    programme_title: string;
    teacher_name: string;
    group_name: string | null;
    started_at: Date | null;
    ended_at: Date | null;
    invited_count: number;
  }>(
    `SELECT session.id, session.programme_id, programme.title AS programme_title,
            teacher.full_name AS teacher_name,
            COALESCE(NULLIF(session.group_name_snapshot, ''), live_group.name) AS group_name,
            session.started_at, session.ended_at,
            (SELECT COUNT(*)::int FROM tgf_live_session_invites invite
             WHERE invite.session_id = session.id) AS invited_count
     FROM tgf_live_sessions session
     JOIN tgf_programmes programme ON programme.id = session.programme_id
       AND programme.is_active = TRUE AND programme.deleted_at IS NULL
     JOIN tgf_users teacher ON teacher.id = session.teacher_id
       AND teacher.role = 'teacher' AND teacher.account_status = 'active'
       AND teacher.is_frozen = FALSE
     LEFT JOIN tgf_live_class_groups live_group ON live_group.id = session.group_id
     WHERE session.timetable_slot_id IS NULL
       AND session.ended_at IS NULL
       AND (
         ($2 = 'teacher' AND session.teacher_id = $1) OR
         ($2 = 'learner' AND
          (session.started_at IS NOT NULL OR session.created_at >= NOW() - INTERVAL '48 hours')
          AND EXISTS (
           SELECT 1
           FROM tgf_live_session_invites invite
           JOIN tgf_enrollments enrollment
             ON enrollment.user_id = invite.user_id
            AND enrollment.programme_id = session.programme_id
            AND enrollment.approval_status = 'approved'
           WHERE invite.session_id = session.id AND invite.user_id = $1
         ))
       )
       AND ($3::uuid IS NULL OR session.programme_id = $3)
       AND ($2 <> 'teacher' OR EXISTS (
         SELECT 1 FROM tgf_programme_teachers assigned
         WHERE assigned.teacher_id = $1 AND assigned.programme_id = session.programme_id
       ))
     ORDER BY session.created_at DESC
     LIMIT 100`,
    [account.id, account.role, programmeId],
  );
  return services.jsonResponse(200, {
    sessions: result.rows.map((row) => ({
      sessionId: row.id,
      programmeId: row.programme_id,
      programmeTitle: row.programme_title,
      teacherName: row.teacher_name,
      groupName: row.group_name,
      startedAt: row.started_at?.toISOString() || null,
      endedAt: row.ended_at?.toISOString() || null,
      invitedCount: Number(row.invited_count),
    })),
  });
}

async function createInstantSession(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher") {
    return services.jsonResponse(403, { error: "Only a teacher can start a live class." });
  }
  const body = await readJson(request);
  const groupId = typeof body.groupId === "string" ? body.groupId : "";
  if (!isUuid(groupId)) {
    return services.jsonResponse(400, { error: "Choose one of your saved student groups." });
  }
  const sessionId = randomUUID();
  const roomName = `tgf-live-${randomUUID()}`;
  const client = await services.pool.connect();
  let invitedStudents: string[] = [];
  let programmeTitle = "";
  try {
    await client.query("BEGIN");
    const groupResult = await client.query<{ programme_id: string; programme_title: string }>(
      `SELECT live_group.programme_id, programme.title AS programme_title
       FROM tgf_live_class_groups live_group
       JOIN tgf_programme_teachers assignment
         ON assignment.programme_id = live_group.programme_id
        AND assignment.teacher_id = live_group.teacher_id
       JOIN tgf_programmes programme
         ON programme.id = live_group.programme_id
        AND programme.is_active = TRUE AND programme.deleted_at IS NULL
       WHERE live_group.id = $1 AND live_group.teacher_id = $2
       FOR SHARE OF live_group, assignment, programme`,
      [groupId, account.id],
    );
    const group = groupResult.rows[0];
    if (!group) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "Choose a group saved for one of your assigned courses." });
    }
    programmeTitle = group.programme_title;
    const members = await client.query<{ user_id: string }>(
      `SELECT group_member.user_id
       FROM tgf_live_class_group_members group_member
       JOIN tgf_enrollments enrollment
         ON enrollment.user_id = group_member.user_id
        AND enrollment.programme_id = $2
        AND enrollment.approval_status = 'approved'
       JOIN tgf_users learner ON learner.id = group_member.user_id
         AND learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE
       WHERE group_member.group_id = $1
       ORDER BY group_member.user_id
       FOR SHARE OF group_member, enrollment, learner`,
      [groupId, group.programme_id],
    );
    if (!members.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This group has no currently eligible students. Update the group and try again." });
    }
    invitedStudents = members.rows.map((row) => row.user_id);
    await client.query(
      `INSERT INTO tgf_live_sessions
         (id, timetable_slot_id, programme_id, teacher_id, group_id,
          group_name_snapshot, class_date, room_name)
       SELECT $1, NULL, $2, $3, live_group.id, live_group.name,
              (NOW() AT TIME ZONE 'Africa/Douala')::date, $5
       FROM tgf_live_class_groups live_group
       WHERE live_group.id = $4 AND live_group.deleted_at IS NULL`,
      [sessionId, group.programme_id, account.id, groupId, roomName],
    );
    await client.query(
      `INSERT INTO tgf_live_session_invites (session_id, user_id)
       SELECT $1, selected.user_id
       FROM unnest($2::uuid[]) AS selected(user_id)`,
      [sessionId, invitedStudents],
    );
    await client.query(
      `INSERT INTO tgf_notifications
         (user_id, target_role, notification_type, title, body, data)
       SELECT invite.user_id, NULL, 'live-class-invitation',
              'Live class invitation',
              $2,
              jsonb_build_object('liveSessionId', $3::text, 'programmeId', $4::text)
       FROM tgf_live_session_invites invite
       WHERE invite.session_id = $1`,
      [
        sessionId,
        `${account.full_name} has invited you to a live class for ${group.programme_title}. Open the class from your dashboard; you can wait there until the tutor starts.`,
        sessionId,
        group.programme_id,
      ],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  await Promise.all(invitedStudents.map((studentId) =>
    publishCollaborationEvent(services.pool, studentId, "notification")));
  return services.jsonResponse(201, {
    sessionId,
    roomName,
    programmeTitle,
    teacherName: account.full_name,
    invitedCount: invitedStudents.length,
  });
}

async function joinInstantSession(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId)) return services.jsonResponse(404, { error: "This live class was not found." });
  await expireBoardMeetings(services, sessionId);
  const result = await services.pool.query<{
    room_name: string;
    session_kind: "course" | "board";
    programme_id: string | null;
    programme_title: string;
    teacher_id: string | null;
    host_user_id: string | null;
    teacher_name: string;
    started_at: Date | null;
    ended_at: Date | null;
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    recording_status: string;
    microphone_allowed: boolean;
    max_end_at: Date | null;
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
  }>(
    `SELECT session.room_name, session.session_kind, session.programme_id,
            COALESCE(board.title, programme.title, 'Live class') AS programme_title,
            session.teacher_id, session.host_user_id,
            COALESCE(host.full_name, teacher.full_name, 'Administrator') AS teacher_name,
            session.started_at, session.ended_at, session.class_status, session.recording_status,
            session.max_end_at, schedule.scheduled_start_at, schedule.duration_minutes,
            COALESCE((
              SELECT attendance.microphone_allowed
              FROM tgf_live_session_attendance attendance
              WHERE attendance.session_id = session.id AND attendance.user_id = $2
            ), FALSE) AS microphone_allowed,
            NOW() AS server_now
     FROM tgf_live_sessions session
     LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
     LEFT JOIN tgf_programmes programme ON programme.id = session.programme_id
       AND programme.is_active = TRUE AND programme.deleted_at IS NULL
     LEFT JOIN tgf_users teacher ON teacher.id = session.teacher_id
       AND teacher.role = 'teacher' AND teacher.account_status = 'active'
       AND teacher.is_frozen = FALSE
     LEFT JOIN tgf_users host ON host.id = session.host_user_id
       AND host.role = 'administrator' AND host.account_status = 'active'
       AND host.is_frozen = FALSE
     LEFT JOIN tgf_board_meetings board ON board.session_id = session.id
       AND board.deleted_at IS NULL
     WHERE session.id = $1 AND session.timetable_slot_id IS NULL
       AND (
         (session.session_kind = 'course' AND programme.id IS NOT NULL AND teacher.id IS NOT NULL)
         OR (session.session_kind = 'board' AND board.session_id IS NOT NULL)
       )`,
    [sessionId, isUuid(account.id) ? account.id : null],
  );
  const session = result.rows[0];
  if (!session) return services.jsonResponse(404, { error: "This live class is unavailable." });
  if (session.session_kind === "board") {
    const isInvitee = account.role === "teacher"
      ? await isBoardMeetingInvitee(sessionId, account.id, services)
      : false;
    if (!canJoinBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: session.host_user_id,
      isInvitee,
    })) {
      return services.jsonResponse(403, { error: "Only the meeting administrator and invited teachers can join." });
    }
    const isHost = canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: session.host_user_id,
    });
    const meetingEnded = session.class_status === "ended" ||
      session.class_status === "cancelled" || Boolean(session.ended_at);
    if (!meetingEnded && !canJoinBoardMeetingAt({
      classStatus: session.class_status,
      scheduledAt: session.scheduled_start_at?.toISOString(),
      durationMinutes: Number(session.duration_minutes),
      now: session.server_now.getTime(),
    })) {
      return services.jsonResponse(409, {
        error: "You can join this meeting starting 15 minutes before its scheduled time.",
        joinOpensAt: session.scheduled_start_at
          ? new Date(session.scheduled_start_at.getTime() -
            BOARD_MEETING_JOIN_EARLY_MINUTES * 60_000).toISOString()
          : null,
        serverNow: session.server_now.toISOString(),
      });
    }
    return services.jsonResponse(200, {
      transport: "browser-recording",
      sessionKind: "board",
      role: account.role,
      viewerId: account.id,
      isHost,
      microphoneAllowed: true,
      waitingForTeacher: false,
      recordingAvailable: session.recording_status === "recording",
      sessionId,
      roomName: session.room_name,
      classStatus: session.class_status,
      recordingStatus: session.recording_status,
      programmeTitle: session.programme_title,
      teacherName: session.teacher_name,
      teacherId: session.host_user_id || account.id,
      started: session.class_status === "live",
      startsAt: session.started_at?.toISOString() ||
        session.scheduled_start_at?.toISOString() || session.server_now.toISOString(),
      scheduledAt: session.scheduled_start_at?.toISOString() || null,
      durationMinutes: Number(session.duration_minutes || 60),
      joinOpensAt: session.scheduled_start_at
        ? new Date(session.scheduled_start_at.getTime() -
          BOARD_MEETING_JOIN_EARLY_MINUTES * 60_000).toISOString()
        : null,
      maxEndAt: session.max_end_at?.toISOString() || null,
      serverNow: session.server_now.toISOString(),
    });
  }
  let enrolled = false;
  if (account.role === "learner") {
    const access = await services.pool.query<{ enrolled: boolean }>(
      `SELECT
         EXISTS (
           SELECT 1 FROM tgf_enrollments
           WHERE user_id = $1 AND programme_id = $2 AND approval_status = 'approved'
         ) AS enrolled`,
      [account.id, session.programme_id],
    );
    enrolled = Boolean(access.rows[0]?.enrolled);
  }
  const authorization = authorizeLiveSessionJoin({
    role: account.role,
    userId: account.id,
    teacherId: session.teacher_id,
    enrolled,
  });
  if (!authorization.allowed ||
      (authorization.role !== "teacher" && authorization.role !== "learner" &&
       authorization.role !== "administrator")) {
    const message = account.role === "learner"
      ? "You must be enrolled in this course to join."
      : account.role === "teacher"
        ? "Only the assigned tutor can join this class."
        : "Student, tutor, or administrator access is required.";
    return services.jsonResponse(authorization.status, { error: message });
  }
  if (authorization.role === "administrator") {
    return services.jsonResponse(403, { error: "Only the assigned tutor and enrolled students can join this class." });
  }
  if (session.class_status === "cancelled" ||
      session.class_status === "ended" || session.ended_at) {
    return services.jsonResponse(200, {
      transport: "browser-recording",
      sessionKind: "course",
      role: authorization.role,
      viewerId: account.id,
      waitingForTeacher: false,
      recordingAvailable: false,
      sessionId,
      roomName: session.room_name,
      classStatus: session.class_status === "cancelled" ? "cancelled" : "ended",
      recordingStatus: session.recording_status,
      programmeTitle: session.programme_title,
      teacherName: session.teacher_name,
      teacherId: session.teacher_id,
      started: false,
      startsAt: session.started_at?.toISOString() || session.server_now.toISOString(),
      serverNow: session.server_now.toISOString(),
    });
  }
  return services.jsonResponse(200, {
    transport: "browser-recording",
    sessionKind: "course",
    role: authorization.role,
    viewerId: account.id,
    isHost: authorization.role === "teacher" && session.teacher_id === account.id,
    microphoneAllowed: authorization.role !== "learner" || session.microphone_allowed,
    waitingForTeacher: authorization.role === "learner" && session.class_status === "scheduled",
    recordingAvailable: session.recording_status === "recording",
    sessionId,
    roomName: session.room_name,
    classStatus: session.class_status,
    recordingStatus: session.recording_status,
    programmeTitle: session.programme_title,
    teacherName: session.teacher_name,
    teacherId: session.teacher_id,
    started: session.class_status === "live",
    startsAt: session.started_at?.toISOString() || session.server_now.toISOString(),
    maxEndAt: null,
    serverNow: session.server_now.toISOString(),
  });
}

async function startLiveSession(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const body = await readJson(request);
  const recordingAvailable = body.recordingAvailable === true;
  const sessionResult = await services.pool.query<{
    session_kind: "course" | "board";
    programme_id: string | null;
    teacher_id: string | null;
    teacher_is_assigned: boolean;
    host_user_id: string | null;
    max_end_at: Date | null;
    started_at: Date | null;
    ended_at: Date | null;
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    recording_status: string;
    egress_id: string;
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
  }>(
    `SELECT session.session_kind, session.programme_id, session.teacher_id,
            EXISTS (
              SELECT 1 FROM tgf_programme_teachers assigned
              WHERE assigned.teacher_id = session.teacher_id
                AND assigned.programme_id = session.programme_id
            ) AS teacher_is_assigned,
            session.host_user_id, session.max_end_at,
            session.started_at, session.ended_at, session.class_status,
            session.recording_status, session.egress_id,
            schedule.scheduled_start_at, schedule.duration_minutes, NOW() AS server_now
     FROM tgf_live_sessions session
     LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
     LEFT JOIN tgf_course_timetable_slots slot ON slot.id = session.timetable_slot_id
     LEFT JOIN tgf_course_timetables timetable ON timetable.id = slot.timetable_id
     WHERE session.id = $1 AND
       (session.timetable_slot_id IS NULL OR timetable.status = 'approved')`,
    [sessionId],
  );
  const session = sessionResult.rows[0];
  if (!session) return services.jsonResponse(404, { error: "This live class is unavailable." });
  const allowedHost = session.session_kind === "board"
    ? canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: session.host_user_id,
    })
    : account.role === "teacher" && session.teacher_id === account.id &&
      session.teacher_is_assigned;
  if (!allowedHost) {
    return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can start this class." });
  }
  if (session.class_status === "cancelled") {
    return services.jsonResponse(409, { error: "This class was cancelled and cannot be started." });
  }
  if (session.class_status === "ended" || session.ended_at) {
    return services.jsonResponse(409, { error: "This class has already ended." });
  }
  if (session.session_kind === "board" && !canJoinBoardMeetingAt({
    classStatus: session.class_status,
    scheduledAt: session.scheduled_start_at?.toISOString(),
    durationMinutes: Number(session.duration_minutes),
    now: session.server_now.getTime(),
  })) {
    return services.jsonResponse(409, { error: "This Board meeting is outside its scheduled join window." });
  }
  if (session.session_kind === "board" && session.max_end_at &&
      session.max_end_at.getTime() <= session.server_now.getTime()) {
    return services.jsonResponse(409, { error: "This meeting's scheduled duration has ended." });
  }
  const ownerId = isUuid(account.id) ? account.id : null;
  const ownerPredicate = `((session_kind = 'board' AND $2::text = 'administrator'
      AND (host_user_id = $3 OR host_user_id IS NULL))
    OR (session_kind = 'course' AND $2::text = 'teacher' AND teacher_id = $3
      AND EXISTS (
        SELECT 1 FROM tgf_programme_teachers assigned
        WHERE assigned.teacher_id = $3
          AND assigned.programme_id = tgf_live_sessions.programme_id
      )))`;
  if (session.class_status === "live" && session.started_at) {
    let recordingStatus = session.recording_status;
    let recordingEvent: "recording-started" | "recording-stopped" | null = null;
    if (recordingAvailable && recordingStatus !== "recording") {
      const recording = await services.pool.query(
        `UPDATE tgf_live_sessions
         SET recording_status = 'recording', recording_provider = $4,
             recording_storage_key = '', recording_error = '', updated_at = NOW()
         WHERE id = $1 AND ${ownerPredicate} AND class_status = 'live'
           AND ended_at IS NULL AND recording_status IN ('pending', 'failed')
         RETURNING id`,
        [sessionId, account.role, ownerId, recordingStorage.providerId],
      );
      if (recording.rowCount) {
        recordingStatus = "recording";
        recordingEvent = "recording-started";
      } else {
        const latest = await services.pool.query<{ recording_status: string }>(
          "SELECT recording_status FROM tgf_live_sessions WHERE id = $1",
          [sessionId],
        );
        recordingStatus = latest.rows[0]?.recording_status || recordingStatus;
      }
    } else if (!recordingAvailable && recordingStatus === "recording") {
      const recording = await services.pool.query(
        `UPDATE tgf_live_sessions
         SET recording_status = 'pending', updated_at = NOW()
         WHERE id = $1 AND ${ownerPredicate} AND class_status = 'live'
           AND ended_at IS NULL AND recording_status = 'recording'
         RETURNING id`,
        [sessionId, account.role, ownerId],
      );
      if (recording.rowCount) {
        recordingStatus = "pending";
        recordingEvent = "recording-stopped";
      } else {
        const latest = await services.pool.query<{ recording_status: string }>(
          "SELECT recording_status FROM tgf_live_sessions WHERE id = $1",
          [sessionId],
        );
        recordingStatus = latest.rows[0]?.recording_status || recordingStatus;
      }
    }
    if (recordingEvent) {
      const recipients = session.session_kind === "board"
        ? await services.pool.query<{ user_id: string }>(
          "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
          [sessionId],
        )
        : await services.pool.query<{ user_id: string }>(
          `SELECT enrollment.user_id
           FROM tgf_enrollments enrollment
           JOIN tgf_users learner ON learner.id = enrollment.user_id
             AND learner.role = 'learner' AND learner.account_status = 'active'
             AND learner.is_frozen = FALSE
           WHERE enrollment.programme_id = $1 AND enrollment.approval_status = 'approved'`,
          [session.programme_id],
        );
      await Promise.all(recipients.rows.map(({ user_id }) =>
        publishCollaborationEvent(services.pool, user_id, recordingEvent, sessionId)));
      if (session.session_kind === "board" && session.host_user_id) {
        await publishCollaborationEvent(services.pool, session.host_user_id, recordingEvent, sessionId);
      }
      if (recordingEvent === "recording-started") {
        await publishCollaborationEvent(services.pool, "administrator", recordingEvent, sessionId);
      }
    }
    return services.jsonResponse(200, {
      started: true,
      startedAt: session.started_at,
      recordingAvailable: recordingStatus === "recording",
    });
  }
  const nextStatus = transitionLiveSessionStatus(session.class_status, "start");
  if (nextStatus !== "live") {
    return services.jsonResponse(409, { error: "This class cannot be started from its current state." });
  }
  const started = await services.pool.query<{ started_at: Date }>(
    `UPDATE tgf_live_sessions
     SET started_at = NOW(), class_status = 'live',
         max_end_at = CASE WHEN session_kind = 'board'
           THEN COALESCE(
             (SELECT schedule.scheduled_start_at +
                ((schedule.duration_minutes + 15) * INTERVAL '1 minute')
              FROM tgf_board_meeting_schedule schedule
              WHERE schedule.session_id = tgf_live_sessions.id),
             NOW() + INTERVAL '3 hours'
           )
           ELSE NULL END,
         recording_status = CASE WHEN $2 THEN 'recording' ELSE 'pending' END,
         recording_provider = $3,
         recording_storage_key = '',
         egress_id = '',
         recording_error = '',
         updated_at = NOW()
     WHERE id = $1 AND class_status = 'scheduled'
       AND ended_at IS NULL AND started_at IS NULL AND egress_id = ''
       AND (
         (session_kind = 'board' AND $4::text = 'administrator'
           AND (host_user_id = $5 OR host_user_id IS NULL))
         OR (session_kind = 'course' AND $4::text = 'teacher' AND teacher_id = $5
           AND EXISTS (
             SELECT 1 FROM tgf_programme_teachers assigned
             WHERE assigned.teacher_id = $5
               AND assigned.programme_id = tgf_live_sessions.programme_id
           ))
       )
     RETURNING started_at`,
    [sessionId, recordingAvailable, recordingStorage.providerId, account.role, ownerId],
  );
  if (!started.rowCount || !started.rows[0]) {
    return services.jsonResponse(409, { error: "This class could not be started. Refresh and try again." });
  }
  await services.pool.query(
    `UPDATE tgf_live_session_attendance attendance
     SET current_joined_at = session.started_at
     FROM tgf_live_sessions session
     WHERE attendance.session_id = session.id AND session.id = $1
       AND attendance.current_joined_at IS NOT NULL`,
    [sessionId],
  );

  const participants = session.session_kind === "board"
    ? await services.pool.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    )
    : await services.pool.query<{ user_id: string }>(
      `SELECT enrollment.user_id
       FROM tgf_enrollments enrollment
       JOIN tgf_users learner ON learner.id = enrollment.user_id
         AND learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE
       WHERE enrollment.programme_id = $1 AND enrollment.approval_status = 'approved'`,
      [session.programme_id],
    );
  await Promise.all(participants.rows.map(({ user_id }) =>
    publishCollaborationEvent(services.pool, user_id, "live-session-started", sessionId)));
  if (session.session_kind === "board" && session.host_user_id) {
    await publishCollaborationEvent(services.pool, session.host_user_id, "live-session-started", sessionId);
  }
  if (recordingAvailable) {
    await publishCollaborationEvent(services.pool, "administrator", "recording-started", sessionId);
  }
  return services.jsonResponse(200, {
    started: true,
    startedAt: started.rows[0].started_at,
    recordingAvailable,
  });
}

async function endLiveSession(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
  allowAnyAdministrator = false,
): Promise<Response> {
  if (account.role !== "teacher" && account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can end this class." });
  }
  const client = await services.pool.connect();
  let invitedStudents: string[] = [];
  let enrolledStudents: string[] = [];
  let roomName = "";
  let egressId = "";
  let recordingProvider = "";
  try {
    await client.query("BEGIN");
    const sessionResult = await client.query<{
      session_kind: "course" | "board";
      teacher_id: string | null;
      teacher_is_assigned: boolean;
      host_user_id: string | null;
      ended_at: Date | null;
      class_status: "scheduled" | "live" | "ended" | "cancelled";
      programme_id: string | null;
      room_name: string;
      egress_id: string;
      recording_status: string;
      recording_provider: string;
    }>(
      `SELECT session.session_kind, session.teacher_id,
              EXISTS (
                SELECT 1 FROM tgf_programme_teachers assigned
                WHERE assigned.teacher_id = session.teacher_id
                  AND assigned.programme_id = session.programme_id
              ) AS teacher_is_assigned,
              session.host_user_id,
              session.ended_at, session.class_status,
              session.programme_id, session.room_name,
              session.egress_id, session.recording_status, session.recording_provider
       FROM tgf_live_sessions session
       WHERE session.id = $1
       FOR UPDATE`,
      [sessionId],
    );
    const session = sessionResult.rows[0];
    if (!session) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This live class is unavailable." });
    }
    const allowedHost = session.session_kind === "board"
      ? account.role === "administrator" &&
        (allowAnyAdministrator || canManageBoardMeeting({
          role: account.role,
          userId: account.id,
          hostUserId: session.host_user_id,
        }))
      : account.role === "teacher" && session.teacher_id === account.id &&
        session.teacher_is_assigned;
    if (!allowedHost) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can end this class." });
    }
    if (session.class_status === "cancelled") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This class was cancelled." });
    }
    if (session.class_status === "ended" || session.ended_at) {
      await client.query("COMMIT");
      return services.jsonResponse(200, { ended: true });
    }
    if (transitionLiveSessionStatus(session.class_status, "end") !== "ended") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "Only a live class can be ended." });
    }
    const inviteResult = await client.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    );
    invitedStudents = inviteResult.rows.map((row) => row.user_id);
    const enrolledResult = session.programme_id
      ? await client.query<{ user_id: string }>(
        `SELECT enrollment.user_id
         FROM tgf_enrollments enrollment
         JOIN tgf_users learner ON learner.id = enrollment.user_id
           AND learner.role = 'learner' AND learner.account_status = 'active'
           AND learner.is_frozen = FALSE
         WHERE enrollment.programme_id = $1 AND enrollment.approval_status = 'approved'`,
        [session.programme_id],
      )
      : { rows: [] as Array<{ user_id: string }> };
    enrolledStudents = enrolledResult.rows.map((row) => row.user_id);
    roomName = session.room_name;
    egressId = session.egress_id;
    recordingProvider = session.recording_provider;
    await client.query(
      `UPDATE tgf_live_sessions
       SET ended_at = NOW(), class_status = 'ended',
           recording_status = CASE
             WHEN recording_status = 'recording' THEN 'uploading'
             ELSE recording_status
           END,
           recording_error = CASE
             WHEN recording_status = 'recording' THEN ''
             ELSE recording_error
           END,
           updated_at = NOW()
       WHERE id = $1 AND class_status = 'live'
         AND (
           (session_kind = 'board' AND $2::text = 'administrator'
               AND ($4::boolean OR host_user_id = $3 OR host_user_id IS NULL))
           OR (session_kind = 'course' AND $2::text = 'teacher' AND teacher_id = $3
             AND EXISTS (
               SELECT 1 FROM tgf_programme_teachers assigned
               WHERE assigned.teacher_id = $3
                 AND assigned.programme_id = tgf_live_sessions.programme_id
             ))
         )`,
      [sessionId, account.role, isUuid(account.id) ? account.id : null, allowAnyAdministrator],
    );
    await client.query(
      `UPDATE tgf_live_session_attendance
       SET total_seconds = total_seconds +
             GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - current_joined_at)))::integer),
           current_joined_at = NULL, last_left_at = NOW()
       WHERE session_id = $1 AND current_joined_at IS NOT NULL`,
      [sessionId],
    );
    await client.query(
      "DELETE FROM tgf_live_class_media_signals WHERE session_id = $1",
      [sessionId],
    );
    await client.query(
      "DELETE FROM tgf_live_class_media_participants WHERE session_id = $1",
      [sessionId],
    );
    await client.query(
      `DELETE FROM tgf_notifications
       WHERE notification_type = 'live-class-invitation'
         AND data ->> 'liveSessionId' = $1`,
      [sessionId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  const recipients = new Set([...invitedStudents, ...enrolledStudents]);
  if (isUuid(account.id)) recipients.add(account.id);
  if (account.role === "administrator") recipients.add("administrator");
  await Promise.all([...recipients].map((recipient) =>
    publishCollaborationEvent(services.pool, recipient, "live-session-ended", sessionId)));
  return services.jsonResponse(200, { ended: true });
}

async function cancelLiveSession(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
  allowAnyAdministrator = false,
): Promise<Response> {
  if (account.role !== "teacher" && account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Only the assigned tutor or an administrator can cancel this class." });
  }
  const client = await services.pool.connect();
  const recipients = new Set<string>();
  try {
    await client.query("BEGIN");
    const result = await client.query<{
      session_kind: "course" | "board";
      teacher_id: string | null;
      host_user_id: string | null;
      teacher_is_assigned: boolean;
      programme_id: string | null;
      class_status: "scheduled" | "live" | "ended" | "cancelled";
      recording_status: string;
      meeting_title: string | null;
    }>(
      `SELECT session_kind, teacher_id, host_user_id, programme_id,
              board.title AS meeting_title,
              EXISTS (
                SELECT 1 FROM tgf_programme_teachers assigned
                WHERE assigned.teacher_id = tgf_live_sessions.teacher_id
                  AND assigned.programme_id = tgf_live_sessions.programme_id
              ) AS teacher_is_assigned,
              class_status, recording_status
       FROM tgf_live_sessions session
       LEFT JOIN tgf_board_meetings board ON board.session_id = session.id
       WHERE session.id = $1
       FOR UPDATE OF session`,
      [sessionId],
    );
    const session = result.rows[0];
    if (!session) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This live class is unavailable." });
    }
    const canCancel = session.session_kind === "board"
      ? account.role === "administrator" &&
        (allowAnyAdministrator || canManageBoardMeeting({
          role: account.role,
          userId: account.id,
          hostUserId: session.host_user_id,
        }))
      : account.role === "administrator" ||
        (account.role === "teacher" && session.teacher_id === account.id &&
          session.teacher_is_assigned);
    if (!canCancel) {
      await client.query("ROLLBACK");
      return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can cancel this class." });
    }
    if (session.class_status === "cancelled") {
      await client.query("COMMIT");
      return services.jsonResponse(200, { cancelled: true });
    }
    if (transitionLiveSessionStatus(session.class_status, "cancel") !== "cancelled") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "An ended class cannot be cancelled." });
    }

    const invites = await client.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    );
    for (const row of invites.rows) recipients.add(row.user_id);
    if (session.teacher_id) recipients.add(session.teacher_id);
    if (session.host_user_id) recipients.add(session.host_user_id);
    if (session.programme_id) {
      const enrolledStudents = await client.query<{ user_id: string }>(
        `SELECT enrollment.user_id
         FROM tgf_enrollments enrollment
         JOIN tgf_users learner ON learner.id = enrollment.user_id
           AND learner.role = 'learner' AND learner.account_status = 'active'
           AND learner.is_frozen = FALSE
         WHERE enrollment.programme_id = $1 AND enrollment.approval_status = 'approved'`,
        [session.programme_id],
      );
      for (const row of enrolledStudents.rows) recipients.add(row.user_id);
    }

    await client.query(
      `UPDATE tgf_live_sessions
       SET class_status = 'cancelled', ended_at = COALESCE(ended_at, NOW()),
           recording_status = CASE
             WHEN recording_status = 'recording' THEN 'uploading'
             ELSE recording_status
           END,
           updated_at = NOW()
       WHERE id = $1 AND (
         (session_kind = 'board' AND $2::text = 'administrator'
           AND ($4::boolean OR host_user_id = $3 OR host_user_id IS NULL)) OR
         (session_kind = 'course' AND $2::text = 'administrator') OR
         (session_kind = 'course' AND $2::text = 'teacher' AND teacher_id = $3
           AND EXISTS (
             SELECT 1 FROM tgf_programme_teachers assigned
             WHERE assigned.teacher_id = $3
               AND assigned.programme_id = tgf_live_sessions.programme_id
           ))
       )`,
      [sessionId, account.role, isUuid(account.id) ? account.id : null, allowAnyAdministrator],
    );
    await client.query(
      `UPDATE tgf_live_session_attendance
       SET total_seconds = total_seconds +
             GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - current_joined_at)))::integer),
           current_joined_at = NULL, last_left_at = NOW()
       WHERE session_id = $1 AND current_joined_at IS NOT NULL`,
      [sessionId],
    );
    await client.query(
      `DELETE FROM tgf_notifications
       WHERE notification_type IN ('live-class-invitation', 'board-meeting-invitation')
         AND data ->> 'liveSessionId' = $1`,
      [sessionId],
    );
    if (session.session_kind === "board") {
      await client.query(
        `INSERT INTO tgf_notifications
           (user_id, notification_type, title, body, data)
         SELECT invite.user_id, 'board-meeting-cancelled',
                'Board meeting cancelled', $2::text,
                jsonb_build_object(
                  'liveSessionId', $3::text, 'boardMeeting', TRUE,
                  'meetingCancelled', TRUE, 'title', $4::text
                )
         FROM tgf_live_session_invites invite
         WHERE invite.session_id = $1`,
        [
          sessionId,
          `${session.meeting_title || "The Board meeting"} has been cancelled.`,
          sessionId,
          session.meeting_title || "Board meeting",
        ],
      );
      await client.query(
        `INSERT INTO tgf_board_meeting_audit (session_id, actor_id, action, details)
         VALUES ($1, $2, 'cancelled', jsonb_build_object('title', $3::text))`,
        [sessionId, isUuid(account.id) ? account.id : null, session.meeting_title || "Board meeting"],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  await Promise.all([...recipients].map((recipient) =>
    publishCollaborationEvent(services.pool, recipient, "live-session-cancelled", sessionId)));
  return services.jsonResponse(200, { cancelled: true });
}

async function getSessionForAttendance(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<{
  session?: {
    session_kind: "course" | "board";
    room_name: string;
    teacher_id: string | null;
    host_user_id: string | null;
    programme_id: string | null;
    started_at: Date | null;
    ended_at: Date | null;
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
  };
  response?: Response;
}> {
  const result = await services.pool.query<{
    session_kind: "course" | "board";
    room_name: string;
    teacher_id: string | null;
    host_user_id: string | null;
    programme_id: string | null;
    started_at: Date | null;
    ended_at: Date | null;
    class_status: "scheduled" | "live" | "ended" | "cancelled";
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
  }>(
    `SELECT session.session_kind, session.room_name, session.teacher_id,
            session.host_user_id, session.programme_id, session.started_at, session.ended_at,
            session.class_status, schedule.scheduled_start_at, schedule.duration_minutes,
            NOW() AS server_now
     FROM tgf_live_sessions session
     LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
     WHERE session.id = $1`,
    [sessionId],
  );
  const session = result.rows[0];
  if (!session) return { response: services.jsonResponse(404, { error: "This live class is unavailable." }) };
  if (session.session_kind === "board" && session.class_status === "scheduled" &&
      !canJoinBoardMeetingAt({
        classStatus: session.class_status,
        scheduledAt: session.scheduled_start_at?.toISOString(),
        durationMinutes: Number(session.duration_minutes),
        now: session.server_now.getTime(),
      })) {
    return { response: services.jsonResponse(409, { error: "Board meeting attendance opens 15 minutes before its scheduled start." }) };
  }
  if (account.role === "administrator") return { session };
  if (account.role === "teacher") {
    if (session.session_kind === "board" &&
        await isBoardMeetingInvitee(sessionId, account.id, services)) {
      return { session };
    }
    return account.id === session.teacher_id
      ? { session }
      : { response: services.jsonResponse(403, { error: "Only the assigned tutor can view this class attendance." }) };
  }
  if (account.role !== "learner") {
    return { response: services.jsonResponse(403, { error: "Class attendance access is required." }) };
  }
  return { session };
}

async function listSessionAttendance(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId)) return services.jsonResponse(404, { error: "This live class was not found." });
  if (account.role !== "teacher" && account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Only the tutor or an administrator can view class attendance." });
  }
  const access = await getSessionForAttendance(sessionId, account, services);
  if (access.response) return access.response;
  if (!access.session) return services.jsonResponse(404, { error: "This live class is unavailable." });
  const attendees = await listLiveSessionAttendees(services.pool, sessionId);
  return services.jsonResponse(200, { attendees });
}

async function updateSessionAttendance(
  sessionId: string,
  action: "join" | "leave",
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId)) return services.jsonResponse(404, { error: "This live class was not found." });
  const access = await getSessionForAttendance(sessionId, account, services);
  if (access.response) return access.response;
  if (!access.session) return services.jsonResponse(404, { error: "This live class is unavailable." });
  if (access.session.session_kind === "board") {
    if (account.role !== "teacher" && account.role !== "administrator") {
      return services.jsonResponse(403, { error: "Only invited teachers and the meeting administrator can join." });
    }
    if (action === "join") {
      if (access.session.ended_at || access.session.class_status === "ended" ||
          access.session.class_status === "cancelled") {
        return services.jsonResponse(410, { error: "This meeting has ended." });
      }
      const isHost = canManageBoardMeeting({
        role: account.role,
        userId: account.id,
        hostUserId: access.session.host_user_id,
      });
      if (!canJoinBoardMeetingAt({
        classStatus: access.session.class_status,
        scheduledAt: access.session.scheduled_start_at?.toISOString(),
        durationMinutes: Number(access.session.duration_minutes),
        now: access.session.server_now.getTime(),
      })) {
        return services.jsonResponse(409, { error: "This meeting is not open yet." });
      }
      if (isUuid(account.id)) {
        await markBoardMeetingParticipantJoined(services.pool, sessionId, account.id, account.role);
      }
    } else if (isUuid(account.id)) {
      await markLiveSessionParticipantLeft(services.pool, sessionId, account.id);
    }
    const invitees = await services.pool.query<{ user_id: string }>(
      "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1",
      [sessionId],
    );
    const recipients = new Set([
      "administrator",
      ...(access.session.host_user_id ? [access.session.host_user_id] : []),
      ...invitees.rows.map((invitee) => invitee.user_id),
    ]);
    await Promise.all([...recipients].map((recipient) =>
      publishCollaborationEvent(services.pool, recipient, "live-session-attendance", sessionId)));
    return services.jsonResponse(200, { updated: true });
  }
  if (account.role !== "learner") return services.jsonResponse(200, { updated: true });

  if (action === "join") {
    if (access.session.ended_at) {
      return services.jsonResponse(410, { error: "This class has ended." });
    }
    if (!access.session.started_at) {
      return services.jsonResponse(409, { error: "This class has not started yet." });
    }
    const enrolled = await services.pool.query(
      `SELECT 1 FROM tgf_enrollments
       WHERE user_id = $1 AND programme_id = $2 AND approval_status = 'approved'`,
      [account.id, access.session.programme_id],
    );
    if (!enrolled.rowCount) {
      return services.jsonResponse(403, { error: "You must be enrolled in this course to join." });
    }
    await markLiveSessionParticipantJoined(services.pool, sessionId, account.id);
  } else {
    await markLiveSessionParticipantLeft(services.pool, sessionId, account.id);
  }
  await Promise.all([
    access.session.teacher_id
      ? publishCollaborationEvent(services.pool, access.session.teacher_id, "live-session-attendance", sessionId)
      : Promise.resolve(),
    publishCollaborationEvent(services.pool, "administrator", "live-session-attendance", sessionId),
  ]);
  return services.jsonResponse(200, { updated: true });
}

async function updateParticipantMicrophone(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "teacher" && account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Only the tutor or an administrator can manage microphones." });
  }
  const body = await readJson(request);
  const participantId = typeof body.userId === "string" ? body.userId : "";
  const allowMicrophone = body.allowMicrophone;
  if ((participantId !== "all" && !isUuid(participantId)) || typeof allowMicrophone !== "boolean") {
    return services.jsonResponse(400, { error: "Choose a student and whether to allow their microphone." });
  }
  const sessionQuery = await services.pool.query<{
    teacher_id: string;
    programme_id: string;
    started_at: Date | null;
    ended_at: Date | null;
  }>(
    `SELECT teacher_id, programme_id, started_at, ended_at
     FROM tgf_live_sessions
     WHERE id = $1`,
    [sessionId],
  );
  const session = sessionQuery.rows[0];
  if (!session) return services.jsonResponse(404, { error: "This live class is unavailable." });
  if (account.role === "teacher" && account.id !== session.teacher_id) {
    return services.jsonResponse(403, { error: "Only the assigned tutor can manage this class." });
  }
  if (!session.started_at || session.ended_at) {
    return services.jsonResponse(409, { error: "Microphone controls are available only while the class is live." });
  }

  if (participantId !== "all") {
    const enrolled = await services.pool.query(
      `SELECT 1
       FROM tgf_enrollments enrollment
       JOIN tgf_users learner ON learner.id = enrollment.user_id
         AND learner.role = 'learner' AND learner.account_status = 'active'
         AND learner.is_frozen = FALSE
       WHERE enrollment.user_id = $1 AND enrollment.programme_id = $2
         AND enrollment.approval_status = 'approved'`,
      [participantId, session.programme_id],
    );
    if (!enrolled.rowCount) {
      return services.jsonResponse(403, { error: "Only an active, enrolled student can be managed." });
    }
    const updated = await services.pool.query(
      `UPDATE tgf_live_session_attendance
       SET microphone_allowed = $3
       WHERE session_id = $1 AND user_id = $2 AND participant_role = 'learner'`,
      [sessionId, participantId, allowMicrophone],
    );
    if (!updated.rowCount) {
      return services.jsonResponse(404, { error: "That student has not joined this class." });
    }
    return services.jsonResponse(200, {
      updated: updated.rowCount,
      microphoneAllowed: allowMicrophone,
    });
  }

  const updated = await services.pool.query(
    `UPDATE tgf_live_session_attendance
     SET microphone_allowed = $2
     WHERE session_id = $1 AND participant_role = 'learner'`,
    [sessionId, allowMicrophone],
  );
  return services.jsonResponse(200, {
    updated: updated.rowCount || 0,
    microphoneAllowed: allowMicrophone,
  });
}

async function getPeerMediaAccess(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<{
  session?: {
    session_kind: "course" | "board";
    programme_id: string | null;
    teacher_id: string | null;
    host_user_id: string | null;
    class_status: string;
    ended_at: Date | null;
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
  };
  response?: Response;
}> {
  if (!isUuid(sessionId)) {
    return { response: services.jsonResponse(404, { error: "This live class was not found." }) };
  }
  await expireBoardMeetings(services, sessionId);
  if (account.role !== "teacher" && account.role !== "learner" && account.role !== "administrator") {
    return { response: services.jsonResponse(403, { error: "Only the assigned tutor and enrolled students can join this class." }) };
  }
  const result = await services.pool.query<{
    session_kind: "course" | "board";
    programme_id: string | null;
    teacher_id: string | null;
    host_user_id: string | null;
    class_status: string;
    ended_at: Date | null;
    scheduled_start_at: Date | null;
    duration_minutes: number | null;
    server_now: Date;
  }>(
    `SELECT session.session_kind, session.programme_id, session.teacher_id,
            session.host_user_id, session.class_status, session.ended_at,
            schedule.scheduled_start_at, schedule.duration_minutes, NOW() AS server_now
     FROM tgf_live_sessions session
     LEFT JOIN tgf_board_meeting_schedule schedule ON schedule.session_id = session.id
     WHERE session.id = $1 AND (
       session.session_kind = 'course' OR EXISTS (
         SELECT 1 FROM tgf_board_meetings meeting WHERE meeting.session_id = session.id
       )
     )`,
    [sessionId],
  );
  const session = result.rows[0];
  if (!session) {
    return { response: services.jsonResponse(404, { error: "This live class is unavailable." }) };
  }
  if (session.session_kind === "board") {
    const isInvitee = account.role === "teacher"
      ? await isBoardMeetingInvitee(sessionId, account.id, services)
      : false;
    if (!canJoinBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: session.host_user_id,
      isInvitee,
    })) {
      return { response: services.jsonResponse(403, { error: "Only the meeting administrator and invited teachers can join." }) };
    }
    if (session.class_status === "ended" || session.class_status === "cancelled" ||
        session.ended_at) {
      return { response: services.jsonResponse(410, { error: "This meeting has ended." }) };
    }
    if (!canJoinBoardMeetingAt({
      classStatus: session.class_status,
      scheduledAt: session.scheduled_start_at?.toISOString(),
      durationMinutes: Number(session.duration_minutes),
      now: session.server_now.getTime(),
    })) {
      return { response: services.jsonResponse(409, { error: "This meeting is not open yet." }) };
    }
    return { session };
  }
  if (account.role !== "teacher" && account.role !== "learner") {
    return { response: services.jsonResponse(403, { error: "Only the assigned tutor and enrolled students can join this class." }) };
  }
  if (account.role === "teacher") {
    if (account.id !== session.teacher_id) {
      return { response: services.jsonResponse(403, { error: "Only the assigned tutor can join this class." }) };
    }
  } else {
    const enrolled = await services.pool.query(
      `SELECT 1 FROM tgf_enrollments
       WHERE user_id = $1 AND programme_id = $2 AND approval_status = 'approved'`,
      [account.id, session.programme_id],
    );
    if (!enrolled.rowCount) {
      return { response: services.jsonResponse(403, { error: "You must be enrolled in this course to join." }) };
    }
  }
  if (session.class_status !== "live" && !session.ended_at &&
      session.class_status !== "ended" && session.class_status !== "cancelled") {
    return { response: services.jsonResponse(409, { error: "This class is not live." }) };
  }
  return { session };
}

async function handlePeerMediaRequest(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const access = await getPeerMediaAccess(sessionId, account, services);
  if (access.response) return access.response;
  const sessionEnded = Boolean(access.session?.ended_at) ||
    access.session?.class_status === "ended" ||
    access.session?.class_status === "cancelled";
  const mediaHost = access.session?.session_kind === "board"
    ? canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: access.session.host_user_id,
    })
    : account.role === "teacher";
  const mediaUserId = isUuid(account.id) ? account.id : null;
  const isSyntheticBoardHost = mediaHost && mediaUserId === null;
  if (sessionEnded) {
    if (request.method === "GET") {
      const url = new URL(request.url);
      const participantId = url.searchParams.get("participantId") || "";
      const afterValue = url.searchParams.get("after") || "0";
      const after = Number(afterValue);
      if (!isPeerMediaUuid(participantId) || !Number.isSafeInteger(after) || after < 0) {
        return services.jsonResponse(400, { error: "The live media connection is invalid." });
      }
      return services.jsonResponse(200, {
        ended: true,
        participants: [],
        signals: [],
        cursor: after,
        iceServers: [],
        turnConfigured: false,
      });
    }
    return services.jsonResponse(200, { updated: false, ended: true });
  }

  if (request.method === "GET") {
    const liveClassIceConfiguration = getLiveClassIceConfiguration();
    const participantId = new URL(request.url).searchParams.get("participantId") || "";
    const afterValue = new URL(request.url).searchParams.get("after") || "0";
    const after = Number(afterValue);
    if (!isPeerMediaUuid(participantId) || !Number.isSafeInteger(after) || after < 0) {
      return services.jsonResponse(400, { error: "The live media connection is invalid." });
    }
    const joined = await services.pool.query(
      `SELECT 1 FROM tgf_live_class_media_participants
       WHERE session_id = $1 AND participant_id = $2
         AND user_id IS NOT DISTINCT FROM $3
         AND is_board_host = $4
         AND last_seen_at > NOW() - INTERVAL '30 seconds'`,
      [sessionId, participantId, mediaUserId, isSyntheticBoardHost],
    );
    if (!joined.rowCount) {
      return services.jsonResponse(409, {
        error: "This media participant registration has expired or was replaced by another tab.",
        code: "participant_replaced",
        participantId,
      });
    }
    const [participantResult, signalResult] = await Promise.all([
      services.pool.query(
        `SELECT participant.participant_id AS id,
                COALESCE(participant.user_id::text, 'board-host') AS "userId",
                COALESCE(media_user.full_name, 'Administrator') AS name,
                CASE WHEN participant.is_board_host THEN 'teacher'
                     WHEN session.session_kind = 'board' AND media_user.role = 'administrator' THEN 'teacher'
                     WHEN session.session_kind = 'board' AND media_user.role = 'teacher' THEN 'student'
                     WHEN media_user.role = 'teacher' THEN 'teacher' ELSE 'student' END AS role,
                CASE WHEN participant.is_board_host OR session.session_kind = 'board' THEN TRUE
                     WHEN media_user.role = 'teacher' THEN TRUE
                     ELSE COALESCE(attendance.microphone_allowed, FALSE) END AS "micAllowed",
                (participant.microphone_on AND
                  (participant.is_board_host OR session.session_kind = 'board' OR media_user.role = 'teacher'
                    OR COALESCE(attendance.microphone_allowed, FALSE))) AS "microphoneOn",
                participant.camera_on AS "cameraOn",
                participant.screen_on AS "screenOn",
                COALESCE(
                  NULLIF(to_jsonb(media_user)->>'profile_photo_url', ''),
                  NULLIF(to_jsonb(media_user)->>'teacher_profile_photo_url', ''),
                  ''
                ) AS "profilePhotoUrl",
                COALESCE(media_user.teacher_profile_visible, FALSE) AS "teacherProfileVisible",
                COALESCE(to_jsonb(media_user)->>'gender', 'unspecified') AS gender
         FROM tgf_live_class_media_participants participant
         JOIN tgf_live_sessions session ON session.id = participant.session_id
         LEFT JOIN tgf_users media_user ON media_user.id = participant.user_id
           AND media_user.account_status = 'active' AND media_user.is_frozen = FALSE
         LEFT JOIN tgf_live_session_attendance attendance
           ON attendance.session_id = participant.session_id
           AND attendance.user_id = participant.user_id
           AND attendance.participant_role = 'learner'
         WHERE participant.session_id = $1
           AND (participant.is_board_host OR media_user.id IS NOT NULL)
           AND participant.last_seen_at > NOW() - INTERVAL '30 seconds'
         ORDER BY participant.last_seen_at, COALESCE(media_user.full_name, 'Administrator')`,
        [sessionId],
      ),
      services.pool.query(
        `SELECT id, from_participant_id AS "fromParticipantId",
                signal_type AS type, payload
         FROM tgf_live_class_media_signals
         WHERE session_id = $1 AND to_participant_id = $2 AND id > $3
           AND created_at > NOW() - INTERVAL '5 minutes'
         ORDER BY id
         LIMIT 100`,
        [sessionId, participantId, after],
      ),
    ]);
    const signals = signalResult.rows.map((signal) => ({
      ...signal,
      id: Number(signal.id),
    }));
    return services.jsonResponse(200, {
      participants: participantResult.rows.map((participant) => ({
        ...participant,
        profilePhotoUrl: participant.role === "teacher" && participant.teacherProfileVisible
          ? `/api/teacher-profiles/${encodeURIComponent(participant.userId)}/photo`
          : "",
        teacherProfileVisible: undefined,
      })),
      signals,
      cursor: signals.length ? signals[signals.length - 1].id : after,
      iceServers: liveClassIceConfiguration.iceServers,
      turnConfigured: liveClassIceConfiguration.hasTurnRelay,
    });
  }

  const body = await readJson(request);
  const participantId = typeof body.participantId === "string" ? body.participantId : "";
  if (!isPeerMediaUuid(participantId)) {
    return services.jsonResponse(400, { error: "The live media connection is invalid." });
  }
  if (body.action === "join" || body.action === "heartbeat") {
    if (typeof body.cameraOn !== "boolean" ||
        typeof body.microphoneOn !== "boolean" ||
        typeof body.screenOn !== "boolean") {
      return services.jsonResponse(400, { error: "The live media status is invalid." });
    }
    if (body.action === "join") {
      const client = await services.pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT id FROM tgf_live_sessions WHERE id = $1 FOR UPDATE", [sessionId]);
        const previous = await client.query(
          `SELECT participant_id
           FROM tgf_live_class_media_participants
          WHERE session_id = $1 AND user_id IS NOT DISTINCT FROM $2
            AND is_board_host = $4 AND participant_id <> $3`,
          [sessionId, mediaUserId, participantId, isSyntheticBoardHost],
        );
        const replacedParticipantIds = previous.rows.map((row) => String(row.participant_id));
        if (replacedParticipantIds.length > 0) {
          await client.query(
            `DELETE FROM tgf_live_class_media_signals
             WHERE session_id = $1
               AND (from_participant_id = ANY($2::uuid[]) OR to_participant_id = ANY($2::uuid[]))`,
            [sessionId, replacedParticipantIds],
          );
          await client.query(
            `DELETE FROM tgf_live_class_media_participants
            WHERE session_id = $1 AND user_id IS NOT DISTINCT FROM $2
              AND is_board_host = $4 AND participant_id <> $3`,
            [sessionId, mediaUserId, participantId, isSyntheticBoardHost],
          );
        }
        const presence = await client.query(
          `INSERT INTO tgf_live_class_media_participants
             (session_id, participant_id, user_id, is_board_host,
              camera_on, microphone_on, screen_on, last_seen_at)
           SELECT $1, $2, $3, $4, $5,
                  ($6 AND ($7 OR COALESCE(attendance.microphone_allowed, FALSE))),
                  $8, NOW()
           FROM tgf_live_sessions session
           LEFT JOIN tgf_users media_user ON media_user.id = $3
           LEFT JOIN tgf_live_session_attendance attendance
             ON attendance.session_id = $1 AND attendance.user_id = media_user.id
             AND attendance.participant_role = 'learner'
           WHERE session.id = $1 AND (
             ($4 AND session.session_kind = 'board' AND session.host_user_id IS NULL) OR
             (NOT $4 AND media_user.id IS NOT NULL
               AND media_user.account_status = 'active' AND media_user.is_frozen = FALSE)
           )
           ON CONFLICT (session_id, participant_id) DO UPDATE SET
             camera_on = EXCLUDED.camera_on,
             microphone_on = EXCLUDED.microphone_on,
             screen_on = EXCLUDED.screen_on,
             last_seen_at = NOW()
           WHERE tgf_live_class_media_participants.user_id IS NOT DISTINCT FROM EXCLUDED.user_id
             AND tgf_live_class_media_participants.is_board_host = EXCLUDED.is_board_host
           RETURNING participant_id`,
          [sessionId, participantId, mediaUserId, isSyntheticBoardHost,
            body.cameraOn, body.microphoneOn, mediaHost, body.screenOn],
        );
        if (!presence.rowCount) {
          await client.query("ROLLBACK");
          return services.jsonResponse(409, { error: "Your live media session could not be registered." });
        }
        await client.query("COMMIT");
        console.info("[live-class-media] participant registered", {
          sessionId,
          userId: mediaUserId || "board-host",
          participantId,
          replacedParticipantIds,
        });
      } catch (reason) {
        await client.query("ROLLBACK");
        throw reason;
      } finally {
        client.release();
      }
    } else {
      const presence = await services.pool.query(
        `UPDATE tgf_live_class_media_participants participant
         SET camera_on = $5,
             microphone_on = ($6 AND ($7 OR COALESCE((
               SELECT attendance.microphone_allowed
               FROM tgf_live_session_attendance attendance
               WHERE attendance.session_id = $1 AND attendance.user_id = $3
                 AND attendance.participant_role = 'learner'
             ), FALSE))),
             screen_on = $8,
             last_seen_at = NOW()
         WHERE participant.session_id = $1 AND participant.participant_id = $2
           AND participant.user_id IS NOT DISTINCT FROM $3
           AND participant.is_board_host = $4
           AND (
             participant.is_board_host OR EXISTS (
             SELECT 1 FROM tgf_users media_user
             WHERE media_user.id = $3
               AND media_user.account_status = 'active'
               AND media_user.is_frozen = FALSE
             )
           )
         RETURNING participant_id`,
        [sessionId, participantId, mediaUserId, isSyntheticBoardHost,
          body.cameraOn, body.microphoneOn, mediaHost, body.screenOn],
      );
      if (!presence.rowCount) {
        return services.jsonResponse(409, {
          error: "This media participant registration was replaced by another tab.",
          code: "participant_replaced",
          participantId,
        });
      }
    }
    await services.pool.query(
      `DELETE FROM tgf_live_class_media_signals
       WHERE session_id = $1 AND created_at < NOW() - INTERVAL '1 day'`,
      [sessionId],
    );
    return services.jsonResponse(200, { updated: true, participantId });
  }
  if (body.action === "signal") {
    const recipientId = typeof body.recipientId === "string" ? body.recipientId : "";
    const signal = normalizePeerMediaSignal({ type: body.type, payload: body.payload });
    if (!isPeerMediaUuid(recipientId) || recipientId === participantId || !signal) {
      return services.jsonResponse(400, { error: "The live media signal is invalid." });
    }
    const activePeers = await services.pool.query(
      `SELECT
         EXISTS (
           SELECT 1
           FROM tgf_live_class_media_participants sender
           WHERE sender.session_id = $1 AND sender.participant_id = $2
             AND sender.user_id IS NOT DISTINCT FROM $3
             AND sender.is_board_host = $5
             AND sender.last_seen_at > NOW() - INTERVAL '30 seconds'
         ) AS sender_active,
         EXISTS (
           SELECT 1
           FROM tgf_live_class_media_participants recipient
           WHERE recipient.session_id = $1 AND recipient.participant_id = $4
             AND recipient.last_seen_at > NOW() - INTERVAL '30 seconds'
         ) AS recipient_active`,
      [sessionId, participantId, mediaUserId, recipientId, isSyntheticBoardHost],
    );
    const peerPresence = activePeers.rows[0];
    if (!peerPresence?.sender_active) {
      console.warn("[live-class-media] signal rejected: sender inactive", {
        sessionId,
        senderParticipantId: participantId,
        recipientParticipantId: recipientId,
      });
      return services.jsonResponse(409, {
        error: "Your media participant registration is no longer active.",
        code: "sender_inactive",
        senderParticipantId: participantId,
        recipientParticipantId: recipientId,
      });
    }
    if (!peerPresence.recipient_active) {
      console.warn("[live-class-media] signal rejected: recipient inactive", {
        sessionId,
        senderParticipantId: participantId,
        recipientParticipantId: recipientId,
      });
      return services.jsonResponse(409, {
        error: "The other participant is no longer connected.",
        code: "recipient_inactive",
        senderParticipantId: participantId,
        recipientParticipantId: recipientId,
      });
    }
    const inserted = await services.pool.query(
      `INSERT INTO tgf_live_class_media_signals
         (session_id, from_participant_id, to_participant_id, signal_type, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id`,
      [sessionId, participantId, recipientId, signal.type, JSON.stringify(signal.payload)],
    );
    return services.jsonResponse(200, { sent: true, id: Number(inserted.rows[0].id) });
  }
  if (body.action === "leave") {
    await services.pool.query(
      `DELETE FROM tgf_live_class_media_participants
       WHERE session_id = $1 AND participant_id = $2 AND user_id = $3`,
      [sessionId, participantId, account.id],
    );
    await services.pool.query(
      `DELETE FROM tgf_live_class_media_signals
       WHERE session_id = $1
         AND (from_participant_id = $2 OR to_participant_id = $2)`,
      [sessionId, participantId],
    );
    return services.jsonResponse(200, { left: true });
  }
  return services.jsonResponse(400, { error: "Choose a valid live media action." });
}

async function failRecording(
  sessionId: string,
  reason: string,
  services: CollaborationServices,
): Promise<boolean> {
  const updated = await services.pool.query(
    `UPDATE tgf_live_sessions
     SET recording_status = 'failed', recording_error = $2, updated_at = NOW()
     WHERE id = $1 AND ended_at IS NOT NULL AND recording_status <> 'ready'
       AND recording_deleted_at IS NULL
     RETURNING id`,
    [sessionId, reason.slice(0, 1000)],
  );
  if (!updated.rowCount) return false;
  await createNotification(
    services,
    "administrator",
    "recording-failed",
    "A class recording failed",
    reason,
    { sessionId },
  );
  return true;
}

async function createRecordingReadyNotification(
  services: CollaborationServices,
  sessionId: string,
  recipientKey: string,
  userId: string | null,
  targetRole: "administrator" | null,
  title: string,
  body: string,
  data: Record<string, unknown>,
): Promise<void> {
  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const distribution = await client.query(
      `INSERT INTO tgf_live_recording_distributions
         (session_id, recipient_key, user_id, target_role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (session_id, recipient_key) DO NOTHING
       RETURNING session_id`,
      [sessionId, recipientKey, userId, targetRole],
    );
    if (distribution.rowCount) {
      await client.query(
        `INSERT INTO tgf_notifications (user_id, target_role, notification_type, title, body, data)
         VALUES ($1, $2, 'recording-ready', $3, $4, $5::jsonb)`,
        [userId, targetRole, title, body, JSON.stringify(data)],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function escapeEmailHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] || character);
}

async function sendRecordingReadyEmails(
  sessionId: string,
  programmeTitle: string,
  recipients: Array<{ email: string; name: string }>,
  services: CollaborationServices,
): Promise<number> {
  if (recipients.length === 0) return 0;
  const values: string[] = [];
  const rows = recipients.map((recipient, index) => {
    values.push(recipient.email, recipient.name);
    return `($1, $${index * 2 + 2}, $${index * 2 + 3})`;
  });
  await services.pool.query(
    `INSERT INTO tgf_live_recording_notification_emails
       (session_id, recipient_email, recipient_name)
     VALUES ${rows.join(", ")}
     ON CONFLICT (session_id, recipient_email) DO UPDATE
       SET recipient_name = EXCLUDED.recipient_name, updated_at = NOW()
       WHERE tgf_live_recording_notification_emails.status <> 'sent'`,
    [sessionId, ...values],
  );
  const pending = await services.pool.query<{
    recipient_email: string;
    recipient_name: string;
  }>(
    `SELECT recipient_email, recipient_name
     FROM tgf_live_recording_notification_emails
     WHERE session_id = $1 AND status IN ('pending', 'failed')
       AND next_attempt_at <= NOW()
     ORDER BY recipient_email`,
    [sessionId],
  );
  if (pending.rowCount === 0) return 0;

  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.MAIL_FROM?.trim();
  const baseUrl = process.env.APP_BASE_URL?.trim();
  if (!host || !from || !baseUrl) {
    await services.pool.query(
      `UPDATE tgf_live_recording_notification_emails
       SET status = 'failed', attempts = attempts + 1,
           next_attempt_at = NOW() + INTERVAL '60 seconds',
           last_error = 'SMTP_CONFIGURATION_MISSING', updated_at = NOW()
       WHERE session_id = $1 AND recipient_email = ANY($2::text[])`,
      [sessionId, pending.rows.map((row) => row.recipient_email)],
    );
    services.safeLogFailure("Live recording email configuration", new Error("SMTP configuration is incomplete."));
    return pending.rows.length;
  }

  let recordingLink: string;
  try {
    recordingLink = new URL(
      `/api/collaboration/sessions/${encodeURIComponent(sessionId)}/video`,
      baseUrl,
    ).toString();
  } catch {
    await services.pool.query(
      `UPDATE tgf_live_recording_notification_emails
       SET status = 'failed', attempts = attempts + 1,
           next_attempt_at = NOW() + INTERVAL '60 seconds',
           last_error = 'APP_BASE_URL_INVALID', updated_at = NOW()
       WHERE session_id = $1 AND recipient_email = ANY($2::text[])`,
      [sessionId, pending.rows.map((row) => row.recipient_email)],
    );
    services.safeLogFailure("Live recording email URL", new Error("APP_BASE_URL is invalid."));
    return pending.rows.length;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    await services.pool.query(
      `UPDATE tgf_live_recording_notification_emails
       SET status = 'failed', attempts = attempts + 1,
           next_attempt_at = NOW() + INTERVAL '60 seconds',
           last_error = 'SMTP_PORT_INVALID', updated_at = NOW()
       WHERE session_id = $1 AND recipient_email = ANY($2::text[])`,
      [sessionId, pending.rows.map((row) => row.recipient_email)],
    );
    services.safeLogFailure("Live recording email configuration", new Error("SMTP_PORT is invalid."));
    return pending.rows.length;
  }
  if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASS)) {
    await services.pool.query(
      `UPDATE tgf_live_recording_notification_emails
       SET status = 'failed', attempts = attempts + 1,
           next_attempt_at = NOW() + INTERVAL '60 seconds',
           last_error = 'SMTP_AUTH_CONFIGURATION_INCOMPLETE', updated_at = NOW()
       WHERE session_id = $1 AND recipient_email = ANY($2::text[])`,
      [sessionId, pending.rows.map((row) => row.recipient_email)],
    );
    services.safeLogFailure("Live recording email configuration", new Error("SMTP authentication configuration is incomplete."));
    return pending.rows.length;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    pool: true,
    maxConnections: 3,
    ...(process.env.SMTP_USER && process.env.SMTP_PASS
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }
      : {}),
  });
  const safeTitle = escapeEmailHtml(programmeTitle);
  const text = `The ${programmeTitle} recording is ready. Sign in to your TGF Vocational Pathways account to watch it:\n\n${recordingLink}`;
  const html = `<p>The <strong>${safeTitle}</strong> recording is ready.</p><p>Sign in to your TGF Vocational Pathways account to watch it: <a href="${escapeEmailHtml(recordingLink)}">Watch the private recording</a></p>`;

  try {
    let failed = 0;
    await mapWithConcurrency(pending.rows, 3, async (recipient) => {
      try {
        await transporter.sendMail({
          from,
          to: recipient.recipient_email,
          subject: `Recording ready: ${programmeTitle}`,
          text: `Hello ${recipient.recipient_name},\n\n${text}`,
          html: `<p>Hello ${escapeEmailHtml(recipient.recipient_name)},</p>${html}`,
        });
        await services.pool.query(
          `UPDATE tgf_live_recording_notification_emails
           SET status = 'sent', attempts = attempts + 1, sent_at = NOW(),
               last_error = '', updated_at = NOW()
           WHERE session_id = $1 AND recipient_email = $2`,
          [sessionId, recipient.recipient_email],
        );
      } catch (error) {
        failed += 1;
        const code = isRecord(error) && typeof error.code === "string"
          ? error.code.slice(0, 100)
          : "SMTP_DELIVERY_FAILED";
        await services.pool.query(
          `UPDATE tgf_live_recording_notification_emails
           SET status = 'failed', attempts = attempts + 1,
               next_attempt_at = NOW() + INTERVAL '60 seconds',
               last_error = $3, updated_at = NOW()
           WHERE session_id = $1 AND recipient_email = $2`,
          [sessionId, recipient.recipient_email, code],
        );
        services.safeLogFailure("Live recording email delivery", error);
      }
    });
    return failed;
  } finally {
    transporter.close();
  }
}

async function mapWithConcurrency<T>(
  values: T[],
  concurrency: number,
  operation: (value: T) => Promise<void>,
): Promise<void> {
  let nextIndex = 0;
  let firstError: unknown = null;
  await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, async () => {
    while (nextIndex < values.length) {
      const currentIndex = nextIndex++;
      try {
        await operation(values[currentIndex]);
      } catch (error) {
        firstError ||= error;
      }
    }
  }));
  if (firstError) throw firstError;
}

async function distributeCompletedRecording(
  sessionId: string,
  session: {
    session_kind: "course" | "board";
    programme_id: string | null;
    programme_title: string;
    teacher_id: string | null;
    host_user_id: string | null;
    teacher_name: string;
  },
  services: CollaborationServices,
): Promise<void> {
  if (session.session_kind === "board") {
    const data = { sessionId, meetingTitle: session.programme_title };
    await createRecordingReadyNotification(
      services,
      sessionId,
      "administrator",
      null,
      "administrator",
      "A Board meeting recording is ready",
      session.programme_title,
      data,
    );
    const administrators = await services.pool.query<{ email: string; name: string }>(
      `SELECT email, full_name AS name
       FROM tgf_users
       WHERE role = 'administrator' AND account_status = 'active'
         AND is_frozen = FALSE`,
    );
    const invitees = await services.pool.query<{ id: string; email: string; name: string }>(
      `SELECT teacher.id, teacher.email, teacher.full_name AS name
       FROM tgf_live_session_invites invite
       JOIN tgf_users teacher ON teacher.id = invite.user_id
         AND teacher.role = 'teacher' AND teacher.account_status = 'active'
         AND teacher.is_frozen = FALSE
       WHERE invite.session_id = $1
       ORDER BY invite.invited_at, teacher.id`,
      [sessionId],
    );
    await mapWithConcurrency(invitees.rows, 5, (invitee) =>
      createRecordingReadyNotification(
        services,
        sessionId,
        invitee.id,
        invitee.id,
        null,
        "A Board meeting recording is ready",
        `The ${session.programme_title} recording is ready in your live meetings.`,
        data,
      ));
    const recipients = new Map<string, { email: string; name: string }>();
    for (const recipient of [...administrators.rows, ...invitees.rows]) {
      const email = recipient.email.trim();
      if (email) recipients.set(email.toLowerCase(), { email, name: recipient.name });
    }
    const failedEmails = await sendRecordingReadyEmails(
      sessionId,
      session.programme_title,
      [...recipients.values()],
      services,
    );
    if (failedEmails > 0) throw new Error("Some recording-ready emails could not be delivered.");
    await mapWithConcurrency(invitees.rows, 5, (invitee) =>
      publishCollaborationEvent(services.pool, invitee.id, "recording-ready", sessionId));
    return;
  }
  if (!session.programme_id || !session.teacher_id) {
    throw new Error("The course recording is missing its course assignment.");
  }
  const students = await services.pool.query<{ id: string; email: string; name: string }>(
    `SELECT enrollment.user_id AS id, learner.email, learner.full_name AS name
     FROM tgf_enrollments enrollment
     JOIN tgf_users learner ON learner.id = enrollment.user_id
       AND learner.role = 'learner' AND learner.account_status = 'active'
       AND learner.is_frozen = FALSE
     WHERE enrollment.programme_id = $1 AND enrollment.approval_status = 'approved'`,
    [session.programme_id],
  );
  const data = { sessionId, programmeId: session.programme_id };
  await mapWithConcurrency(students.rows, 5, (student) =>
    createRecordingReadyNotification(
      services,
      sessionId,
      student.id,
      student.id,
      null,
      "A class recording is ready",
      `The ${session.programme_title} class recording is ready. Sign in to your student dashboard to watch it.`,
      data,
    ));
  await createRecordingReadyNotification(
    services,
    sessionId,
    session.teacher_id,
    session.teacher_id,
    null,
    "Your class recording is ready",
    `The ${session.programme_title} recording is available in My Live Classes.`,
    data,
  );
  await createRecordingReadyNotification(
    services,
    sessionId,
    "administrator",
    null,
    "administrator",
    "A class recording is ready",
    `${session.programme_title} · taught by ${session.teacher_name}.`,
    data,
  );
  const teacher = await services.pool.query<{ email: string; name: string }>(
    `SELECT email, full_name AS name
     FROM tgf_users
     WHERE id = $1 AND role = 'teacher' AND account_status = 'active'
       AND is_frozen = FALSE`,
    [session.teacher_id],
  );
  const administrators = await services.pool.query<{ email: string; name: string }>(
    `SELECT email, full_name AS name
     FROM tgf_users
     WHERE role = 'administrator' AND account_status = 'active'
       AND is_frozen = FALSE`,
  );
  const recipients = new Map<string, { email: string; name: string }>();
  for (const recipient of [
    ...students.rows,
    ...teacher.rows,
    ...administrators.rows,
  ]) {
    const email = recipient.email.trim();
    if (email) recipients.set(email.toLowerCase(), { email, name: recipient.name });
  }
  const failedEmails = await sendRecordingReadyEmails(
    sessionId,
    session.programme_title,
    [...recipients.values()],
    services,
  );
  if (failedEmails > 0) throw new Error("Some recording-ready emails could not be delivered.");
  await mapWithConcurrency(students.rows, 5, (student) =>
    publishCollaborationEvent(services.pool, student.id, "recording-ready", sessionId));
}

async function processRecordingNotificationJob(
  sessionId: string,
  services: CollaborationServices,
): Promise<void> {
  const claimed = await services.pool.query<{ attempts: number }>(
    `UPDATE tgf_live_recording_notification_jobs
     SET status = 'processing', attempts = attempts + 1,
         locked_at = NOW(), updated_at = NOW()
     WHERE session_id = $1 AND (
       (status IN ('pending', 'failed') AND available_at <= NOW()) OR
       (status = 'processing' AND locked_at < NOW() - INTERVAL '15 minutes')
     )
     RETURNING attempts`,
    [sessionId],
  );
  if (!claimed.rowCount) return;

  try {
    const result = await services.pool.query<{
      session_kind: "course" | "board";
      programme_id: string | null;
      programme_title: string;
      teacher_id: string | null;
      host_user_id: string | null;
      teacher_name: string;
    }>(
      `SELECT session.session_kind, session.programme_id,
              COALESCE(meeting.title, programme.title, 'Board meeting') AS programme_title,
              session.teacher_id, session.host_user_id,
              COALESCE(host.full_name, teacher.full_name, 'Administrator') AS teacher_name
       FROM tgf_live_sessions session
       LEFT JOIN tgf_programmes programme ON programme.id = session.programme_id
       LEFT JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
       LEFT JOIN tgf_users teacher ON teacher.id = session.teacher_id
       LEFT JOIN tgf_users host ON host.id = session.host_user_id
       WHERE session.id = $1 AND session.recording_status = 'ready'`,
      [sessionId],
    );
    const session = result.rows[0];
    if (!session) throw new Error("The completed recording is no longer available.");
    await distributeCompletedRecording(sessionId, session, services);
    if (session.teacher_id) {
      await publishCollaborationEvent(services.pool, session.teacher_id, "recording-ready", sessionId);
    }
    await publishCollaborationEvent(services.pool, "administrator", "recording-ready", sessionId);
    await services.pool.query(
      `UPDATE tgf_live_recording_notification_jobs
       SET status = 'complete', locked_at = NULL, last_error = '', updated_at = NOW()
       WHERE session_id = $1`,
      [sessionId],
    );
  } catch (error) {
    const attempts = Number(claimed.rows[0].attempts || 1);
    const delaySeconds = Math.min(3600, 60 * (2 ** Math.min(attempts - 1, 5)));
    await services.pool.query(
      `UPDATE tgf_live_recording_notification_jobs
       SET status = 'failed', locked_at = NULL,
           available_at = NOW() + ($2 * INTERVAL '1 second'),
           last_error = 'DELIVERY_FAILED', updated_at = NOW()
       WHERE session_id = $1`,
      [sessionId, delaySeconds],
    );
    services.safeLogFailure("Live recording notification job", error);
  }
}

async function retryRecordingNotificationJob(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (account.role !== "administrator") {
    return services.jsonResponse(403, { error: "Administrator access is required." });
  }
  const reset = await services.pool.query(
    `UPDATE tgf_live_recording_notification_jobs job
     SET status = 'pending', available_at = NOW(), locked_at = NULL,
         last_error = '', updated_at = NOW()
     FROM tgf_live_sessions session
     WHERE job.session_id = $1 AND session.id = job.session_id
       AND session.recording_status = 'ready' AND job.status = 'failed'
     RETURNING job.session_id`,
    [sessionId],
  );
  if (!reset.rowCount) {
    return services.jsonResponse(409, { error: "There is no failed recording notification job to retry." });
  }
  await services.pool.query(
    `UPDATE tgf_live_recording_notification_emails
     SET status = 'pending', next_attempt_at = NOW(), last_error = '', updated_at = NOW()
     WHERE session_id = $1 AND status = 'failed'`,
    [sessionId],
  );
  services.scheduleBackgroundTask(() => processRecordingNotificationJob(sessionId, services));
  return services.jsonResponse(202, { queued: true });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function createBrowserRecordingSignature(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const session = await services.pool.query<{
    session_kind: "course" | "board";
    teacher_id: string | null;
    host_user_id: string | null;
    teacher_is_assigned: boolean;
    class_status: string;
    ended_at: Date | null;
    recording_status: string;
    recording_url: string | null;
    cloudinary_public_id: string | null;
    recording_provider: string;
    recording_purge_started_at: Date | null;
  }>(
    `SELECT session_kind, teacher_id, host_user_id,
            EXISTS (
              SELECT 1 FROM tgf_programme_teachers assigned
              WHERE assigned.teacher_id = tgf_live_sessions.teacher_id
                AND assigned.programme_id = tgf_live_sessions.programme_id
            ) AS teacher_is_assigned,
            class_status, ended_at,
            recording_status, recording_provider,
            recording_url, cloudinary_public_id, recording_purge_started_at
     FROM tgf_live_sessions WHERE id = $1 AND recording_deleted_at IS NULL`,
    [sessionId],
  );
  const row = session.rows[0];
  if (!row) return services.jsonResponse(404, { error: "This class recording was not found." });
  const canUpload = row.session_kind === "board"
    ? canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: row.host_user_id,
    })
    : account.role === "teacher" && row.teacher_id === account.id && row.teacher_is_assigned;
  if (!canUpload) {
    return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can upload this recording." });
  }
  const publicId = `tgfvp/recordings/${sessionId}`;
  if (row.ended_at && row.recording_status === "ready" &&
      row.recording_url && row.cloudinary_public_id === publicId &&
      !isLegacyCloudinaryRecordingUrl(row.recording_url) &&
      !row.recording_purge_started_at) {
    return services.jsonResponse(200, { alreadyFinalized: true });
  }
  const liveRecording = row.class_status === "live" && !row.ended_at && row.recording_status === "recording";
  const postClassUpload = Boolean(row.ended_at) && ["uploading", "failed", "ready"].includes(row.recording_status);
  if ((!liveRecording && !postClassUpload) || row.recording_purge_started_at) {
    return services.jsonResponse(409, { error: "This class is not ready to accept a browser recording." });
  }
  if (recordingStorage.getMissingConfiguration().length > 0) {
    console.error("[browser-recording] signing unavailable: missing configuration", {
      missing: recordingStorage.getMissingConfiguration(),
    });
    return services.jsonResponse(503, {
      error: "Recording upload is temporarily unavailable.",
    });
  }
  let uploadTicket;
  try {
    const storageTicket = recordingStorage.createUploadTicket(publicId);
    uploadTicket = {
      alreadyUploadedStatus: storageTicket.alreadyUploadedStatus,
      chunkSizeBytes: storageTicket.chunkSizeBytes,
      fields: {},
      fileFieldName: "file",
      headers: {
        "Content-Range": "bytes {start}-{end}/{total}",
        "X-Unique-Upload-Id": "{uploadId}",
      },
      method: "POST",
      sessionId,
      response: {
        doneField: "done",
        assetIdField: "sessionId",
      },
      url: `/api/collaboration/sessions/${encodeURIComponent(sessionId)}/recording-range`,
    };
  } catch (error) {
    logBrowserRecordingFailure("Recording upload authorization", error);
    return services.jsonResponse(503, {
      error: "The recording upload could not be started.",
    });
  }
  const storedAsset = await services.pool.query(
    `UPDATE tgf_live_sessions
     SET cloudinary_public_id = $4, updated_at = NOW()
    WHERE id = $1 AND (
      (session_kind = 'board' AND $2::text = 'administrator'
        AND (host_user_id = $3 OR host_user_id IS NULL)) OR
      (session_kind = 'course' AND $2::text = 'teacher' AND teacher_id = $3
        AND EXISTS (
          SELECT 1 FROM tgf_programme_teachers assigned
          WHERE assigned.teacher_id = $3
            AND assigned.programme_id = tgf_live_sessions.programme_id
        ))
    ) AND (
      (class_status = 'live' AND ended_at IS NULL AND recording_status = 'recording') OR
      (ended_at IS NOT NULL AND recording_status IN ('uploading', 'failed', 'ready'))
    )
       AND recording_deleted_at IS NULL
       AND recording_purge_started_at IS NULL
     RETURNING id`,
    [sessionId, account.role, isUuid(account.id) ? account.id : null, publicId],
  );
  if (!storedAsset.rowCount) {
    return services.jsonResponse(409, { error: "This class is not ready to accept a browser recording." });
  }
  return services.jsonResponse(200, { upload: uploadTicket });
}

async function uploadBrowserRecordingRange(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const session = await services.pool.query<{
    session_kind: "course" | "board";
    teacher_id: string | null;
    host_user_id: string | null;
    teacher_is_assigned: boolean;
    class_status: string;
    ended_at: Date | null;
    recording_status: string;
    recording_purge_started_at: Date | null;
  }>(
    `SELECT session_kind, teacher_id, host_user_id,
            EXISTS (
              SELECT 1 FROM tgf_programme_teachers assigned
              WHERE assigned.teacher_id = tgf_live_sessions.teacher_id
                AND assigned.programme_id = tgf_live_sessions.programme_id
            ) AS teacher_is_assigned,
            class_status, ended_at,
            recording_status, recording_purge_started_at
     FROM tgf_live_sessions WHERE id = $1 AND recording_deleted_at IS NULL`,
    [sessionId],
  );
  const row = session.rows[0];
  if (!row || row.recording_purge_started_at ||
      !(row.session_kind === "board"
        ? canManageBoardMeeting({
          role: account.role,
          userId: account.id,
          hostUserId: row.host_user_id,
        })
        : account.role === "teacher" && row.teacher_id === account.id && row.teacher_is_assigned) ||
      !((row.class_status === "live" && !row.ended_at && row.recording_status === "recording") ||
        (row.ended_at && ["uploading", "failed", "ready"].includes(row.recording_status)))) {
    return services.jsonResponse(404, { error: "This recording is unavailable." });
  }
  const contentRange = request.headers.get("content-range") || "";
  const range = /^bytes (\d+)-(\d+)\/(-1|\d+)$/.exec(contentRange);
  const uploadId = request.headers.get("x-unique-upload-id") || "";
  if (!range || !/^[0-9a-f-]{36}$/i.test(uploadId)) {
    return services.jsonResponse(400, { error: "We couldn't upload this recording. Please try again." });
  }
  const start = Number(range[1]);
  const end = Number(range[2]);
  const total = Number(range[3]);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return services.jsonResponse(400, { error: "We couldn't upload this recording. Please try again." });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size !== end - start + 1 ||
      file.size <= 0 || file.size > 6 * 1024 * 1024) {
    return services.jsonResponse(400, { error: "We couldn't upload this recording. Please try again." });
  }
  try {
    const result = await recordingStorage.uploadRange(
      `tgfvp/recordings/${sessionId}`,
      uploadId,
      start,
      end,
      total,
      file,
    );
    if (result.status === 409 && !result.done) {
      return services.jsonResponse(502, { error: "We couldn't confirm the upload. Please try again." });
    }
    return services.jsonResponse(200, { done: result.done, sessionId });
  } catch (error) {
    logBrowserRecordingFailure("Recording upload range", error);
    return services.jsonResponse(503, { error: "We couldn't upload this recording. Please try again." });
  }
}

async function completeBrowserRecording(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  let clientMetrics: {
    totalBytes: number;
    rangeCount: number;
    signDurationMs: number;
    uploadDurationMs: number;
  } | null = null;
  const requestBody = await request.text();
  if (requestBody.trim()) {
    let payload: unknown;
    try {
      payload = JSON.parse(requestBody);
    } catch {
      return services.jsonResponse(400, { error: "We couldn't finish saving this recording. Please try again." });
    }
    if (!isRecord(payload) || !isRecord(payload.metrics)) {
      return services.jsonResponse(400, { error: "We couldn't finish saving this recording. Please try again." });
    }
    const metrics = payload.metrics;
    const values = [
      metrics.totalBytes,
      metrics.rangeCount,
      metrics.signDurationMs,
      metrics.uploadDurationMs,
    ];
    if (values.some((value) => typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) ||
        Number(metrics.totalBytes) > 5_000_000_000_000 ||
        Number(metrics.rangeCount) > 1_000_000 ||
        Number(metrics.signDurationMs) > 86_400_000 ||
        Number(metrics.uploadDurationMs) > 86_400_000) {
      return services.jsonResponse(400, { error: "We couldn't finish saving this recording. Please try again." });
    }
    clientMetrics = {
      totalBytes: Number(metrics.totalBytes),
      rangeCount: Number(metrics.rangeCount),
      signDurationMs: Number(metrics.signDurationMs),
      uploadDurationMs: Number(metrics.uploadDurationMs),
    };
  }
  const sessionResult = await services.pool.query<{
    session_kind: "course" | "board";
    programme_id: string | null;
    teacher_id: string | null;
    host_user_id: string | null;
    teacher_is_assigned: boolean;
    programme_title: string;
    teacher_name: string;
    recording_status: string;
    recording_url: string | null;
    cloudinary_public_id: string | null;
    ended_at: Date | null;
    recording_provider: string;
    recording_purge_started_at: Date | null;
  }>(
    `SELECT session.session_kind, session.programme_id, session.teacher_id,
            session.host_user_id,
            EXISTS (
              SELECT 1 FROM tgf_programme_teachers assigned
              WHERE assigned.teacher_id = session.teacher_id
                AND assigned.programme_id = session.programme_id
            ) AS teacher_is_assigned,
            COALESCE(meeting.title, programme.title, 'Board meeting') AS programme_title,
            COALESCE(host.full_name, teacher.full_name, 'Administrator') AS teacher_name,
            session.recording_status, session.recording_url, session.cloudinary_public_id,
            session.ended_at, session.recording_provider,
            session.recording_purge_started_at
     FROM tgf_live_sessions session
     LEFT JOIN tgf_programmes programme ON programme.id = session.programme_id
     LEFT JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
     LEFT JOIN tgf_users teacher ON teacher.id = session.teacher_id
     LEFT JOIN tgf_users host ON host.id = session.host_user_id
     WHERE session.id = $1 AND session.recording_deleted_at IS NULL`,
    [sessionId],
  );
  const session = sessionResult.rows[0];
  if (!session) return services.jsonResponse(404, { error: "This class recording was not found." });
  const canComplete = session.session_kind === "board"
    ? canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: session.host_user_id,
    })
    : account.role === "teacher" && session.teacher_id === account.id &&
      session.teacher_is_assigned;
  if (!canComplete) {
    return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can complete this recording." });
  }
  const publicId = `tgfvp/recordings/${sessionId}`;
  if (session.ended_at && session.recording_status === "ready" &&
      session.recording_url && session.cloudinary_public_id === publicId &&
      !isLegacyCloudinaryRecordingUrl(session.recording_url) &&
      !session.recording_purge_started_at) {
    const queued = await services.pool.query(
      `INSERT INTO tgf_live_recording_notification_jobs (session_id)
       VALUES ($1) ON CONFLICT (session_id) DO NOTHING
       RETURNING session_id`,
      [sessionId],
    );
    if (queued.rowCount) {
      services.scheduleBackgroundTask(() => processRecordingNotificationJob(sessionId, services));
    }
    return services.jsonResponse(200, { ready: true, alreadyFinalized: true });
  }
  if (!session.ended_at || session.recording_purge_started_at ||
      !["uploading", "failed", "ready"].includes(session.recording_status)) {
    return services.jsonResponse(409, { error: "This recording can't be completed yet." });
  }
  if (recordingStorage.getMissingConfiguration().length > 0) {
    console.error("[browser-recording] finalization unavailable: missing configuration", {
      missing: recordingStorage.getMissingConfiguration(),
    });
    return services.jsonResponse(503, {
      error: "The recording could not be processed. Please try again or contact the admin.",
    });
  }

  const finalizeStartedAt = performance.now();
  let uploaded: { secureUrl: string; format: "mp4" | "webm"; bytes: number } | null;
  try {
    uploaded = await recordingStorage.verifyAsset(publicId);
  } catch (error) {
    logBrowserRecordingFailure("Recording asset verification", error);
    return services.jsonResponse(503, {
      error: "The recording could not be processed. Please try again or contact the admin.",
    });
  }
  if (!uploaded) {
    return services.jsonResponse(422, { error: "We couldn't complete this recording. Please try again or contact the admin." });
  }

  const client = await services.pool.connect();
  try {
    await client.query("BEGIN");
    const saved = await client.query<{ started_at: Date | null; created_at: Date }>(
      `UPDATE tgf_live_sessions
       SET recording_status = 'ready', recording_url = $2, cloudinary_public_id = $3,
           recording_format = $4, recording_error = '',
           recording_hidden_from_admin_at = NULL, recording_hidden_from_teacher_at = NULL,
           updated_at = NOW()
       WHERE id = $1 AND (
         (session_kind = 'board' AND $5::text = 'administrator'
           AND (host_user_id = $6 OR host_user_id IS NULL)) OR
         (session_kind = 'course' AND $5::text = 'teacher' AND teacher_id = $6
           AND EXISTS (
             SELECT 1 FROM tgf_programme_teachers assigned
             WHERE assigned.teacher_id = $6
               AND assigned.programme_id = tgf_live_sessions.programme_id
           ))
       ) AND ended_at IS NOT NULL
         AND recording_status IN ('uploading', 'failed', 'ready')
         AND recording_deleted_at IS NULL
         AND recording_purge_started_at IS NULL
       RETURNING started_at, created_at`,
      [sessionId, uploaded.secureUrl, publicId, uploaded.format, account.role,
        isUuid(account.id) ? account.id : null],
    );
    if (!saved.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "We couldn't save this recording. Please try again." });
    }
    const metrics = clientMetrics || {
      totalBytes: uploaded.bytes,
      rangeCount: 0,
      signDurationMs: 0,
      uploadDurationMs: 0,
    };
    const finalizeDurationMs = Math.max(0, Math.round(performance.now() - finalizeStartedAt));
    const readyDurationMs = Math.max(
      0,
      Date.now() - new Date(saved.rows[0].started_at || saved.rows[0].created_at).getTime(),
    );
    await client.query(
      `INSERT INTO tgf_live_recording_upload_metrics
         (session_id, total_bytes, range_count, sign_duration_ms,
          upload_duration_ms, finalize_duration_ms, ready_duration_ms, ready_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       ON CONFLICT (session_id) DO UPDATE
         SET total_bytes = EXCLUDED.total_bytes,
             range_count = EXCLUDED.range_count,
             sign_duration_ms = EXCLUDED.sign_duration_ms,
             upload_duration_ms = EXCLUDED.upload_duration_ms,
             finalize_duration_ms = EXCLUDED.finalize_duration_ms,
             ready_duration_ms = EXCLUDED.ready_duration_ms,
             ready_at = NOW(), updated_at = NOW()`,
      [
        sessionId,
        Math.max(metrics.totalBytes, uploaded.bytes),
        metrics.rangeCount,
        metrics.signDurationMs,
        metrics.uploadDurationMs,
        finalizeDurationMs,
        readyDurationMs,
      ],
    );
    await client.query(
      `INSERT INTO tgf_live_recording_notification_jobs (session_id)
       VALUES ($1) ON CONFLICT (session_id) DO NOTHING`,
      [sessionId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  services.scheduleBackgroundTask(() => processRecordingNotificationJob(sessionId, services));
  return services.jsonResponse(200, { ready: true });
}

async function failBrowserRecording(
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const session = await services.pool.query<{
    session_kind: "course" | "board";
    teacher_id: string | null;
    host_user_id: string | null;
    teacher_is_assigned: boolean;
    ended_at: Date | null;
    recording_status: string;
    recording_provider: string;
  }>(
    `SELECT session_kind, teacher_id, host_user_id,
            EXISTS (
              SELECT 1 FROM tgf_programme_teachers assigned
              WHERE assigned.teacher_id = tgf_live_sessions.teacher_id
                AND assigned.programme_id = tgf_live_sessions.programme_id
            ) AS teacher_is_assigned,
            ended_at, recording_status, recording_provider
     FROM tgf_live_sessions WHERE id = $1 AND recording_deleted_at IS NULL`,
    [sessionId],
  );
  const row = session.rows[0];
  if (!row) return services.jsonResponse(404, { error: "This class recording was not found." });
  const canReport = row.session_kind === "board"
    ? canManageBoardMeeting({
      role: account.role,
      userId: account.id,
      hostUserId: row.host_user_id,
    })
    : account.role === "teacher" && row.teacher_id === account.id &&
      row.teacher_is_assigned;
  if (!canReport) {
    return services.jsonResponse(403, { error: "Only the meeting administrator or assigned tutor can report this recording." });
  }
  if (!row.ended_at || row.recording_status === "ready") {
    return services.jsonResponse(409, { error: "This class recording cannot be marked as failed." });
  }
  if (row.recording_status !== "failed") {
    const failed = await failRecording(
      sessionId,
      "The browser recording upload failed. Retry it from the tutor's live-class page while that page remains open.",
      services,
    );
    if (!failed) return services.jsonResponse(409, { error: "This class recording has already been completed." });
  }
  return services.jsonResponse(200, { failed: true });
}

async function servePeerAttachment(
  request: Request,
  attachmentId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(attachmentId)) return services.jsonResponse(404, { error: "This attachment was not found." });
  const attachment = await services.pool.query<{
    public_id: string;
    file_name: string;
    content_type: string;
    format: string;
    user_one_id: string;
    user_two_id: string;
  }>(
    `SELECT attachment.cloudinary_public_id AS public_id,
            attachment.original_filename AS file_name, attachment.content_type,
            attachment.cloudinary_format AS format,
            conversation.user_one_id, conversation.user_two_id
     FROM tgf_peer_message_attachments attachment
     JOIN tgf_peer_messages message ON message.id = attachment.message_id
     JOIN tgf_peer_conversations conversation ON conversation.id = message.conversation_id
     WHERE attachment.id = $1`,
    [attachmentId],
  );
  const file = attachment.rows[0];
  if (!file) return services.jsonResponse(404, { error: "This attachment was not found." });
  if (account.id !== file.user_one_id && account.id !== file.user_two_id) {
    return services.jsonResponse(403, { error: "You are not a participant in this conversation." });
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
  const apiKey = process.env.CLOUDINARY_API_KEY || "";
  if (!cloudName || !apiKey || !process.env.CLOUDINARY_API_SECRET) {
    return services.jsonResponse(503, {
      error: "File attachments are temporarily unavailable. Please try again in a moment.",
    });
  }
  const timestamp = String(Math.floor(Date.now() / 1000));
  const parameters = {
    public_id: file.public_id,
    format: file.format,
    type: "authenticated",
    timestamp,
    expires_at: String(Math.floor(Date.now() / 1000) + 60),
  };
  const query = new URLSearchParams({
    ...parameters,
    api_key: apiKey,
    signature: services.cloudinaryParameterSignature(parameters),
  });
  const headers = new Headers();
  const range = request.headers.get("range");
  if (range) headers.set("Range", range);
  const upstream = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/download?${query}`,
    { headers, signal: AbortSignal.timeout(30000), redirect: "follow" },
  );
  if (!upstream.ok || !upstream.body) {
    services.safeLogFailure("Course attachment download", new Error(`Storage returned ${upstream.status}`));
    return services.jsonResponse(503, { error: "This attachment is temporarily unavailable." });
  }
  const safeName = file.file_name.replace(/[^\x20-\x7e]|[\r\n"\\]/g, "_").slice(0, 120);
  const responseHeaders = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Disposition": `inline; filename="${safeName}"`,
    "Content-Type": file.content_type,
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

async function serveRecordingAsset(
  request: Request,
  publicId: string,
  format: string,
  services: CollaborationServices,
): Promise<Response> {
  if (format !== "mp4" && format !== "webm") {
    return services.jsonResponse(503, { error: "This recording format is not supported." });
  }
  try {
    return await recordingStorage.getPlaybackResponse(request, publicId, format);
  } catch (error) {
    const details = getBrowserRecordingFailureDetails(error);
    console.error("[browser-recording] Video stream failed", {
      code: details.code,
      status: details.http_code,
    });
    const missingAsset = details.http_code === 404;
    const status = missingAsset ? 404 : details.http_code === 503 ? 503 : 502;
    return services.jsonResponse(status, {
      error: "Video unavailable.",
      code: "VIDEO_UNAVAILABLE",
    });
  }
}

async function serveRecording(
  request: Request,
  sessionId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId)) return services.jsonResponse(404, { error: "This recording was not found." });
  const userId = account.role === "administrator" ? null : account.id;
  const access = await services.pool.query<{
    public_id: string;
    format: string;
    recording_status: string;
    recording_url: string;
    provider: string;
    storage_key: string;
    programme_id: string;
    teacher_id: string;
  }>(
    `SELECT session.cloudinary_public_id AS public_id,
            session.recording_format AS format,
            session.recording_status,
            session.recording_url,
            session.recording_provider AS provider,
            session.recording_storage_key AS storage_key,
            session.programme_id, session.teacher_id
     FROM tgf_live_sessions session
     WHERE session.id = $1
       AND session.recording_deleted_at IS NULL
       AND (
         $3::text = 'administrator' OR
         ($3::text = 'teacher' AND session.session_kind = 'course'
           AND session.teacher_id = $2 AND EXISTS (
           SELECT 1 FROM tgf_programme_teachers assigned
           WHERE assigned.teacher_id = $2 AND assigned.programme_id = session.programme_id
         )) OR
         ($3::text = 'teacher' AND session.session_kind = 'board' AND EXISTS (
           SELECT 1 FROM tgf_live_session_invites invite
           WHERE invite.session_id = session.id AND invite.user_id = $2
         ) AND (
           EXISTS (
             SELECT 1 FROM tgf_board_meeting_audit shared
             WHERE shared.session_id = session.id AND shared.action = 'recording_shared'
           ) OR
           (session.ended_at IS NOT NULL AND session.recording_status = 'ready')
         )) OR
         ($3::text = 'learner' AND session.session_kind = 'course' AND EXISTS (
           SELECT 1 FROM tgf_enrollments enrollment
           WHERE enrollment.user_id = $2 AND enrollment.programme_id = session.programme_id
             AND enrollment.approval_status = 'approved'
         ))
       )`,
    [sessionId, userId, account.role],
  );
  const recording = access.rows[0];
  if (!recording) return services.jsonResponse(404, { error: "Video unavailable." });
  if (["pending", "recording", "uploading"].includes(recording.recording_status)) {
    return services.jsonResponse(202, {
      error: "Video unavailable.",
    }, { "Retry-After": "30" });
  }
  if (recording.recording_status === "failed") {
    return services.jsonResponse(404, {
      error: "Video unavailable.",
      code: "VIDEO_UNAVAILABLE",
    });
  }
  if (recording.recording_status !== "ready" || !recording.recording_url ||
      !recording.public_id || !recording.format) {
    return services.jsonResponse(404, {
      error: "Video unavailable.",
      code: "VIDEO_UNAVAILABLE",
    });
  }
  return serveRecordingAsset(request, recording.public_id, recording.format, services);
}

async function serveRecordingPart(
  request: Request,
  sessionId: string,
  partNumber: number,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(sessionId) || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 100) {
    return services.jsonResponse(404, { error: "This recording part was not found." });
  }
  const userId = account.role === "administrator" ? null : account.id;
  const access = await services.pool.query<{ public_id: string }>(
    `SELECT part.cloudinary_public_id AS public_id
     FROM tgf_live_sessions session
     JOIN tgf_live_recordings recording ON recording.session_id = session.id
     JOIN tgf_live_recording_parts part ON part.recording_id = recording.id
     WHERE session.id = $1 AND part.part_number = $2
       AND session.recording_status = 'ready'
       AND session.recording_deleted_at IS NULL
       AND recording.upload_status = 'ready'
       AND part.upload_status = 'ready'
       AND part.cloudinary_public_id <> ''
       AND (
         $3::text = 'administrator' OR
         ($3::text = 'teacher' AND session.session_kind = 'course'
           AND session.teacher_id = $4 AND EXISTS (
           SELECT 1 FROM tgf_programme_teachers assigned
           WHERE assigned.teacher_id = $4 AND assigned.programme_id = session.programme_id
         )) OR
         ($3::text = 'teacher' AND session.session_kind = 'board' AND EXISTS (
           SELECT 1 FROM tgf_live_session_invites invite
           WHERE invite.session_id = session.id AND invite.user_id = $4
         ) AND (
           EXISTS (
             SELECT 1 FROM tgf_board_meeting_audit shared
             WHERE shared.session_id = session.id AND shared.action = 'recording_shared'
           ) OR
           (session.ended_at IS NOT NULL AND session.recording_status = 'ready')
         )) OR
         ($3::text = 'learner' AND session.session_kind = 'course' AND EXISTS (
           SELECT 1 FROM tgf_enrollments enrollment
           WHERE enrollment.user_id = $4 AND enrollment.programme_id = session.programme_id
             AND enrollment.approval_status = 'approved'
         ))
       )`,
    [sessionId, partNumber, account.role, userId],
  );
  const recordingPart = access.rows[0];
  if (!recordingPart) {
    return services.jsonResponse(404, { error: "Video unavailable." });
  }
  return serveRecordingAsset(request, recordingPart.public_id, "webm", services);
}

async function listNotifications(
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  const userId = account.role === "administrator" ? null : account.id;
  const result = await services.pool.query(
    `SELECT id, notification_type, title, body, data, created_at, read_at,
            COUNT(*) FILTER (WHERE read_at IS NULL) OVER ()::text AS unread_count
     FROM tgf_notifications
     WHERE read_at IS NULL
       AND (user_id = $1 OR (target_role = 'administrator' AND $2::text = 'administrator'))
       AND NOT (
         notification_type = 'live-class-invitation'
         AND EXISTS (
           SELECT 1
           FROM tgf_live_sessions ended_session
           WHERE ended_session.id::text = tgf_notifications.data ->> 'liveSessionId'
             AND ended_session.ended_at IS NOT NULL
         )
       )
       AND NOT (
         notification_type = 'board-meeting-invitation'
         AND EXISTS (
           SELECT 1 FROM tgf_live_sessions ended_board
           WHERE ended_board.id::text = tgf_notifications.data ->> 'liveSessionId'
             AND ended_board.session_kind = 'board'
             AND ended_board.class_status IN ('ended', 'cancelled')
         )
       )
     ORDER BY created_at DESC
     LIMIT 50`,
    [userId, account.role],
  );
  return services.jsonResponse(200, {
    notifications: result.rows.map((row) => ({
      id: row.id,
      type: row.notification_type,
      title: row.title,
      body: row.notification_type === "recording-failed" &&
        row.data?.sessionId
        ? "The recording couldn't be saved. The teacher can retry from the device used to record the class."
        : row.body,
      data: row.data,
      createdAt: row.created_at,
      readAt: row.read_at,
    })),
    unreadCount: Number(result.rows[0]?.unread_count || 0),
  });
}

async function deleteNotification(
  notificationId: string,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(notificationId)) return services.jsonResponse(404, { error: "This notification was not found." });
  const userId = account.role === "administrator" ? null : account.id;
  const result = await services.pool.query(
    `DELETE FROM tgf_notifications
     WHERE id = $1 AND (
       user_id = $2 OR (target_role = 'administrator' AND $3::text = 'administrator')
     )
     RETURNING id`,
    [notificationId, userId, account.role],
  );
  if (!result.rowCount) return services.jsonResponse(404, { error: "This notification was not found." });
  return services.jsonResponse(200, { deleted: true });
}

async function updateDashboardPreferences(
  request: Request,
  account: CollaborationAccount,
  services: CollaborationServices,
): Promise<Response> {
  if (!isUuid(account.id)) {
    return services.jsonResponse(403, { error: "Personal dashboard preferences require an individual account." });
  }
  if (!["teacher", "learner", "administrator"].includes(account.role)) {
    return services.jsonResponse(403, { error: "Dashboard access is required." });
  }
  if (request.method === "GET") {
    const result = await services.pool.query<{ theme: string }>(
      `SELECT theme FROM tgf_user_dashboard_preferences WHERE user_id = $1`,
      [account.id],
    );
    return services.jsonResponse(200, { theme: result.rows[0]?.theme || "light" });
  }
  if (request.method !== "PUT") {
    return services.jsonResponse(405, { error: "Method not allowed." });
  }
  const body = await readJson(request);
  const validation = validateDashboardTheme(body.theme);
  if (validation.error || !validation.theme) {
    return services.jsonResponse(400, {
      error: validation.error || "Choose light or dark mode.",
    });
  }
  await services.pool.query(
    `INSERT INTO tgf_user_dashboard_preferences (user_id, theme, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       theme = EXCLUDED.theme, updated_at = NOW()`,
    [account.id, validation.theme],
  );
  return services.jsonResponse(200, { theme: validation.theme });
}

export async function handleCollaborationRequest(
  request: Request,
  services: CollaborationServices,
): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const segments = pathname.split("/").filter(Boolean);
  const isBoardMeetingAdminRoute = segments[0] === "api" &&
    segments[1] === "admin" &&
    segments[2] === "board-meetings";
  if (segments[0] !== "api" ||
      (segments[1] !== "collaboration" && !isBoardMeetingAdminRoute)) return null;

  if ((request.method === "POST" || request.method === "PUT") &&
      !services.hasSameOrigin(request)) {
    return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
  }

  try {
    const account = await services.getAccountForSession(request);
    if (!isActiveAccount(account)) {
      return services.jsonResponse(401, { error: "Sign in with an active account to continue." });
    }

    if (pathname === "/api/collaboration/admin/recording-cleanup-preview") {
      if (request.method !== "GET") return services.jsonResponse(405, { error: "Method not allowed." });
      return await previewRecordingCleanup(account, services);
    }
    if (pathname === "/api/collaboration/admin/recording-cleanup") {
      if (request.method !== "POST") return services.jsonResponse(405, { error: "Method not allowed." });
      return await deleteAllFailedAndLegacyRecordings(request, account, services);
    }
    if (segments.length === 6 &&
        segments.slice(0, 4).join("/") === "api/collaboration/admin/recordings" &&
        segments[5] === "retry-notifications" && request.method === "POST") {
      if (!isUuid(segments[4])) return services.jsonResponse(404, { error: "This recording was not found." });
      return await retryRecordingNotificationJob(segments[4], account, services);
    }
    if (pathname === "/api/collaboration/events" && request.method === "GET") {
      return openRealtimeStream(request, account, services);
    }
    if (pathname === "/api/collaboration/chat/contacts" && request.method === "GET") {
      const search = new URL(request.url).searchParams.get("search")?.trim() || "";
      return await listChatContacts(account, search, services);
    }
    if (pathname === "/api/collaboration/chat/conversations" && request.method === "GET") {
      return await listPeerConversations(account, services);
    }
    if (pathname === "/api/collaboration/chat/conversations" && request.method === "POST") {
      return await createPeerConversation(request, account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 4).join("/") === "api/collaboration/chat/conversations" &&
        request.method === "GET" && isUuid(segments[4])) {
      return await getPeerConversation(segments[4], account, services);
    }
    if (segments.length === 6 &&
        segments.slice(0, 4).join("/") === "api/collaboration/chat/conversations" &&
        segments[5] === "messages" && request.method === "POST" && isUuid(segments[4])) {
      return await sendPeerMessage(request, segments[4], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 4).join("/") === "api/collaboration/chat/attachments" &&
        request.method === "GET") {
      return await servePeerAttachment(request, segments[4], account, services);
    }
    if (pathname === "/api/collaboration/timetable") {
      if (request.method === "GET") {
        return await listTimetables(
          account,
          services,
          new URL(request.url).searchParams.get("programmeId"),
        );
      }
      if (request.method === "POST") return await submitTimetable(request, account, services);
      return services.jsonResponse(405, { error: "Method not allowed." });
    }
    if (segments.length === 4 &&
        segments.slice(0, 3).join("/") === "api/collaboration/timetable" &&
        (request.method === "DELETE" || request.method === "PUT")) {
      return request.method === "DELETE"
        ? await deleteTimetable(request, segments[3], account, services)
        : await updateTimetable(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/timetable" &&
        segments[4] === "review" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This timetable was not found." });
      return await reviewTimetable(request, segments[3], account, services);
    }
    if (pathname === "/api/collaboration/schedule" && request.method === "GET") {
      return await listScheduleOccurrences(
        account,
        services,
        new URL(request.url).searchParams.get("programmeId"),
      );
    }
    if (pathname === "/api/collaboration/attendance" && request.method === "GET") {
      const programmeId = new URL(request.url).searchParams.get("programmeId");
      const programmeAccessError = await validateTeacherProgrammeAccess(account, programmeId, services);
      if (programmeAccessError) return programmeAccessError;
      return services.jsonResponse(200, {
        weeks: await listWeeklyLiveAttendance(services.pool, account, programmeId),
      }, { "Cache-Control": "no-store" });
    }
    if (pathname === "/api/collaboration/recordings" && request.method === "GET") {
      return await listRecordings(
        account,
        services,
        new URL(request.url).searchParams.get("programmeId"),
      );
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/recordings" &&
        segments[4] === "title" && request.method === "PATCH") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This recording was not found." });
      return await renameRecording(request, segments[3], account, services);
    }
    if (segments.length === 4 &&
        segments.slice(0, 3).join("/") === "api/collaboration/recordings" &&
        request.method === "DELETE") {
      if (!services.hasSameOrigin(request)) {
        return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
      }
      if (!isUuid(segments[3])) {
        return services.jsonResponse(404, { error: "This failed class recording was not found." });
      }
      return await removeRecordingFromList(segments[3], account, services);
    }
    if (pathname === "/api/collaboration/notifications" && request.method === "GET") {
      return await listNotifications(account, services);
    }
    if (pathname === "/api/collaboration/preferences") {
      return await updateDashboardPreferences(request, account, services);
    }
    if (pathname === "/api/collaboration/live-sessions" && request.method === "GET") {
      return await listLiveSessions(
        account,
        services,
        new URL(request.url).searchParams.get("programmeId"),
      );
    }
    if (pathname === "/api/collaboration/live-sessions" && request.method === "POST") {
      return await createInstantSession(request, account, services);
    }
    if (pathname === "/api/collaboration/board-meetings" && request.method === "GET") {
      return await listBoardMeetings(account, services);
    }
    if (pathname === "/api/collaboration/board-meetings" && request.method === "POST") {
      return await createBoardMeeting(request, account, services);
    }
    if (pathname === "/api/admin/board-meetings/bulk-delete" && request.method === "POST") {
      if (!services.hasSameOrigin(request)) {
        return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
      }
      return await bulkPermanentlyDeleteBoardMeetings(request, account, services);
    }
    if (segments.length === 4 &&
        segments.slice(0, 3).join("/") === "api/admin/board-meetings" &&
        request.method === "DELETE") {
      if (!services.hasSameOrigin(request)) {
        return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
      }
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This meeting was not found." });
      return await permanentlyDeleteBoardMeeting(segments[3], account, services);
    }
    if (segments.length === 4 &&
        segments.slice(0, 3).join("/") === "api/collaboration/board-meetings" &&
        request.method === "PUT") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This meeting was not found." });
      return await updateBoardMeeting(request, segments[3], account, services);
    }
    if (segments.length === 4 &&
        segments.slice(0, 3).join("/") === "api/collaboration/board-meetings" &&
        request.method === "DELETE") {
      if (!services.hasSameOrigin(request)) {
        return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
      }
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This meeting was not found." });
      return await moveBoardMeetingToTrash(segments[3], account, services);
    }
    if (pathname === "/api/collaboration/board-meeting-teachers" && request.method === "GET") {
      return await listBoardMeetingTeachers(account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/board-meetings" &&
        segments[4] === "invitations" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This meeting was not found." });
      return await addBoardMeetingInvitees(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/board-meetings" &&
        segments[4] === "share-recording" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This meeting was not found." });
      return await shareBoardMeetingRecording(segments[3], account, services);
    }
    if (pathname === "/api/collaboration/live-groups" && request.method === "GET") {
      const programmeId = new URL(request.url).searchParams.get("programmeId") || "";
      if (!isUuid(programmeId)) return services.jsonResponse(400, { error: "Choose an assigned course." });
      return await listTeacherLiveGroups(programmeId, account, services);
    }
    if (pathname === "/api/collaboration/live-groups" && request.method === "POST") {
      return await saveTeacherLiveGroup(request, account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/live-groups" &&
        segments[4] === "restore" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This group was not found." });
      return await restoreTeacherLiveGroup(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/live-groups" &&
        segments[4] === "permanent" && request.method === "DELETE") {
      if (!services.hasSameOrigin(request)) {
        return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
      }
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This group was not found." });
      return await permanentlyDeleteTeacherLiveGroup(segments[3], account, services);
    }
    if (segments.length === 4 &&
        segments.slice(0, 3).join("/") === "api/collaboration/live-groups" &&
        request.method === "DELETE") {
      if (!services.hasSameOrigin(request)) {
        return services.jsonResponse(403, { error: "This request must come from the TGFVP website." });
      }
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This group was not found." });
      return await deleteTeacherLiveGroup(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/live-sessions" &&
        segments[4] === "join" && request.method === "POST") {
      return await joinInstantSession(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "media" &&
        (request.method === "GET" || request.method === "POST")) {
      return await handlePeerMediaRequest(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/notifications" &&
        segments[4] === "read" && request.method === "POST") {
      return await deleteNotification(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "chat" &&
        (request.method === "GET" || request.method === "POST")) {
      return request.method === "GET"
        ? await getLiveClassChat(segments[3], undefined, account, services)
        : await sendLiveClassChatMessage(request, segments[3], account, services);
    }
    if (segments.length === 6 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "chat" && request.method === "GET") {
      return await getLiveClassChat(segments[3], segments[5], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "join" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This timetable slot was not found." });
      return await joinScheduledSession(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "start" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await startLiveSession(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "attendance" && request.method === "GET") {
      return await listSessionAttendance(segments[3], account, services);
    }
    if (segments.length === 6 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "attendance" &&
        (segments[5] === "join" || segments[5] === "leave") &&
        request.method === "POST") {
      return await updateSessionAttendance(segments[3], segments[5], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "recording-signature" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await createBrowserRecordingSignature(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "recording-range" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await uploadBrowserRecordingRange(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "recording-complete" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
        return await completeBrowserRecording(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "recording-failed" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await failBrowserRecording(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "end" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await endLiveSession(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "cancel" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await cancelLiveSession(segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "microphone" && request.method === "POST") {
      if (!isUuid(segments[3])) return services.jsonResponse(404, { error: "This live class was not found." });
      return await updateParticipantMicrophone(request, segments[3], account, services);
    }
    if (segments.length === 5 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "video" && (request.method === "GET" || request.method === "HEAD")) {
      return await serveRecording(request, segments[3], account, services);
    }
    if (segments.length === 6 &&
        segments.slice(0, 3).join("/") === "api/collaboration/sessions" &&
        segments[4] === "recording-parts" && request.method === "GET") {
      if (!/^\d+$/.test(segments[5])) {
        return services.jsonResponse(404, { error: "This recording part was not found." });
      }
      return await serveRecordingPart(request, segments[3], Number(segments[5]), account, services);
    }
    if (pathname.startsWith("/api/collaboration/")) {
      return services.jsonResponse(405, { error: "Method not allowed or route not found." });
    }
    return null;
  } catch (error) {
    const liveClassRequest = segments[2] === "live-sessions" || segments[2] === "sessions";
    const openingLiveMeeting = segments[2] === "live-sessions" && segments[4] === "join";
    const fallback = openingLiveMeeting
      ? "We couldn't open this meeting. Please try again in a moment."
      : liveClassRequest
        ? "We couldn't complete this live-class request. Please try again in a moment."
        : "We couldn't complete that request. Please try again in a moment.";
    const isRecordingRoute = segments[2] === "recordings" ||
      (segments[2] === "sessions" &&
        ["recording-signature", "recording-range", "recording-complete", "recording-failed", "recording-parts", "video"]
          .includes(segments[4] || ""));
    const databaseErrorCode = error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
    if (request.method === "DELETE" && segments[2] === "recordings") {
      logRecordingDeleteFailure("DELETE recording", error);
      const schemaError = ["42703", "42P01", "42704"].includes(databaseErrorCode);
      return services.jsonResponse(schemaError ? 503 : 500, {
        error: "We couldn't delete this recording right now. Please try again or contact the admin.",
        ...(schemaError ? { category: "recording_schema_out_of_date" } : {}),
      });
    }
    if (isRecordingRoute && ["42703", "42P01", "42704"].includes(databaseErrorCode)) {
      logBrowserRecordingFailure(`${request.method} ${segments[4] || "recordings"} schema check`, error);
      return services.jsonResponse(503, {
        error: "We couldn't save the recording right now. Please try again in a moment.",
        code: "RECORDING_UNAVAILABLE",
      });
    }
    if (segments[2] === "sessions" &&
        ["recording-signature", "recording-range", "recording-complete"].includes(segments[4] || "")) {
      logBrowserRecordingFailure(`${request.method} ${segments[4]}`, error);
      const statusValue = error && typeof error === "object" && "status" in error
        ? Number((error as { status: unknown }).status)
        : NaN;
      const status = statusValue >= 400 && statusValue <= 599 ? statusValue : 503;
      return services.jsonResponse(status, {
        error: segments[4] === "recording-range"
          ? "The recording upload failed. Saved data will be retried."
          : "The recording could not be processed.",
      });
    }
    return errorResponse(
      services,
      `Collaboration API ${request.method} ${segments.slice(0, 4).join("/")}`,
      error,
      fallback,
    );
  }
}
