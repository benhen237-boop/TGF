import test from "node:test";
import assert from "node:assert/strict";
import {
  canJoinBoardMeetingAt,
  canJoinBoardMeeting,
  canManageBoardMeeting,
  getGroupDeletionAction,
  normalizeBoardMeetingSchedule,
  normalizeBoardMeetingInvitees,
} from "./board-meetings.js";
import { handleCollaborationRequest } from "./collaboration.ts";

const hostId = "22222222-2222-4222-8222-222222222222";
const teacherId = "11111111-1111-4111-8111-111111111111";

test("board meeting invitee validation requires unique UUIDs", () => {
  assert.deepEqual(normalizeBoardMeetingInvitees([teacherId]), {
    inviteeIds: [teacherId],
    error: "",
  });
  assert.equal(normalizeBoardMeetingInvitees([]).error, "Select between 1 and 100 active teachers.");
  assert.equal(normalizeBoardMeetingInvitees([teacherId, teacherId]).error, "Each teacher can only be invited once.");
});

test("only invited teachers and the owning administrator can join board meetings", () => {
  assert.equal(canJoinBoardMeeting({
    role: "teacher",
    userId: teacherId,
    hostUserId: hostId,
    isInvitee: true,
  }), true);
  assert.equal(canJoinBoardMeeting({
    role: "teacher",
    userId: teacherId,
    hostUserId: hostId,
    isInvitee: false,
  }), false);
  assert.equal(canJoinBoardMeeting({
    role: "administrator",
    userId: teacherId,
    hostUserId: hostId,
    isInvitee: true,
  }), false);
  assert.equal(canJoinBoardMeeting({
    role: "administrator",
    userId: teacherId,
    hostUserId: null,
    isInvitee: false,
  }), true);
});

test("only the owning administrator can manage a board meeting", () => {
  assert.equal(canManageBoardMeeting({ role: "administrator", userId: hostId, hostUserId: hostId }), true);
  assert.equal(canManageBoardMeeting({ role: "administrator", userId: teacherId, hostUserId: hostId }), false);
  assert.equal(canManageBoardMeeting({ role: "teacher", userId: teacherId, hostUserId: hostId }), false);
});

test("the super administrator can open a board meeting without binding a non-UUID attendance ID", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const serverNow = new Date();
  const session = {
    room_name: `board-${sessionId}`,
    session_kind: "board",
    programme_id: null,
    programme_title: "Board meeting",
    teacher_id: null,
    host_user_id: null,
    teacher_name: "Administrator",
    started_at: null,
    ended_at: null,
    class_status: "scheduled",
    recording_status: "pending",
    microphone_allowed: false,
    max_end_at: null,
    scheduled_start_at: new Date(serverNow.getTime() - 60_000),
    duration_minutes: 60,
    server_now: serverNow,
  };
  const account = {
    id: "super-admin",
    full_name: "Main administrator",
    email: "",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async query(sql, values) {
      if (sql.includes("attendance.user_id = $2")) {
        if (values[1] !== null) {
          const error = new Error('invalid input syntax for type uuid: "super-admin"');
          error.code = "22P02";
          throw error;
        }
        return { rows: [session] };
      }
      return { rows: [] };
    },
  };
  const services = {
    pool,
    getAccountForSession: async () => account,
    hasSameOrigin: () => true,
    jsonResponse: (status, value) => Response.json(value, { status }),
    safeLogFailure: () => {},
  };
  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/collaboration/live-sessions/${sessionId}/join`, {
      method: "POST",
    }),
    services,
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.sessionKind, "board");
  assert.equal(body.isHost, true);
});

test("the super administrator can move an ended Board meeting to Trash", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const statements = [];
  const account = {
    id: "super-admin",
    full_name: "Main administrator",
    email: "",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async query(sql, values) {
      statements.push({ sql, values });
      if (sql.includes("SELECT session.class_status, meeting.deleted_at")) {
        return { rows: [{ class_status: "ended", deleted_at: null }] };
      }
      if (sql.includes("UPDATE tgf_board_meetings")) {
        assert.equal(values[1], null);
        return { rows: [{ session_id: sessionId }], rowCount: 1 };
      }
      throw new Error(`Unexpected pool query: ${sql}`);
    },
  };
  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/collaboration/board-meetings/${sessionId}`, {
      method: "DELETE",
    }),
    {
      pool,
      getAccountForSession: async () => account,
      hasSameOrigin: () => true,
      jsonResponse: (status, value) => Response.json(value, { status }),
      safeLogFailure: () => {},
    },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.movedToTrash, true);
  assert.ok(statements.some(({ sql }) => sql.includes("UPDATE tgf_board_meetings")));
});

