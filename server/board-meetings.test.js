import test from "node:test";
import assert from "node:assert/strict";
import {
  canJoinBoardMeeting,
  canManageBoardMeeting,
  getGroupDeletionAction,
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
  }), false);
  assert.equal(canJoinBoardMeeting({
    role: "administrator",
    userId: "super-admin",
    hostUserId: null,
    isInvitee: false,
  }), true);
});

test("only the owning administrator can manage a board meeting", () => {
  assert.equal(canManageBoardMeeting({ role: "administrator", userId: hostId, hostUserId: hostId }), true);
  assert.equal(canManageBoardMeeting({ role: "administrator", userId: teacherId, hostUserId: hostId }), false);
  assert.equal(canManageBoardMeeting({ role: "teacher", userId: teacherId, hostUserId: hostId }), false);
  assert.equal(canManageBoardMeeting({ role: "administrator", userId: teacherId, hostUserId: null }), false);
  assert.equal(canManageBoardMeeting({ role: "administrator", userId: "super-admin", hostUserId: null }), true);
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
