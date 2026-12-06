const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function normalizeBoardMeetingInvitees(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100 ||
      value.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))) {
    return { inviteeIds: null, error: "Select between 1 and 100 active teachers." };
  }
  const inviteeIds = [...new Set(value)];
  if (inviteeIds.length !== value.length) {
    return { inviteeIds: null, error: "Each teacher can only be invited once." };
  }
  return { inviteeIds, error: "" };
}

export function canJoinBoardMeeting({ role, userId, hostUserId, isInvitee }) {
  if (role === "administrator") {
    return hostUserId === userId || (hostUserId === null && userId === "super-admin");
  }
  return role === "teacher" && isInvitee;
}

export function canManageBoardMeeting({ role, userId, hostUserId }) {
  return role === "administrator" &&
    (hostUserId === userId || (hostUserId === null && userId === "super-admin"));
}

export function getGroupDeletionAction({ liveSessionCount, upcomingSessionCount, action }) {
  if (liveSessionCount > 0) return { action: null, error: "end_live" };
  if (upcomingSessionCount > 0 && action === undefined) {
    return { action: null, error: "choose_upcoming_action" };
  }
  if (upcomingSessionCount > 0 && action !== "detach" && action !== "cancel") {
    return { action: null, error: "invalid_upcoming_action" };
  }
  return { action: upcomingSessionCount > 0 ? action : "detach", error: "" };
}