test("an administrator ends a live meeting before moving it to Trash", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const otherHostId = "33333333-3333-4333-8333-333333333333";
  const account = {
    id: "super-admin",
    full_name: "Main administrator",
    email: "",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const sessionStatements = [];
  const pool = {
    async query(sql, values) {
      if (sql.includes("SELECT session.class_status, meeting.deleted_at")) {
        return { rows: [{ class_status: "live", deleted_at: null }] };
      }
      if (sql.includes("UPDATE tgf_board_meetings")) {
        assert.equal(values[1], null);
        return { rows: [{ session_id: sessionId }], rowCount: 1 };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        async query(sql, values) {
          sessionStatements.push({ sql, values });
          if (sql.includes("SELECT session.session_kind, session.teacher_id")) {
            return {
              rows: [{
                session_kind: "board",
                teacher_id: null,
                teacher_is_assigned: false,
                host_user_id: otherHostId,
                ended_at: null,
                class_status: "live",
                programme_id: null,
                room_name: `board-${sessionId}`,
                egress_id: "",
                recording_status: "recording",
                recording_provider: "browser",
              }],
            };
          }
          if (sql.includes("SELECT user_id FROM tgf_live_session_invites")) {
            return { rows: [{ user_id: teacherId }] };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };
  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/collaboration/board-meetings/${sessionId}`, {
      method: "DELETE",
    }),
    {
      pool,
      getAccountForSession: async () => account,
      hasSameOrigin: () => true,
      jsonResponse: (status, value) => Response.json(value, { status }),
      safeLogFailure: () => {},
    },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.movedToTrash, true);
  const endStatement = sessionStatements.find(({ sql }) => sql.includes("SET ended_at = NOW()"));
  assert.ok(endStatement);
  assert.equal(endStatement.values[3], true);
});

test("an invited teacher can send Board meeting chat before the administrator joins", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const serverNow = new Date();
  const messageId = "cd77777d-4c1a-4a2d-b0e6-107b686c275d";
  const session = {
    id: sessionId,
    room_name: `board-${sessionId}`,
    session_kind: "board",
    programme_id: null,
    teacher_id: null,
    host_user_id: null,
    started_at: null,
    ended_at: null,
    class_status: "scheduled",
    scheduled_start_at: new Date(serverNow.getTime() - 60_000),
    duration_minutes: 60,
    server_now: serverNow,
  };
  const account = {
    id: teacherId,
    full_name: "Invited teacher",
    email: "",
    role: "teacher",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async query(sql) {
      if (sql.includes("FROM tgf_live_sessions session")) return { rows: [session] };
      if (sql.includes("FROM tgf_live_session_invites invite")) {
        return { rows: [{ "?column?": 1 }], rowCount: 1 };
      }
      if (sql.includes("INSERT INTO tgf_live_session_chat_messages")) {
        return { rows: [{ id: messageId }] };
      }
      if (sql.includes("FROM tgf_live_session_chat_messages message")) {
        return {
          rows: [{
            id: messageId,
            sender_user_id: teacherId,
            sender_name: null,
            is_board_host: false,
            body: "Ready to begin",
            created_at: serverNow,
            full_name: "Invited teacher",
            email: "",
            gender: "unspecified",
            teacher_profile_visible: true,
            role: "teacher",
          }],
        };
      }
      if (sql === "SELECT user_id FROM tgf_live_session_invites WHERE session_id = $1") {
        return { rows: [{ user_id: teacherId }] };
      }
      return { rows: [] };
    },
  };
  const services = {
    pool,
    getAccountForSession: async () => account,
    hasSameOrigin: () => true,
    jsonResponse: (status, value) => Response.json(value, { status }),
    safeLogFailure: () => {},
  };
  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/collaboration/sessions/${sessionId}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientMessageId: messageId, body: "Ready to begin" }),
    }),
    services,
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.message.body, "Ready to begin");
});

test("normalizes schedule input as Cameroon time and validates future times", () => {
  assert.deepEqual(normalizeBoardMeetingSchedule({
    mode: "schedule",
    scheduledAt: "2030-07-14T12:30",
    durationMinutes: "90",
    now: Date.parse("2030-07-14T08:00:00.000Z"),
  }), {
    schedule: {
      scheduledAt: "2030-07-14T11:30:00.000Z",
      durationMinutes: 90,
    },
    error: "",
  });
  assert.match(normalizeBoardMeetingSchedule({
    mode: "schedule",
    scheduledAt: "2030-02-30T12:30",
    now: Date.parse("2030-02-01T00:00:00.000Z"),
  }).error, /valid meeting date and time/);
  assert.match(normalizeBoardMeetingSchedule({
    mode: "schedule",
    scheduledAt: "2030-07-14T07:00",
    now: Date.parse("2030-07-14T06:00:00.000Z"),
  }).error, /future meeting time/);
});

test("allows scheduled invitees to join only from 15 minutes early through 15 minutes after duration", () => {
  const scheduledAt = "2030-07-14T11:30:00.000Z";
  assert.equal(canJoinBoardMeetingAt({
    classStatus: "scheduled",
    scheduledAt,
    durationMinutes: 60,
    now: Date.parse("2030-07-14T11:14:59.999Z"),
  }), false);
  assert.equal(canJoinBoardMeetingAt({
    classStatus: "scheduled",
    scheduledAt,
    durationMinutes: 60,
    now: Date.parse("2030-07-14T11:15:00.000Z"),
  }), true);
  assert.equal(canJoinBoardMeetingAt({
    classStatus: "scheduled",
    scheduledAt,
    durationMinutes: 60,
    now: Date.parse("2030-07-14T12:45:00.000Z"),
  }), true);
  assert.equal(canJoinBoardMeetingAt({
    classStatus: "scheduled",
    scheduledAt,
    durationMinutes: 60,
    now: Date.parse("2030-07-14T12:45:00.001Z"),
  }), false);
  assert.equal(canJoinBoardMeetingAt({
    classStatus: "ended",
    scheduledAt,
    durationMinutes: 60,
    now: Date.parse("2030-07-14T11:30:00.000Z"),
  }), false);
});

test("permanent Board meeting deletion blocks a live meeting", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const account = {
    id: "super-admin",
    full_name: "Main administrator",
    email: "",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async connect() {
      return {
        async query(sql) {
          if (sql.includes("FROM tgf_live_sessions session") &&
              sql.includes("JOIN tgf_board_meetings meeting")) {
            return {
              rows: [{
                title: "Live meeting",
                class_status: "live",
                recording_status: "recording",
                recording_url: "",
                cloudinary_public_id: "",
              }],
            };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };
  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/admin/board-meetings/${sessionId}`, {
      method: "DELETE",
    }),
    {
      pool,
      getAccountForSession: async () => account,
      hasSameOrigin: () => true,
      jsonResponse: (status, value) => Response.json(value, { status }),
      safeLogFailure: () => {},
    },
  );
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.match(body.error, /still live/);
});

test("permanent Board meeting deletion removes only the ended meeting and audits its IDs", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const queries = [];
  const account = {
    id: "super-admin",
    full_name: "Main administrator",
    email: "",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const client = {
    async query(sql, values) {
      queries.push({ sql, values });
      if (sql.includes("SELECT meeting.title, session.class_status")) {
        return {
          rows: [{
            title: "Ended meeting",
            class_status: "ended",
            cloudinary_public_id: "",
          }],
        };
      }
      if (sql.includes("SELECT part.cloudinary_public_id")) return { rows: [] };
      if (sql.includes("SELECT user_id FROM tgf_live_session_invites")) {
        return { rows: [{ user_id: teacherId }] };
      }
      return { rows: [], rowCount: 1 };
    },
    release() {},
  };
  const pool = {
    async connect() {
      return client;
    },
    async query() {
      return { rows: [] };
    },
  };
  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/admin/board-meetings/${sessionId}`, {
      method: "DELETE",
    }),
    {
      pool,
      getAccountForSession: async () => account,
      hasSameOrigin: () => true,
      jsonResponse: (status, value) => Response.json(value, { status }),
      safeLogFailure: () => {},
    },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.deleted, true);
  assert.equal(body.title, "Ended meeting");
  assert.ok(queries.some(({ sql }) => sql.includes("DELETE FROM tgf_live_sessions")));
  const audit = queries.find(({ sql }) => sql.includes("INSERT INTO tgf_board_meeting_deletion_audit"));
  assert.ok(audit);
  assert.equal(audit.values[0], sessionId);
  assert.equal(audit.values[1], "super-admin");
});

test("bulk Board meeting deletion validates IDs and processes one live item as a failure", async () => {
  const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";
  const account = {
    id: "super-admin",
    full_name: "Main administrator",
    email: "",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async connect() {
      return {
        async query(sql) {
          if (sql.includes("FROM tgf_live_sessions session") &&
              sql.includes("JOIN tgf_board_meetings meeting")) {
            return {
              rows: [{
                title: "Live meeting",
                class_status: "live",
                recording_status: "recording",
                recording_url: "",
                cloudinary_public_id: "",
              }],
            };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };
  const response = await handleCollaborationRequest(
    new Request("https://example.test/api/admin/board-meetings/bulk-delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [sessionId] }),
    }),
    {
      pool,
      getAccountForSession: async () => account,
      hasSameOrigin: () => true,
      jsonResponse: (status, value) => Response.json(value, { status }),
      safeLogFailure: () => {},
    },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.deletedCount, 0);
  assert.equal(body.results[0].deleted, false);
  assert.match(body.results[0].reason, /still live/);
});

test("group deletion requires ending live sessions and deciding upcoming sessions", () => {
  assert.deepEqual(getGroupDeletionAction({
    liveSessionCount: 1,
    upcomingSessionCount: 0,
    action: undefined,
  }), { action: null, error: "end_live" });
  assert.deepEqual(getGroupDeletionAction({
    liveSessionCount: 0,
    upcomingSessionCount: 1,
    action: undefined,
  }), { action: null, error: "choose_upcoming_action" });
  assert.deepEqual(getGroupDeletionAction({
    liveSessionCount: 0,
    upcomingSessionCount: 2,
    action: "cancel",
  }), { action: "cancel", error: "" });
  assert.deepEqual(getGroupDeletionAction({
    liveSessionCount: 0,
    upcomingSessionCount: 0,
    action: undefined,
  }), { action: "detach", error: "" });
});
