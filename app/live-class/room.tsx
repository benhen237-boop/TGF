"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  claimRecordingQueueUpload,
  clearRecordingQueueSession,
  ensureRecordingQueueSession,
  getQueuedRecordingChunks,
  getRecordingQueueSession,
  getRecordingQueueSessions,
  markRecordingQueueFinalizing,
  queueRecordingChunk,
  restoreOrphanedRecordingSessions,
  updateRecordingQueueSession,
} from "./recording-queue";
import LiveMediaRoom, { ParticipantAvatar } from "./media-room";
import styles from "./room.module.css";

type ClassStatus = "scheduled" | "live" | "ended" | "cancelled";
type ConnectionStatus =
  | "connecting"
  | "connected"
  | "ready"
  | "reconnecting"
  | "failed"
  | "waiting";
type DashboardRole = "teacher" | "learner" | "administrator";
type DashboardIconName = "home" | "play" | "calendar" | "book" | "wallet" | "check" | "profile" | "message" | "document";

interface DashboardLink {
  label: string;
  href: string;
  icon: DashboardIconName;
  active?: boolean;
}

const teacherLinks: DashboardLink[] = [
  { label: "Overview", href: "/teacher#teacher-overview", icon: "home" },
  { label: "Live classes", href: "/teacher#teacher-classes", icon: "play", active: true },
  { label: "Timetable", href: "/teacher#teacher-weekly-timetable", icon: "calendar" },
  { label: "My Live Classes", href: "/teacher#teacher-recordings", icon: "play" },
  { label: "Teaching materials", href: "/teacher#teacher-modules", icon: "book" },
  { label: "Course content", href: "/teacher#teacher-course-content", icon: "document" },
  { label: "Capstone reviews", href: "/teacher#teacher-capstones", icon: "check" },
  { label: "Daily answer reviews", href: "/teacher#teacher-daily-answers", icon: "document" },
  { label: "Tutor profile", href: "/teacher#teacher-profile", icon: "profile" },
  { label: "Messages", href: "/teacher#teacher-peer-messages", icon: "message" },
];

const learnerLinks: DashboardLink[] = [
  { label: "Overview", href: "/student#student-overview", icon: "home" },
  { label: "My pathways", href: "/student#student-pathways", icon: "document" },
  { label: "My course", href: "/student#student-my-course", icon: "book" },
  { label: "Fees", href: "/student#student-fees", icon: "wallet" },
  { label: "Live classes", href: "/student#student-upcoming-classes", icon: "play", active: true },
  { label: "My timetable", href: "/student#student-timetable", icon: "calendar" },
  { label: "Attendance", href: "/student#student-attendance", icon: "check" },
  { label: "Recorded classes", href: "/student#student-recordings", icon: "play" },
  { label: "Messages", href: "/student#student-messages", icon: "message" },
];

const adminLinks: DashboardLink[] = [
  { label: "Overview", href: "/admin?view=overview", icon: "home" },
  { label: "Pending Accounts", href: "/admin?view=pending-accounts", icon: "check" },
  { label: "Enrollment approvals", href: "/admin?view=enrollments", icon: "check" },
  { label: "Payments & receipts", href: "/admin?view=payments", icon: "wallet" },
  { label: "Learning materials review", href: "/admin?view=materials", icon: "book" },
  { label: "Weekly timetable approvals", href: "/admin?view=weekly-timetables", icon: "calendar" },
  { label: "General Classes", href: "/admin?view=general-classes", icon: "play" },
  { label: "Board meetings", href: "/admin?view=board-meetings", icon: "calendar" },
  { label: "Teacher profiles", href: "/admin?view=teacher-profiles", icon: "profile" },
  { label: "Messages", href: "/admin?view=messages", icon: "message" },
  { label: "Weekly attendance", href: "/admin?view=attendance", icon: "check" },
  { label: "Trash", href: "/admin?view=trash", icon: "document" },
  { label: "Locations", href: "/admin?view=locations", icon: "calendar" },
  { label: "Board profiles", href: "/admin?view=board", icon: "profile" },
  { label: "Courses and modules", href: "/admin?view=learning", icon: "book" },
  { label: "Students", href: "/admin?view=students", icon: "profile" },
  { label: "All members", href: "/admin?view=accounts", icon: "profile" },
  { label: "Flyer and intake", href: "/admin?view=website", icon: "document" },
  { label: "Corporate content", href: "/admin?view=corporate-content", icon: "document" },
  { label: "Website submissions", href: "/admin?view=public-submissions", icon: "document" },
  { label: "Team portal", href: "/portal", icon: "profile" },
  { label: "Teacher studio", href: "/teacher", icon: "profile" },
  { label: "Public website", href: "/", icon: "home" },
];

