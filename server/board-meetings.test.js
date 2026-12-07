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