function DashboardIcon({ name }: { name: DashboardIconName }) {
  return (
    <svg className="student-nav-icon" viewBox="0 0 24 24" aria-hidden="true">
      {name === "home" && <path d="m3 10 9-7 9 7v10H5V9.5M9 20v-6h6v6" />}
      {name === "play" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></>}
      {name === "calendar" && <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4m8-4v4M3 9h18m-13 4h3m-3 4h6" /></>}
      {name === "book" && <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M4 5.5v16.5m5-15h7m-7 4h7m-7 4h5" /></>}
      {name === "wallet" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18m-13 5h4" /></>}
      {name === "check" && <><path d="m4 12 5 5L20 6" /><circle cx="12" cy="12" r="9" /></>}
      {name === "profile" && <><circle cx="12" cy="8" r="3" /><path d="M5 20a7 7 0 0 1 14 0" /></>}
      {name === "message" && <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.5-.8L4 20l1.5-4A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h8m-8 3h5" /></>}
      {name === "document" && <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h5" /></>}
    </svg>
  );
}

function DashboardSidebar({ role }: { role: DashboardRole }) {
  const isTeacher = role === "teacher";
  const isLearner = role === "learner";
  const links = isTeacher ? teacherLinks : isLearner ? learnerLinks : adminLinks;
  const label = isTeacher
    ? "Teacher studio navigation"
    : isLearner
      ? "Student learning space navigation"
      : "Admin dashboard navigation";
  const title = isTeacher ? "Teacher studio" : isLearner ? "Learning space" : "Admin dashboard";

  return (
    <aside
      className="student-sidebar livekit-dashboard-sidebar"
      aria-label={label}
    >
      <p className="micro-label">{title}</p>
      <nav>
        {links.map((link) => (
          <a
            key={link.href}
            className={link.active ? "is-active" : undefined}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-current={link.active ? "location" : undefined}
          >
            <DashboardIcon name={link.icon} />
            <span>{link.label}</span>
          </a>
        ))}
      </nav>
    </aside>
  );
}

interface JoinResponse {
  role: "teacher" | "learner" | "administrator";
  viewerId?: string;
  isHost?: boolean;
  sessionKind?: "course" | "board";
  microphoneAllowed?: boolean;
  sessionId: string;
  roomName: string;
  programmeTitle: string;
  teacherName: string;
  teacherId: string;
  started: boolean;
  waitingForTeacher: boolean;
  classStatus: ClassStatus;
  recordingStatus: string;
  maxEndAt?: string | null;
  scheduledAt?: string | null;
  joinOpensAt?: string | null;
  durationMinutes?: number;
  serverNow?: string;
}

function isSessionHost(info: JoinResponse | null): boolean {
  return Boolean(info && (info.isHost === true ||
    (info.sessionKind !== "board" && info.role === "teacher")));
}

function canUseRoomChat(info: JoinResponse): boolean {
  return info.classStatus === "live" ||
    (info.sessionKind === "board" && info.classStatus === "scheduled");
}

interface Attendee {
  id: string;
  name: string;
  role: string;
  firstJoinedAt: string;
  attendanceSeconds: number;
  isPresent: boolean;
}

interface ChatMessage {
  id: string;
  senderId: string;
  name: string;
  profilePhotoUrl: string;
  gender: string;
  role: "teacher" | "learner" | "administrator";
  body: string;
  createdAt: string;
}

const MAX_CHAT_MESSAGE_LENGTH = 1000;
const CHAT_COUNTER_THRESHOLD = 900;
const RECORDING_UPLOAD_CHUNK_SIZE = 5_000_000;
const QUICK_CHAT_EMOJIS = [
  "😂", "🤣", "😆", "😄", "😅", "😁", "😹",
  "👍", "👏", "🙌", "❤️", "🔥", "🎉", "🙏", "😍", "😊", "🤔", "😮", "😢",
];
const CHAT_EMOJI_CATEGORIES = [
  { name: "Smileys", emojis: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😉", "😍", "🤔", "😮", "😢"] },
  { name: "Gestures", emojis: ["👍", "👎", "👏", "🙌", "🙏", "🤝", "✌️", "🤞", "👌", "💪", "👋", "🫶"] },
  { name: "Hearts", emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💖", "💗", "💕", "💞"] },
  { name: "Objects", emojis: ["🔥", "🎉", "🎊", "🎈", "🎁", "💡", "⭐", "🌟", "☕", "🎤", "📚", "✅"] },
] as const;
const EMOJI_ONLY_PATTERN =
  /^(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3)+$/u;

function isEmojiOnlyMessage(body: string): boolean {
  return EMOJI_ONLY_PATTERN.test(body.replace(/\s/gu, ""));
}

function resizeChatTextarea(textarea: HTMLTextAreaElement | null) {
  if (!textarea) return;
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 104)}px`;
  textarea.style.overflowY = textarea.scrollHeight > 104 ? "auto" : "hidden";
}

function formatChatTime(createdAt: string): string {
  return new Date(createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

interface RecordingUploadTicket {
  alreadyUploadedStatus: number;
  chunkSizeBytes: number;
  fields: Record<string, string>;
  fileFieldName: string;
  headers: Record<string, string>;
  method: string;
  sessionId: string;
  response: { doneField: string; assetIdField: string };
  url: string;
}

interface RecordingUploadChunk {
  chunkNumber: number;
  blob: Blob;
}

interface RecordingUploadSignature {
  alreadyFinalized?: boolean;
  upload?: RecordingUploadTicket;
}

const RECORDING_UPLOAD_UNAVAILABLE_NOTICE =
  "We couldn't upload your recording right now. It's safe on this device and will retry automatically.";

const LIVE_DEBUG = process.env.NEXT_PUBLIC_LIVE_CLASS_DEBUG === "true";

function logLiveClass(event: string, details: Record<string, unknown> = {}) {
  if (LIVE_DEBUG) console.info("[live-class]", event, details);
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  });
  let result: (T & { error?: string }) | null = null;
  try {
    result = await response.json() as T & { error?: string };
  } catch {
    if (response.ok) throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) {
    throw new Error(result?.error || `The request failed (${response.status}).`);
  }
  if (!result) throw new Error("The server returned an empty response.");
  return result;
}

function blobRangeFromChunks(
  chunks: RecordingUploadChunk[],
  start: number,
  end: number,
  mimeType: string,
): Blob {
  const parts: Blob[] = [];
  let offset = 0;
  for (const chunk of chunks) {
    const chunkEnd = offset + chunk.blob.size;
    const sliceStart = Math.max(start, offset);
    const sliceEnd = Math.min(end, chunkEnd);
    if (sliceStart < sliceEnd) {
      parts.push(chunk.blob.slice(sliceStart - offset, sliceEnd - offset));
    }
    offset = chunkEnd;
    if (offset >= end) break;
  }
  if (offset < end || parts.reduce((size, part) => size + part.size, 0) !== end - start) {
    throw new Error("Saved recording chunks do not cover the requested upload range.");
  }
  return new Blob(parts, { type: mimeType });
}

function uploadRecordingRange(
  upload: RecordingUploadTicket,
  uploadId: string,
  start: number,
  filePart: Blob,
  total: number,
  filename: string,
  onProgress: (sentBytes: number) => void,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const form = new FormData();
  form.append(upload.fileFieldName, filePart, filename);
  for (const [name, value] of Object.entries(upload.fields)) form.append(name, value);
  const end = start + filePart.size - 1;
  const templateValues: Record<string, string> = {
    start: String(start),
    end: String(end),
    total: String(total),
    uploadId,
  };
  const headers = Object.fromEntries(
    Object.entries(upload.headers).map(([name, value]) => [
      name,
      value.replace(/\{(start|end|total|uploadId)\}/g, (_match, key: string) => templateValues[key]),
    ]),
  );

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(upload.method, upload.url);
    xhr.timeout = 15 * 60 * 1000;
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress(Math.min(filePart.size, Math.round((event.loaded / event.total) * filePart.size)));
    };
    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(xhr.responseText);
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
          body = parsed as Record<string, unknown>;
        }
      } catch {
        if (xhr.status >= 200 && xhr.status < 300) {
          reject(new Error("We couldn't upload your recording. Please try again."));
          return;
        }
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const providerError = body.error &&
            typeof body.error === "object" &&
            "message" in body.error &&
            typeof body.error.message === "string"
          ? body.error.message
          : null;
        const error = new Error(
          providerError || `The recording upload failed (${xhr.status}).`,
        );
        error.name = "RecordingStorageProviderError";
        reject(error);
        return;
      }
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(new Error("The recording upload connection was interrupted."));
    xhr.ontimeout = () => reject(new Error("The connection is taking too long. Your recording is safe here and will retry."));
    xhr.onabort = () => reject(new Error("The recording upload was interrupted."));
    onProgress(0);
    xhr.send(form);
  });
}

async function requestBackgroundRecordingSync() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const syncRegistration = registration as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    await syncRegistration.sync?.register("tgf-live-recording-upload");
  } catch (error) {
    logLiveClass("background recording sync unavailable", { error: String(error) });
  }
}

async function requestPersistentRecordingStorage() {
  try {
    const persisted = await navigator.storage?.persist?.();
    logLiveClass("persistent recording storage", { granted: Boolean(persisted) });
  } catch (error) {
    logLiveClass("persistent recording storage unavailable", { error: String(error) });
  }
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatUploadSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond <= 0) return "";
  const megabytesPerSecond = bytesPerSecond / 1_000_000;
  return `${megabytesPerSecond.toFixed(1)} MB/s`;
}

function formatUploadEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "";
  if (seconds < 60) return `about ${Math.max(1, Math.ceil(seconds))} seconds left`;
  return `about ${Math.ceil(seconds / 60)} minutes left`;
}

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const messages = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) messages.set(message.id, message);
  return [...messages.values()].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export default function LiveClassRoom() {
  const search = useSearchParams();
  const liveSessionId = search.get("sessionId") || "";
  const slotId = search.get("slotId") || "";
  const classDate = search.get("date") || "";
  const joinUrl = useMemo(() => liveSessionId
    ? `/api/collaboration/live-sessions/${encodeURIComponent(liveSessionId)}/join`
    : `/api/collaboration/sessions/${encodeURIComponent(slotId)}/join`,
  [liveSessionId, slotId]);

  const [info, setInfo] = useState<JoinResponse | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [notice, setNotice] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageBody, setMessageBody] = useState("");
  const [chatError, setChatError] = useState("");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [isSendingChatMessage, setIsSendingChatMessage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recordingState, setRecordingState] = useState<"idle" | "recording" | "saved" | "uploading" | "processing" | "ready" | "failed">("idle");
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [recordingUploadActive, setRecordingUploadActive] = useState(false);
  const [recordingUploadSpeed, setRecordingUploadSpeed] = useState(0);
  const [recordingUploadEta, setRecordingUploadEta] = useState<number | null>(null);
  const [recordingUploadedBytes, setRecordingUploadedBytes] = useState(0);
  const [recordingTotalBytes, setRecordingTotalBytes] = useState(0);
  const [recordingUploadNeedsRetry, setRecordingUploadNeedsRetry] = useState(false);
  const [recordingUploadDetailsExpanded, setRecordingUploadDetailsExpanded] = useState(false);
  const [recordedChunkCount, setRecordedChunkCount] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [recordingStream, setRecordingStream] = useState<MediaStream | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const recordingUploadStatusVisible = recordingUploadActive ||
    recordingState === "uploading" || recordingUploadNeedsRetry;
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const emojiControlRef = useRef<HTMLDivElement | null>(null);
  const emojiToggleRef = useRef<HTMLButtonElement | null>(null);
  const chatSenderIdRef = useRef<string | null>(null);
  const chatAtBottomRef = useRef(true);
  const previousChatMessageCountRef = useRef(0);
  const sendingChatMessageRef = useRef(false);
  const uploadInProgressRef = useRef(false);
  const pendingRecordingUploadsRef = useRef(new Map<string, boolean>());
  const uncertainUploadSessionsRef = useRef(new Set<string>());
  const uploadTicketsRef = useRef(new Map<string, { ticket: RecordingUploadTicket; expiresAt: number }>());
  const uploadSpeedSampleRef = useRef({ lastAt: 0, lastBytes: 0, smoothedBytesPerSecond: 0 });
  const uploadRecordingRef = useRef<((sessionId: string, force?: boolean) => Promise<void>) | null>(null);
  const recordingAudioResumeRef = useRef<(() => Promise<void>) | null>(null);
  const stopRecordingPromiseRef = useRef<Promise<void> | null>(null);
  const chunkWritesRef = useRef<Promise<void>>(Promise.resolve());
  const nextChunkNumberRef = useRef(1);
  const recordingStartedAtRef = useRef(0);
  const autoStartBoardSessionRef = useRef<string | null>(null);

  const setRecordingAudioResume = useCallback((resume: (() => Promise<void>) | null) => {
    recordingAudioResumeRef.current = resume;
  }, []);

  const refreshJoin = useCallback(async (force = false) => {
    const result = await requestJson<JoinResponse>(joinUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(liveSessionId ? {} : { classDate }),
    });
    setInfo((current) => {
      if (!force && current &&
          current.sessionId === result.sessionId &&
          current.classStatus === result.classStatus &&
          current.recordingStatus === result.recordingStatus &&
          current.roomName === result.roomName) return current;
      return result;
    });
    if (result.classStatus === "scheduled") {
      setStatus(result.role === "learner" ? "waiting" : "ready");
    } else if (result.classStatus === "live") {
      setStatus("connected");
    } else if (result.classStatus === "ended" || result.classStatus === "cancelled") {
      setStatus("failed");
    }
    return result;
  }, [classDate, joinUrl, liveSessionId]);

  useEffect(() => {
    const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(classDate);
    const legacyDate = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2}$/.test(classDate);
    if (!liveSessionId && (!slotId || (!isoDate && !legacyDate))) {
      setNotice("Open this page from a live class in your dashboard. The class link is missing its session details.");
      setStatus("failed");
      return;
    }
    let active = true;
    setStatus("connecting");
    void refreshJoin(true).catch((error: unknown) => {
      if (!active) return;
      setNotice(error instanceof Error ? error.message : "The class could not be joined.");
      setStatus("failed");
    });
    return () => {
      active = false;
    };
  }, [classDate, liveSessionId, refreshJoin, slotId]);

  const refreshAttendance = useCallback(async (sessionId: string) => {
    if (info?.role !== "teacher") return;
    const result = await requestJson<{ attendees: Attendee[] }>(
      `/api/collaboration/sessions/${encodeURIComponent(sessionId)}/attendance`,
    );
    setAttendees(result.attendees);
  }, [info?.isHost, info?.role, info?.sessionId]);

  const refreshChat = useCallback(async (sessionId: string) => {
    const result = await requestJson<{ messages: ChatMessage[] }>(
      `/api/collaboration/sessions/${encodeURIComponent(sessionId)}/chat`,
    );
    setMessages((current) => mergeMessages(current, result.messages));
  }, []);

  useEffect(() => {
    chatSenderIdRef.current = null;
    chatAtBottomRef.current = true;
    previousChatMessageCountRef.current = 0;
    setHasNewMessages(false);
  }, [info?.sessionId]);

  useEffect(() => {
    if (!info?.sessionId || info.role !== "learner") return;
    try {
      chatSenderIdRef.current = window.sessionStorage.getItem(`tgf-live-chat-sender:${info.sessionId}`);
    } catch (error) {
      console.warn("The chat sender identity could not be restored for this browser tab.", error);
    }
  }, [info?.role, info?.sessionId]);

  useEffect(() => {
    const previousCount = previousChatMessageCountRef.current;
    const list = chatMessagesRef.current;
    if (messages.length > previousCount) {
      if (previousCount > 0 && !chatAtBottomRef.current) {
        setHasNewMessages(true);
      } else if (list) {
        list.scrollTo({
          top: list.scrollHeight,
          behavior: previousCount === 0 ? "auto" : "smooth",
        });
        setHasNewMessages(false);
      }
    }
    previousChatMessageCountRef.current = messages.length;
  }, [messages]);

  useEffect(() => {
    resizeChatTextarea(chatInputRef.current);
  }, [messageBody]);

  useEffect(() => {
    if (!emojiPickerOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !emojiControlRef.current?.contains(event.target)) {
        setEmojiPickerOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setEmojiPickerOpen(false);
      emojiToggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [emojiPickerOpen]);

  useEffect(() => {
    if (!info?.sessionId) return;
    let active = true;
    let source: EventSource | null = null;
    let fallbackPoll: number | undefined;
    const loadCurrentState = async () => {
      try {
        await Promise.all([
          (info.role === "teacher" || info.isHost) ? refreshAttendance(info.sessionId) : Promise.resolve(),
          canUseRoomChat(info) ? refreshChat(info.sessionId) : Promise.resolve(),
        ]);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Class details could not be refreshed.");
      }
      if (!active) return;
      source = new EventSource("/api/collaboration/events");
      source.onopen = () => {
        void Promise.all([
          refreshJoin(true),
          (info.role === "teacher" || info.isHost) ? refreshAttendance(info.sessionId) : Promise.resolve(),
          canUseRoomChat(info) ? refreshChat(info.sessionId) : Promise.resolve(),
        ]).catch((error: unknown) => {
          if (active) setNotice(error instanceof Error ? error.message : "Class details could not be refreshed.");
        });
      };
      source.onmessage = (event) => {
        try {
          const update = JSON.parse(event.data) as { type?: string; relatedId?: string };
          if (update.relatedId !== info.sessionId) return;
          if ([
            "live-session-started",
            "live-session-ended",
            "live-session-cancelled",
            "recording-started",
            "recording-stopped",
          ].includes(update.type || "")) {
            void refreshJoin().catch((error: unknown) => {
              if (active) setNotice(error instanceof Error ? error.message : "Class status could not be refreshed.");
            });
          }
          if (update.type === "live-session-chat-message") {
            void refreshChat(info.sessionId).catch((error: unknown) => {
              if (active) setChatError(error instanceof Error ? error.message : "Chat could not be refreshed.");
            });
          }
          if (update.type === "live-session-attendance") void refreshAttendance(info.sessionId);
        } catch (error) {
          logLiveClass("invalid event", { error: String(error) });
        }
      };
      source.onerror = () => logLiveClass("event stream reconnecting", { sessionId: info.sessionId });
      fallbackPoll = window.setInterval(() => {
        void refreshJoin().catch((error: unknown) => {
          if (active) logLiveClass("status poll failed", { error: String(error) });
        });
        if (info.role === "teacher") void refreshAttendance(info.sessionId);
        if (canUseRoomChat(info)) {
          void refreshChat(info.sessionId).catch((error: unknown) => {
            if (active) setChatError(error instanceof Error ? error.message : "Chat could not be refreshed.");
          });
        }
      }, 10000);
    };
    void loadCurrentState();
    return () => {
      active = false;
      source?.close();
      if (fallbackPoll !== undefined) window.clearInterval(fallbackPoll);
    };
  }, [info?.classStatus, info?.role, info?.sessionId, refreshAttendance, refreshChat, refreshJoin]);

  useEffect(() => {
    if (!info ||
        (info.classStatus !== "live" &&
          !(info.sessionKind === "board" && info.classStatus === "scheduled")) ||
        (info.sessionKind === "board"
          ? !(info.role === "teacher" || (info.role === "administrator" && info.isHost))
          : info.role !== "learner")) return;
    const attendanceUrl = `/api/collaboration/sessions/${encodeURIComponent(info.sessionId)}/attendance`;
    void requestJson(`${attendanceUrl}/join`, { method: "POST" }).catch((error: unknown) => {
      setNotice(error instanceof Error ? error.message : "Your attendance could not be saved.");
    });
    return () => {
      void requestJson(`${attendanceUrl}/leave`, { method: "POST" }).catch((error: unknown) =>
        logLiveClass("attendance leave failed", { error: String(error) }));
    };
  }, [info?.classStatus, info?.isHost, info?.role, info?.sessionId, info?.sessionKind]);

  useEffect(() => {
    if (!info || !isSessionHost(info)) return;
    let active = true;
    void Promise.all([
      getRecordingQueueSession(info.sessionId),
      getQueuedRecordingChunks(info.sessionId),
    ]).then(([session, chunks]) => {
      if (!active || !session || chunks.length === 0) return;
      setRecordedChunkCount(chunks.length);
      setRecordingTotalBytes(chunks.reduce((total, chunk) => total + chunk.blob.size, 0));
      setRecordingUploadedBytes(session.uploadedBytes || 0);
      nextChunkNumberRef.current = session.lastChunkNumber + 1;
      recordingStartedAtRef.current = session.startedAt;
      setRecordingDuration(session.lastElapsedSeconds);
      if (session.finalizePending || info.classStatus === "ended" || info.classStatus === "cancelled") {
        if (!session.finalizePending && info.classStatus === "ended") {
          void markRecordingQueueFinalizing(info.sessionId).then(() => {
            void uploadRecordingRef.current?.(info.sessionId, true);
            void requestBackgroundRecordingSync();
          }).catch((error: unknown) => logLiveClass("recovered recording finalization failed", { error: String(error) }));
        }
        if (!uploadInProgressRef.current) {
          setRecordingState((session.uploadLeaseUntil || 0) > Date.now() ? "uploading" : "saved");
        }
        setNotice("Recording saved locally. Upload will resume automatically when a connection is available.");
      }
    }).catch((error: unknown) => {
      if (active) setNotice(error instanceof Error ? error.message : "Saved recording data could not be checked.");
    });
    return () => {
      active = false;
    };
  }, [info?.classStatus, info?.isHost, info?.role, info?.sessionId]);

  useEffect(() => {
    if (recordingState !== "recording") return;
    const timer = window.setInterval(() => {
      setRecordingDuration(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
    }, 1000);
    const warnBeforeClose = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeClose);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("beforeunload", warnBeforeClose);
    };
  }, [recordingState]);

  const startBrowserRecording = async (sessionId: string, stream: MediaStream) => {
    if (typeof MediaRecorder === "undefined") throw new Error("This browser does not support class recording.");
    if (recorderRef.current?.state === "recording") return;
    const queueSession = await ensureRecordingQueueSession(sessionId);
    if (queueSession.finalizePending && info?.classStatus === "live") {
      await updateRecordingQueueSession(sessionId, { finalizePending: false });
    }
    const supportedTypes = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
    ];
    const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 1_350_000,
      audioBitsPerSecond: 96_000,
    });
    chunkWritesRef.current = Promise.resolve();
    nextChunkNumberRef.current = queueSession.lastChunkNumber + 1;
    recordingStartedAtRef.current = queueSession.startedAt;
    setRecordingDuration(queueSession.lastElapsedSeconds);
    setRecordedChunkCount(queueSession.lastChunkNumber);
    setNotice("");

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data.size === 0) return;
      const chunkNumber = nextChunkNumberRef.current++;
      const elapsedSeconds = Math.floor((Date.now() - queueSession.startedAt) / 1000);
      chunkWritesRef.current = chunkWritesRef.current.then(async () => {
        await queueRecordingChunk(sessionId, chunkNumber, elapsedSeconds, event.data);
        const updatedSession = await updateRecordingQueueSession(sessionId, { mimeType: recorder.mimeType });
        setRecordedChunkCount(chunkNumber);
        setRecordingTotalBytes(updatedSession.totalBytes || 0);
        logLiveClass("recording chunk persisted", { sessionId, chunkNumber, bytes: event.data.size });
        if (navigator.onLine) void uploadRecordingRef.current?.(sessionId);
      }).catch((error: unknown) => {
        setRecordingState("failed");
        setNotice(error instanceof Error ? error.message : "A recording chunk could not be saved locally.");
        logLiveClass("recording chunk persistence failed", { sessionId, chunkNumber, error: String(error) });
      });
    };
    recorder.onerror = (event: Event) => {
      setRecordingState("failed");
      setNotice("The browser recording stopped unexpectedly. Saved chunks will be recovered automatically.");
      logLiveClass("MediaRecorder error", { sessionId, error: String(event) });
    };
    recorderRef.current = recorder;
    recorder.start(5000);
    setRecordingState("recording");
    logLiveClass("automatic class recording started", {
      sessionId,
      mimeType: recorder.mimeType,
      videoBitsPerSecond: recorder.videoBitsPerSecond,
      audioBitsPerSecond: recorder.audioBitsPerSecond,
    });
  };

  const stopBrowserRecording = async (sessionId?: string) => {
    if (stopRecordingPromiseRef.current) return stopRecordingPromiseRef.current;
    const recorder = recorderRef.current;
    const stopTask = (async () => {
      if (recorder?.state === "recording") {
        await new Promise<void>((resolve) => {
          recorder.addEventListener("stop", () => resolve(), { once: true });
          recorder.stop();
        });
      }
      await chunkWritesRef.current;
      if (sessionId && nextChunkNumberRef.current > 1) {
        await markRecordingQueueFinalizing(sessionId);
        setRecordingState("saved");
        setNotice("Recording saved locally. Upload starts automatically and resumes when the connection returns.");
      } else {
        setRecordingState("idle");
      }
      recorderRef.current = null;
    })();
    stopRecordingPromiseRef.current = stopTask;
    try {
      await stopTask;
    } finally {
      stopRecordingPromiseRef.current = null;
    }
  };

  const uploadRecording = async (sessionId: string, force = false) => {
    if (uploadInProgressRef.current) {
      pendingRecordingUploadsRef.current.set(
        sessionId,
        pendingRecordingUploadsRef.current.get(sessionId) === true || force,
      );
      return;
    }
    uploadInProgressRef.current = true;
    let claimed = false;
    try {
      if (!navigator.onLine) {
        if (sessionId === info?.sessionId && recorderRef.current?.state !== "recording") setRecordingState("saved");
        if (sessionId === info?.sessionId) setNotice("Waiting for connection - will resume automatically.");
        return;
      }
      claimed = await claimRecordingQueueUpload(sessionId);
      if (!claimed) return;
      let session = await getRecordingQueueSession(sessionId);
      if (!session) return;
      if (!force && (session.nextRetryAt || 0) > Date.now()) return;
      if ((session.uploadId && session.uploadProtocolVersion !== 1) ||
          (session.uploadPendingStart !== null && session.uploadPendingStart !== undefined &&
          !uncertainUploadSessionsRef.current.has(sessionId))) {
        session = await updateRecordingQueueSession(sessionId, {
          uploadId: crypto.randomUUID(),
          uploadProtocolVersion: 1,
          uploadedBytes: 0,
          uploadConfirmed: false,
          uploadPendingStart: null,
        });
      }
      let chunks = await getQueuedRecordingChunks(sessionId);
      const endAction = session.cancelClassPending ? "cancel" : session.endClassPending ? "end" : null;
      if (endAction) {
        if (chunks.length === 0 && session.classWasLive) {
          await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/start`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ recordingAvailable: false }),
          });
        }
        await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/${endAction}`, { method: "POST" });
        session = await updateRecordingQueueSession(sessionId, { endClassPending: false, cancelClassPending: false });
        if (sessionId === info?.sessionId) {
          setInfo((current) => current ? { ...current, classStatus: endAction === "cancel" ? "cancelled" : "ended" } : current);
          setStatus("failed");
        }
      }
      if (chunks.length === 0 && session.finalizePending) {
        if (session.lastChunkNumber > 0) {
          const finalizeStartedAt = performance.now();
          await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/recording-complete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              metrics: {
                totalBytes: session.totalBytes || 0,
                rangeCount: session.uploadRangeCount || 0,
                signDurationMs: session.signatureDurationMs || 0,
                uploadDurationMs: session.uploadDurationMs || 0,
              },
            }),
          });
          await clearRecordingQueueSession(sessionId);
          logLiveClass("recording finalization confirmed", {
            sessionId,
            finalizeDurationMs: Math.round(performance.now() - finalizeStartedAt),
          });
          if (sessionId === info?.sessionId) {
            setRecordingState("ready");
            setRecordingProgress(100);
            setRecordingUploadEta(null);
            setNotice("Recording uploaded and confirmed.");
          }
          return;
        }
        await clearRecordingQueueSession(sessionId);
        if (sessionId === info?.sessionId) setRecordingState("idle");
        return;
      }
      if (!chunks.length) return;
      const mimeType = session.mimeType || chunks.find((chunk) => chunk.blob.type)?.blob.type || "video/webm";
      const totalBytes = chunks.reduce((total, chunk) => total + chunk.blob.size, 0);
      if (!totalBytes) throw new Error("The saved class recording is empty.");
      setRecordingTotalBytes(totalBytes);

      const finishRecording = async (
        currentSession: NonNullable<typeof session>,
        currentTotalBytes: number,
      ) => {
        if (sessionId === info?.sessionId) {
          setRecordingState("processing");
          setRecordingProgress(100);
          setRecordingUploadedBytes(currentTotalBytes);
          setRecordingUploadEta(null);
          setNotice("Upload complete. Confirming the recording…");
        }
        const finalizeStartedAt = performance.now();
        await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/recording-complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            metrics: {
              totalBytes: currentTotalBytes,
              rangeCount: currentSession.uploadRangeCount || 0,
              signDurationMs: currentSession.signatureDurationMs || 0,
              uploadDurationMs: currentSession.uploadDurationMs || 0,
            },
          }),
        });
        logLiveClass("recording finalization confirmed", {
          sessionId,
          localFinalizeDurationMs: Math.round(performance.now() - finalizeStartedAt),
        });
        await clearRecordingQueueSession(sessionId);
        uncertainUploadSessionsRef.current.delete(sessionId);
        uploadTicketsRef.current.delete(sessionId);
        if (sessionId === info?.sessionId) {
          setRecordingState("ready");
          setRecordedChunkCount(0);
          setRecordingProgress(100);
          setRecordingUploadedBytes(currentTotalBytes);
          setRecordingUploadEta(null);
          setNotice("Recording uploaded and confirmed.");
        }
      };

      while (true) {
        session = await getRecordingQueueSession(sessionId);
        if (!session) return;
        chunks = await getQueuedRecordingChunks(sessionId);
        const currentTotalBytes = chunks.reduce((total, chunk) => total + chunk.blob.size, 0);
        const uploadedBytes = Math.min(session.uploadedBytes || 0, currentTotalBytes);
        setRecordingTotalBytes(currentTotalBytes);
        setRecordingUploadedBytes(uploadedBytes);
        setRecordingProgress(currentTotalBytes > 0
          ? Math.min(99, Math.round((uploadedBytes / currentTotalBytes) * 100))
          : 0);

        const pendingEndAction = session.cancelClassPending ? "cancel" : session.endClassPending ? "end" : null;
        if (pendingEndAction) {
          if (chunks.length === 0 && session.classWasLive) {
            await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/start`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ recordingAvailable: false }),
            });
          }
          await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/${pendingEndAction}`, {
            method: "POST",
          });
          session = await updateRecordingQueueSession(sessionId, {
            endClassPending: false,
            cancelClassPending: false,
          });
          if (sessionId === info?.sessionId) {
            setInfo((current) => current ? {
              ...current,
              classStatus: pendingEndAction === "cancel" ? "cancelled" : "ended",
            } : current);
            setStatus("failed");
          }
        }

        if (!chunks.length) {
          if (session.finalizePending && session.lastChunkNumber > 0) {
            await finishRecording(session, session.totalBytes || 0);
          } else if (session.finalizePending) {
            await clearRecordingQueueSession(sessionId);
            if (sessionId === info?.sessionId) setRecordingState("idle");
          }
          return;
        }

        const finalizing = session.finalizePending;
        let chunkSize = RECORDING_UPLOAD_CHUNK_SIZE;
        const availableBytes = Math.max(0, currentTotalBytes - uploadedBytes);
        if (!finalizing && availableBytes < chunkSize * 2) return;

        const cachedTicket = uploadTicketsRef.current.get(sessionId);
        let upload = cachedTicket && cachedTicket.expiresAt > Date.now() + 60_000
          ? cachedTicket.ticket
          : null;
        if (!upload) {
          const signStartedAt = performance.now();
          const signature = await requestJson<RecordingUploadSignature>(
            `/api/collaboration/sessions/${encodeURIComponent(sessionId)}/recording-signature`,
            { method: "POST" },
          );
          const signDurationMs = Math.round(performance.now() - signStartedAt);
          session = await updateRecordingQueueSession(sessionId, {
            signatureDurationMs: (session.signatureDurationMs || 0) + signDurationMs,
          });
          logLiveClass("recording signature received", { sessionId, signDurationMs });
          if (signature.alreadyFinalized) {
            await finishRecording(session, currentTotalBytes);
            return;
          }
          upload = signature.upload || null;
          if (!upload ||
              !upload.url ||
              !upload.sessionId ||
              !upload.method ||
              !Number.isInteger(upload.alreadyUploadedStatus) ||
              !Number.isInteger(upload.chunkSizeBytes) ||
              upload.chunkSizeBytes < 5_000_000 ||
              !upload.fileFieldName ||
              !upload.fields ||
              !upload.headers ||
              !upload.response?.doneField ||
              !upload.response?.assetIdField) {
            throw new Error("Recording storage returned an invalid upload instruction.");
          }
          chunkSize = upload.chunkSizeBytes;
          const timestamp = Number(upload.fields.timestamp);
          uploadTicketsRef.current.set(sessionId, {
            ticket: upload,
            expiresAt: Number.isFinite(timestamp) ? timestamp * 1000 + 55 * 60 * 1000 : Date.now() + 50 * 60 * 1000,
          });
        } else {
          chunkSize = upload.chunkSizeBytes;
        }

        if (currentTotalBytes <= uploadedBytes) {
          if (finalizing && session.uploadConfirmed && uploadedBytes === currentTotalBytes) {
            await finishRecording(session, currentTotalBytes);
          }
          return;
        }

        if (finalizing && uploadedBytes === currentTotalBytes && !session.uploadConfirmed) {
          session = await updateRecordingQueueSession(sessionId, {
            uploadId: crypto.randomUUID(),
            uploadedBytes: 0,
            uploadConfirmed: false,
            uploadPendingStart: null,
          });
          continue;
        }

        const start = uploadedBytes;
        const end = Math.min(start + chunkSize, currentTotalBytes);
        const filePart = blobRangeFromChunks(chunks, start, end, mimeType);
        const uploadId = session.uploadId || crypto.randomUUID();
        session = await updateRecordingQueueSession(sessionId, {
          uploadId,
          uploadProtocolVersion: 1,
          uploadedBytes,
          uploadPendingStart: start,
          uploadLeaseUntil: Date.now() + 900_000,
        });
        uncertainUploadSessionsRef.current.add(sessionId);
        if (finalizing) {
          setRecordingState("uploading");
        } else {
          setRecordingUploadActive(true);
        }
        uploadSpeedSampleRef.current = {
          lastAt: performance.now(),
          lastBytes: 0,
          smoothedBytesPerSecond: uploadSpeedSampleRef.current.smoothedBytesPerSecond,
        };
        const requestStartedAt = performance.now();
        const response = await uploadRecordingRange(
          upload,
          uploadId,
          start,
          filePart,
          finalizing && end === currentTotalBytes ? currentTotalBytes : -1,
          mimeType.includes("mp4") ? "recording.mp4" : "recording.webm",
          (sentBytes) => {
            const now = performance.now();
            const sample = uploadSpeedSampleRef.current;
            const elapsed = now - sample.lastAt;
            const deltaBytes = sentBytes - sample.lastBytes;
            if (elapsed >= 200 && deltaBytes > 0) {
              const measured = (deltaBytes * 1000) / elapsed;
              sample.smoothedBytesPerSecond = sample.smoothedBytesPerSecond > 0
                ? sample.smoothedBytesPerSecond * 0.7 + measured * 0.3
                : measured;
              sample.lastAt = now;
              sample.lastBytes = sentBytes;
            }
            const absoluteSentBytes = Math.min(currentTotalBytes, start + sentBytes);
            const totalForProgress = Math.max(currentTotalBytes, end);
            const progress = totalForProgress > 0
              ? Math.min(99, Math.round((absoluteSentBytes / totalForProgress) * 100))
              : 0;
            setRecordingProgress(progress);
            setRecordingUploadedBytes(absoluteSentBytes);
            setRecordingUploadSpeed(sample.smoothedBytesPerSecond);
            setRecordingUploadEta(sample.smoothedBytesPerSecond > 0
              ? Math.max(0, (totalForProgress - absoluteSentBytes) / sample.smoothedBytesPerSecond)
              : null);
          },
        );
        setRecordingUploadNeedsRetry(false);
        if (response.status === upload.alreadyUploadedStatus) {
          await finishRecording(session, currentTotalBytes);
          return;
        }
        const result = response.body;
        const uploadDurationMs = Math.max(0, Math.round(performance.now() - requestStartedAt));
        const isCompletedUpload =
          result[upload.response.doneField] === true &&
          result[upload.response.assetIdField] === upload.sessionId;
        session = await updateRecordingQueueSession(sessionId, {
          uploadedBytes: end,
          uploadConfirmed: isCompletedUpload,
          uploadPendingStart: null,
          uploadRangeCount: (session.uploadRangeCount || 0) + 1,
          uploadDurationMs: (session.uploadDurationMs || 0) + uploadDurationMs,
          retryCount: 0,
          nextRetryAt: 0,
          uploadLeaseUntil: Date.now() + 900_000,
        });
        uncertainUploadSessionsRef.current.delete(sessionId);
        setRecordingUploadedBytes(end);
        setRecordingTotalBytes(currentTotalBytes);
        setRecordingProgress(currentTotalBytes > 0
          ? Math.min(99, Math.round((end / currentTotalBytes) * 100))
          : 0);
        logLiveClass("recording upload range confirmed", {
          sessionId,
          start,
          end,
          totalBytes: currentTotalBytes,
          rangeCount: session.uploadRangeCount,
          uploadDurationMs,
        });
        if (finalizing && end === currentTotalBytes) {
          if (!isCompletedUpload) throw new Error("Recording storage did not confirm the completed upload.");
          await finishRecording(session, currentTotalBytes);
          return;
        }
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The recording upload failed.";
      const session = await getRecordingQueueSession(sessionId).catch(() => null);
      if (session) {
        const retryCount = (session.retryCount || 0) + 1;
        const delay = Math.min(1000 * (2 ** Math.min(retryCount - 1, 5)), 30_000);
        await updateRecordingQueueSession(sessionId, {
          retryCount,
          nextRetryAt: Date.now() + delay,
          uploadLeaseUntil: 0,
        }).catch(() => undefined);
        window.setTimeout(() => {
          if (navigator.onLine) void uploadRecordingRef.current?.(sessionId);
        }, delay);
      }
      if (sessionId === info?.sessionId) {
        const recorderIsActive = recorderRef.current?.state === "recording";
        setRecordingUploadNeedsRetry(true);
        if (!recorderIsActive) setRecordingState("saved");
        setNotice(!navigator.onLine
          ? "Connection lost. Your recording is safe on this device and will retry when you're online."
          : RECORDING_UPLOAD_UNAVAILABLE_NOTICE);
      }
      logLiveClass("recording upload queued for retry", { sessionId, error: reason });
      void requestBackgroundRecordingSync();
    } finally {
      if (claimed) {
        await updateRecordingQueueSession(sessionId, { uploadLeaseUntil: 0 }).catch(() => undefined);
      }
      uploadInProgressRef.current = false;
      setRecordingUploadActive(false);
      const pendingUpload = pendingRecordingUploadsRef.current.entries().next().value as [string, boolean] | undefined;
      if (pendingUpload) {
        pendingRecordingUploadsRef.current.delete(pendingUpload[0]);
        window.setTimeout(() => void uploadRecordingRef.current?.(pendingUpload[0], pendingUpload[1]), 0);
      }
    }
  };
  uploadRecordingRef.current = uploadRecording;

  useEffect(() => {
    if (!info || !isSessionHost(info) ||
        info.classStatus !== "live" || !recordingStream) return;
    let active = true;
    void getRecordingQueueSession(info.sessionId).then((session) => {
      if (session?.endClassPending || session?.cancelClassPending) return;
      if (!active) return;
      return startBrowserRecording(info.sessionId, recordingStream);
    }).catch((error: unknown) => {
      if (!active) return;
      setRecordingState("failed");
      setNotice(error instanceof Error ? error.message : "Automatic recording could not start.");
    });
    return () => {
      active = false;
    };
  }, [info?.classStatus, info?.isHost, info?.role, info?.sessionId, recordingStream]);

  useEffect(() => {
    if (!info || !isSessionHost(info)) return;
    let active = true;
    const onServiceWorkerMessage = (event: MessageEvent<{
      type?: string;
      sessionId?: string;
      progress?: number;
      speedBytesPerSecond?: number;
      etaSeconds?: number | null;
    }>) => {
      if (event.data?.sessionId !== info.sessionId) return;
      if (event.data.type === "recording-uploading") {
        setRecordingState("uploading");
        setRecordingUploadNeedsRetry(false);
      }
      if (event.data.type === "recording-progress") {
        setRecordingState("uploading");
        setRecordingUploadNeedsRetry(false);
        if (typeof event.data.progress === "number") {
          setRecordingProgress(Math.max(0, Math.min(100, event.data.progress)));
        }
        if (typeof event.data.speedBytesPerSecond === "number") {
          setRecordingUploadSpeed(event.data.speedBytesPerSecond);
        }
        if (typeof event.data.etaSeconds === "number") {
          setRecordingUploadEta(event.data.etaSeconds);
        }
      }
      if (event.data.type === "recording-processing") {
        setRecordingState("processing");
        setRecordingProgress(100);
      }
      if (event.data.type === "recording-uploaded") {
        setRecordingState("ready");
        setRecordedChunkCount(0);
        setRecordingUploadNeedsRetry(false);
        setNotice("Recording uploaded and confirmed.");
      }
      if (event.data.type === "recording-upload-failed") {
        setRecordingState("saved");
        setRecordingUploadNeedsRetry(true);
        setNotice(`${RECORDING_UPLOAD_UNAVAILABLE_NOTICE} Use Retry upload when you're ready.`);
      }
      if (event.data.type === "class-ended" || event.data.type === "class-cancelled") {
        setInfo((current) => current ? {
          ...current,
          classStatus: event.data.type === "class-cancelled" ? "cancelled" : "ended",
        } : current);
        setStatus("failed");
      }
    };
    const retryPendingRecordings = async (force = false) => {
      if (!navigator.onLine || !active) return;
      try {
        const sessions = (await getRecordingQueueSessions()).sort((left, right) => left.startedAt - right.startedAt);
        for (const session of sessions) {
          if (!active || !session.finalizePending ||
              (!force && (session.nextRetryAt || 0) > Date.now())) continue;
          await uploadRecordingRef.current?.(session.sessionId, force);
        }
      } catch (error) {
        logLiveClass("pending recording scan failed", { error: String(error) });
      }
    };
    const onOnline = () => {
      setIsOnline(true);
      void uploadRecordingRef.current?.(info.sessionId, true);
      void retryPendingRecordings(true);
    };
    const onOffline = () => setIsOnline(false);
    const retryTimer = window.setInterval(() => void retryPendingRecordings(), 30_000);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);
    void navigator.serviceWorker?.register("/live-class-recording-sw.js", { scope: "/" })
      .then(() => requestBackgroundRecordingSync())
      .catch((error: unknown) => logLiveClass("recording service worker unavailable", { error: String(error) }));
    setIsOnline(navigator.onLine);
    void restoreOrphanedRecordingSessions()
      .then((restoredSessions) => {
        if (restoredSessions > 0) {
          logLiveClass("orphaned recording sessions restored", { restoredSessions });
        }
        return retryPendingRecordings(true);
      })
      .catch((error: unknown) => {
        logLiveClass("orphaned recording restore failed", { error: String(error) });
        void retryPendingRecordings(true);
      });
    return () => {
      active = false;
      window.clearInterval(retryTimer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
    };
  }, [info?.role, info?.sessionId]);

  const startClass = async () => {
    if (!info) return;
    setBusy(true);
    setNotice("");
    try {
      void recordingAudioResumeRef.current?.().catch((error: unknown) =>
        logLiveClass("recording audio mixer could not resume", { error: String(error) }));
      await requestPersistentRecordingStorage();
      await ensureRecordingQueueSession(info.sessionId);
      const result = await requestJson<{ recordingAvailable: boolean }>(
        `/api/collaboration/sessions/${encodeURIComponent(info.sessionId)}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordingAvailable: true }),
      });
      if (!result.recordingAvailable) throw new Error("The class started, but browser recording was not enabled. Try again or ask an administrator for help.");
      await updateRecordingQueueSession(info.sessionId, { classWasLive: true });
      await refreshJoin(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The class could not be started.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!info || info.sessionKind !== "board" || !info.isHost ||
        info.classStatus !== "scheduled" ||
        autoStartBoardSessionRef.current === info.sessionId) return;
    autoStartBoardSessionRef.current = info.sessionId;
    void startClass();
  }, [info?.classStatus, info?.isHost, info?.sessionId, info?.sessionKind]);

  const finalizeAndUploadRecording = async (sessionId: string, action: "end" | "cancel") => {
    await ensureRecordingQueueSession(sessionId);
    const classWasLive = info?.classStatus === "live";
    await updateRecordingQueueSession(sessionId, {
      finalizePending: true,
      endClassPending: action === "end",
      cancelClassPending: action === "cancel",
      classWasLive,
    });
    await stopBrowserRecording(sessionId);
    await updateRecordingQueueSession(sessionId, {
      finalizePending: true,
      endClassPending: action === "end",
      cancelClassPending: action === "cancel",
      classWasLive,
    });

    const chunks = await getQueuedRecordingChunks(sessionId);
    if (!navigator.onLine) {
      setRecordingState(chunks.length || nextChunkNumberRef.current > 1 ? "saved" : "idle");
      setNotice(chunks.length
        ? "Recording saved locally. Upload and class finalization will resume automatically online."
        : "Class finalization is queued and will retry automatically online.");
      await requestBackgroundRecordingSync();
      return;
    }

    try {
      await uploadRecording(sessionId, true);
    } catch (error) {
      setRecordingState(chunks.length ? "saved" : "idle");
      setNotice(chunks.length
        ? "Recording saved locally. Upload and class finalization will retry automatically."
        : "Class finalization is queued and will retry automatically.");
      logLiveClass("class finalization queued", { sessionId, action, error: String(error) });
    } finally {
      await requestBackgroundRecordingSync();
    }
  };

  const cancelClass = async () => {
    if (!info || !(await window.tgfDialogs.confirm("Cancel this class for everyone?"))) return;
    setBusy(true);
    setNotice("");
    try {
      await finalizeAndUploadRecording(info.sessionId, "cancel");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The class could not be cancelled.");
    } finally {
      setBusy(false);
    }
  };

  const endClass = async () => {
    if (!info || !(await window.tgfDialogs.confirm("End this class for everyone?"))) return;
    setBusy(true);
    setNotice("");
    try {
      await finalizeAndUploadRecording(info.sessionId, "end");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The class could not be ended.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!info || info.sessionKind !== "board" || !info.isHost ||
        info.classStatus !== "live" || !info.maxEndAt) return;
    const remaining = new Date(info.maxEndAt).getTime() - Date.now();
    const timeout = window.setTimeout(() => {
      setBusy(true);
      setNotice("This Board meeting has reached its three-hour limit. Saving and ending the meeting…");
      void finalizeAndUploadRecording(info.sessionId, "end")
        .catch((error: unknown) => {
          setNotice(error instanceof Error
            ? error.message
            : "The meeting reached its time limit but could not be finalized. Retry ending the meeting.");
        })
        .finally(() => setBusy(false));
    }, Math.max(0, remaining));
    return () => window.clearTimeout(timeout);
  }, [info?.classStatus, info?.isHost, info?.maxEndAt, info?.sessionId, info?.sessionKind]);

  const scrollChatToLatest = (behavior: ScrollBehavior = "smooth") => {
    const list = chatMessagesRef.current;
    if (!list) return;
    list.scrollTo({ top: list.scrollHeight, behavior });
    chatAtBottomRef.current = true;
    setHasNewMessages(false);
  };

  const insertChatEmoji = (emoji: string) => {
    const textarea = chatInputRef.current;
    const start = textarea?.selectionStart ?? messageBody.length;
    const end = textarea?.selectionEnd ?? start;
    const nextLength = messageBody.length - (end - start) + emoji.length;
    if (nextLength > MAX_CHAT_MESSAGE_LENGTH) return;

    const nextBody = `${messageBody.slice(0, start)}${emoji}${messageBody.slice(end)}`;
    setMessageBody(nextBody);
    setEmojiPickerOpen(false);
    requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      const cursor = start + emoji.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = messageBody.trim();
    if (!info || !body || sendingChatMessageRef.current) return;
    sendingChatMessageRef.current = true;
    setIsSendingChatMessage(true);
    setMessageBody("");
    setChatError("");
    try {
      const result = await requestJson<{ message: ChatMessage }>(
        `/api/collaboration/sessions/${encodeURIComponent(info.sessionId)}/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientMessageId: crypto.randomUUID(), body }),
        },
      );
      chatSenderIdRef.current = result.message.senderId;
      if (info.role === "learner") {
        try {
          window.sessionStorage.setItem(`tgf-live-chat-sender:${info.sessionId}`, result.message.senderId);
        } catch (error) {
          console.warn("The chat sender identity could not be saved for this browser tab.", error);
        }
      }
      setMessages((current) => mergeMessages(current, [result.message]));
    } catch (error) {
      setMessageBody(body);
      setChatError(error instanceof Error ? error.message : "Your message could not be sent.");
    } finally {
      sendingChatMessageRef.current = false;
      setIsSendingChatMessage(false);
      requestAnimationFrame(() => chatInputRef.current?.focus());
    }
  };

  if (!info) {
    return (
      <section className={`${styles.room} ${styles.errorRoom} livekit-room`} aria-live="polite">
        <div className={styles.errorCard}>
          <div className={`${styles.connectionStatus} ${styles[`status_${status}`]}`} role="status">
            <span />{status === "connecting" ? "Connecting" : "Unable to connect"}
          </div>
          <span className={styles.errorIcon} aria-hidden="true">!</span>
          <p className={styles.kicker}>International Forces · Live class</p>
          <h1>{status === "connecting" ? "Opening your classroom" : "We couldn’t open this class"}</h1>
          <p className={styles.errorMessage} role="alert">
            {notice || (status === "connecting"
              ? "We’re checking your access and loading the class details."
              : "Check that you’re signed in with an account that has access to this class, then try again.")}
          </p>
          {status === "failed" && (
            <button className={`button ${styles.retryButton}`} type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          )}
        </div>
      </section>
    );
  }

  const isTeacher = info.role === "teacher";
  const isHost = isSessionHost(info);
  const statusLabel = {
    connecting: "Connecting",
    connected: "Class live",
    ready: "Ready to start",
    reconnecting: "Reconnecting",
    failed: "Failed",
    waiting: "Waiting for teacher",
  }[status];
  const displayedStatus = info.classStatus === "ended"
    ? "Class ended"
    : info.classStatus === "cancelled"
      ? "Cancelled"
      : statusLabel;
  const activeStudents = attendees.filter((attendee) => attendee.isPresent).length;
  const classroomOpen = info.classStatus === "scheduled" || info.classStatus === "live";
  const roomChatAvailable = canUseRoomChat(info);
  const currentChatSenderId = isHost
    ? info.teacherId
    : info.viewerId || chatSenderIdRef.current;

  return (
    <div className="livekit-dashboard-shell">
      <DashboardSidebar role={info.role} />
      <section className={`${styles.room} livekit-room`}>
      <header className={`${styles.header} livekit-header`}>
        <div className={styles.headerCopy}>
          <p className={styles.kicker}>{info.sessionKind === "board" ? "Board meeting" : "Live classroom"} · {displayedStatus}</p>
          <h1>{info.programmeTitle}</h1>
          <p className={styles.subtitle}>
            {info.sessionKind === "board" ? "Host" : "Tutor"}: {info.teacherName}
          </p>
        </div>
        <div className={`${styles.headerActions} livekit-header-actions`}>
          <div className={`${styles.connectionStatus} ${styles[`status_${status}`]}`} role="status">
            <span />{displayedStatus}
          </div>
          {isHost && info.classStatus === "scheduled" && (
            <button className="button" type="button" disabled={busy} onClick={startClass}>
              {busy ? "Starting…" : info.sessionKind === "board" ? "Start meeting & record" : "Start class & record"}
            </button>
          )}
          {isHost && info.classStatus === "live" && (
            <button className="button button-danger" type="button" disabled={busy} onClick={endClass}>
              {busy ? "Ending…" : info.sessionKind === "board" ? "End meeting" : "End class"}
            </button>
          )}
          {isHost && (info.classStatus === "scheduled" || info.classStatus === "live") && (
            <button className="button button-outline" type="button" disabled={busy} onClick={cancelClass}>
              {info.sessionKind === "board" ? "Cancel meeting" : "Cancel class"}
            </button>
          )}
        </div>
      </header>

      {notice && <p className={`${styles.notice} livekit-recording-notice`} role="alert">{notice}</p>}
      {isHost && info.classStatus === "scheduled" && (
        <p className={`${styles.setupNote} livekit-recording-setup`}>
          Your camera preview is on. Recording starts automatically after camera and microphone access are granted; no screen-sharing picker is needed.
        </p>
      )}
      {info.sessionKind === "board" && info.classStatus === "live" &&
        info.recordingStatus === "recording" && (
          <p className={`${styles.notice} livekit-recording-notice`} role="status">
            This Board meeting is being recorded automatically.
          </p>
        )}
      {info.classStatus === "cancelled" && (
        <div className={`${styles.terminalCard} livekit-waiting-room`}>
          <span className={styles.terminalIcon} aria-hidden="true">×</span>
          <div><strong>Class cancelled</strong><p>Your tutor cancelled this session.</p></div>
        </div>
      )}
      {info.classStatus === "ended" && (
        <div className={`${styles.terminalCard} livekit-waiting-room`}>
          <span className={styles.terminalIcon} aria-hidden="true">✓</span>
          <div><strong>Class complete</strong><p>This session has ended. Any saved recording will appear when processing finishes.</p></div>
        </div>
      )}

      {classroomOpen && (
        <div className={`${styles.layout} livekit-layout`}>
          <div className={`${styles.stage} livekit-main-view`} aria-label="Live classroom stage">
            <LiveMediaRoom
              sessionId={info.sessionId}
              role={isHost ? "teacher" : "learner"}
              microphoneAllowed={info.microphoneAllowed}
              classStatus={info.classStatus === "live" ? "live" : "scheduled"}
              teacherName={info.teacherName}
              onRecordingStream={setRecordingStream}
              onRecordingAudioResume={setRecordingAudioResume}
            />
            {isHost && (recordingState !== "idle" || info.recordingStatus === "recording" || info.recordingStatus === "ready") && (
              recordingUploadStatusVisible && info.classStatus === "live"
                ? (
                    <div className={`${styles.recordingUploadStatus} livekit-recording-upload-status`}>
                      <button
                        type="button"
                        className={`${styles.uploadToggle} ${recordingUploadNeedsRetry ? styles.uploadNeedsAttention : ""}`}
                        aria-label={recordingUploadDetailsExpanded
                          ? `Hide upload details (${recordingProgress}% uploaded)`
                          : `Show upload details (${recordingProgress}% uploaded)`}
                        aria-expanded={recordingUploadDetailsExpanded}
                        aria-controls="recording-upload-details"
                        onClick={() => setRecordingUploadDetailsExpanded((expanded) => !expanded)}
                      >
                        <span>
                          {recordingUploadNeedsRetry
                            ? `Upload needs attention · ${recordingProgress}%`
                            : `Uploading ${recordingProgress}%`}
                        </span>
                        <progress value={recordingProgress} max={100} aria-hidden="true" />
                      </button>
                      <div
                        id="recording-upload-details"
                        className={`${styles.uploadDetails} ${recordingUploadDetailsExpanded ? styles.uploadDetailsExpanded : ""}`}
                        aria-hidden={!recordingUploadDetailsExpanded}
                        inert={!recordingUploadDetailsExpanded}
                      >
                        <p role="status">
                          Uploading recorded data {recordingProgress}%
                          {recordingUploadSpeed > 0 ? ` · ${formatUploadSpeed(recordingUploadSpeed)}` : ""}
                          {recordingUploadEta !== null ? ` · ${formatUploadEta(recordingUploadEta)} to catch up` : ""}
                        </p>
                        <progress value={recordingProgress} max={100} aria-label="Recording upload progress" />
                        {recordingUploadNeedsRetry && (
                          <button
                            type="button"
                            onClick={() => void uploadRecordingRef.current?.(info.sessionId, true)}
                            disabled={!isOnline}
                          >
                            Retry upload
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Minimize upload details"
                          onClick={() => setRecordingUploadDetailsExpanded(false)}
                        >
                          Minimize
                        </button>
                      </div>
                    </div>
                )
                : (
                    <span className={`${styles.recordingIndicator} livekit-recording-indicator`} role="status">
                      {recordingState === "uploading"
                        ? `Uploading ${recordingProgress}%`
                        : recordingState === "processing"
                          ? "Processing"
                        : recordingState === "ready"
                          ? "Done"
                        : info.recordingStatus === "ready"
                            ? "Done"
                          : recordingState === "saved"
                            ? isOnline ? "Saved locally" : "Waiting for connection"
                          : recordingState === "failed"
                            ? "Recording unavailable"
                            : "Recording"}
                      {recordingState === "recording" ? ` · ${formatDuration(recordingDuration)}` : ""}
                    </span>
                )
            )}
            {isHost && info.classStatus === "live" &&
              (recordingState !== "recording" || recordingUploadActive || recordingUploadNeedsRetry || !isOnline) &&
              !recordingUploadStatusVisible && (
              <div className={`${styles.recordingControls} livekit-recording-controls`}>
                {recordingState === "saved" && (
                  <>
                    <p role="status">{isOnline ? "Saved locally. Upload retries automatically." : "Waiting for connection - will resume automatically."}</p>
                    <progress value={recordingProgress} max={100} aria-label="Recording upload progress" />
                    <button type="button" onClick={() => void uploadRecordingRef.current?.(info.sessionId, true)} disabled={!isOnline}>Retry upload</button>
                  </>
                )}
                {recordingState === "recording" && !isOnline && (
                  <p role="status">Waiting for connection - will resume automatically.</p>
                )}
                {recordingState === "processing" && <p role="status">Processing and attaching recording…</p>}
                {recordingState === "ready" && <p role="status">Done. Recording uploaded and confirmed.</p>}
                {recordingState === "failed" && <p role="status">The recording couldn't start. Any earlier recording is still saved on this device.</p>}
              </div>
            )}
          </div>
          <aside className={`${styles.sidebar} livekit-sidebar`}>
            {isHost && (
              <section className={`${styles.roster} livekit-roster`} aria-label="Class attendance">
                <header className={styles.cardHeader}>
                  <div><p className={styles.kicker}>Live attendance</p><h2>Class roster</h2></div>
                  <span className={styles.studentCount}>{activeStudents}</span>
                </header>
                <p className={`${styles.attendanceHeading} livekit-attendance-heading`}>
                  Attendance recorded <span>{attendees.length}</span>
                </p>
                {attendees.length === 0
                  ? <p className="livekit-attendance-empty">No students have joined this class yet.</p>
                  : (
                    <ul className="livekit-attendance-list">
                      {attendees.map((attendee) => (
                        <li key={attendee.id}>
                          <strong>{attendee.name}</strong>
                          <small>{attendee.isPresent ? "In class" : `Attended ${formatDuration(attendee.attendanceSeconds)}`}</small>
                          <time dateTime={attendee.firstJoinedAt}>
                            First joined {new Date(attendee.firstJoinedAt).toLocaleTimeString()}
                          </time>
                        </li>
                      ))}
                    </ul>
                  )}
              </section>
            )}
            <section className={`${styles.chat} livekit-chat`} aria-label="Class chat">
              <header className={styles.chatHeader}>
                <div><p className={styles.kicker}>Keep the conversation going</p><h2>Class chat</h2></div>
                <span className={styles.chatIcon} aria-hidden="true">↗</span>
              </header>
              <div className={styles.chatMessageArea}>
                <div
                  className={`${styles.chatMessages} livekit-chat-messages`}
                  ref={chatMessagesRef}
                  aria-live="polite"
                  onScroll={(event) => {
                    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
                    const atBottom = scrollHeight - scrollTop - clientHeight <= 24;
                    chatAtBottomRef.current = atBottom;
                    if (atBottom) setHasNewMessages(false);
                  }}
                >
                  {messages.length === 0
                    ? <p className={`${styles.chatEmpty} livekit-chat-empty`}>
                      {info.classStatus === "scheduled" && info.sessionKind !== "board"
                        ? "Chat opens when the class starts."
                        : "No messages yet. Say hello!"}
                    </p>
                    : messages.map((message, index) => {
                      const previousMessage = messages[index - 1];
                      const grouped = previousMessage?.senderId === message.senderId;
                      const isOwn = currentChatSenderId === message.senderId;
                      const classes = [
                        styles.chatMessage,
                        "livekit-chat-message",
                        isOwn ? styles.chatMessageOwn : styles.chatMessageOther,
                        grouped ? styles.chatMessageGrouped : "",
                        isEmojiOnlyMessage(message.body) ? styles.chatMessageEmojiOnly : "",
                      ].filter(Boolean).join(" ");
                      return (
                        <article className={classes} key={message.id}>
                          {!grouped && (
                            <ParticipantAvatar
                              name={message.name}
                              photoUrl={message.profilePhotoUrl}
                              gender={message.gender}
                            />
                          )}
                          <div className={styles.chatMessageContent}>
                            {!grouped && (
                              <div className={styles.chatMessageHeading}>
                                <strong>{message.name}</strong>
                                {message.role === "teacher" && <span className={styles.chatTutorBadge}>Tutor</span>}
                              </div>
                            )}
                            <p className={styles.chatBubble}>{message.body}</p>
                            <time dateTime={message.createdAt}>{formatChatTime(message.createdAt)}</time>
                          </div>
                        </article>
                      );
                    })}
                </div>
                {hasNewMessages && (
                  <button
                    className={styles.newMessagesButton}
                    type="button"
                    onClick={() => scrollChatToLatest()}
                  >
                    New messages
                  </button>
                )}
              </div>
              {chatError && <p className={styles.chatError} role="alert">{chatError}</p>}
              <div className={styles.chatComposer}>
                <form className={`${styles.chatForm} livekit-chat-form`} onSubmit={sendMessage}>
                  <div className={styles.chatEmojiControl} ref={emojiControlRef}>
                    <button
                      ref={emojiToggleRef}
                      className={styles.emojiToggle}
                      type="button"
                      aria-label="Choose emoji"
                      aria-expanded={emojiPickerOpen}
                      aria-controls={emojiPickerOpen ? "live-class-chat-emoji-picker" : undefined}
                      disabled={!roomChatAvailable}
                      onClick={() => setEmojiPickerOpen((open) => !open)}
                    >
                      🙂
                    </button>
                    {emojiPickerOpen && (
                      <div
                        className={styles.emojiPicker}
                        id="live-class-chat-emoji-picker"
                        role="dialog"
                        aria-label="Emoji picker"
                      >
                        <div className={styles.emojiPickerHeader}>
                          <strong>Quick reactions</strong>
                          <button
                            className={styles.emojiPickerClose}
                            type="button"
                            aria-label="Close emoji picker"
                            onClick={() => setEmojiPickerOpen(false)}
                          >
                            ×
                          </button>
                        </div>
                        <div className={styles.quickReactions}>
                          {QUICK_CHAT_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              aria-label={`Insert ${emoji}`}
                              onClick={() => insertChatEmoji(emoji)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                        {CHAT_EMOJI_CATEGORIES.map((category) => (
                          <section className={styles.emojiCategory} key={category.name}>
                            <h3>{category.name}</h3>
                            <div className={styles.emojiGrid}>
                              {category.emojis.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  aria-label={`Insert ${emoji}`}
                                  onClick={() => insertChatEmoji(emoji)}
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className={styles.chatInputWrap}>
                    <textarea
                      className={styles.chatInput}
                      ref={chatInputRef}
                      aria-label="Message"
                      value={messageBody}
                      onChange={(event) => {
                        setMessageBody(event.target.value);
                        resizeChatTextarea(event.currentTarget);
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }}
                      maxLength={MAX_CHAT_MESSAGE_LENGTH}
                      rows={1}
                      placeholder="Write a message…"
                      disabled={!roomChatAvailable}
                    />
                    {messageBody.length >= CHAT_COUNTER_THRESHOLD && (
                      <span className={styles.chatCounter} aria-hidden="true">
                        {messageBody.length}/{MAX_CHAT_MESSAGE_LENGTH}
                      </span>
                    )}
                  </div>
                  <button
                    className={styles.sendButton}
                    type="submit"
                    aria-label="Send message"
                    disabled={!messageBody.trim() || isSendingChatMessage || !roomChatAvailable}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m22 2-7 20-4-9-9-4Z" />
                      <path d="M22 2 11 13" />
                    </svg>
                  </button>
                </form>
              </div>
            </section>
          </aside>
        </div>
      )}
      {isTeacher && (info.classStatus === "ended" || info.classStatus === "cancelled") &&
        ["saved", "uploading", "processing", "ready"].includes(recordingState) && (
        <div className={`${styles.recovery} livekit-recording-recovery`}>
          <p role="status">
            {recordingState === "uploading"
              ? `Uploading ${recordingProgress}%`
              : recordingState === "processing"
                ? "Processing and attaching recording…"
                : recordingState === "ready"
                  ? "Done. Recording uploaded and attached to this class."
                  : isOnline
                    ? `Saved locally (${recordedChunkCount} chunks). Upload retries automatically.`
                    : "Waiting for connection - will resume automatically."}
            {recordingState === "uploading" && recordingUploadSpeed > 0
              ? ` · ${formatUploadSpeed(recordingUploadSpeed)}`
              : ""}
            {recordingState === "uploading" && recordingUploadEta !== null
              ? ` · ${formatUploadEta(recordingUploadEta)}`
              : ""}
          </p>
          {(recordingState === "saved" || recordingState === "uploading" || recordingState === "processing") && (
            <div className="livekit-recording-upload-progress">
              {recordingState === "processing" && <p>Processing recording…</p>}
              <progress value={recordingProgress} max={100} aria-label="Recording upload progress" />
            </div>
          )}
          {recordingState === "saved" && (
            <button type="button" onClick={() => void uploadRecordingRef.current?.(info.sessionId, true)} disabled={!isOnline}>
              Retry upload
            </button>
          )}
        </div>
      )}
      </section>
    </div>
  );
}
