const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const BOARD_MEETING_JOIN_EARLY_MINUTES = 15;
export const BOARD_MEETING_MAX_DURATION_MINUTES = 480;
const CAMEROON_OFFSET_MINUTES = 60;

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
    return hostUserId === null || hostUserId === userId;
  }
  return role === "teacher" && isInvitee;
}

export function canManageBoardMeeting({ role, userId, hostUserId }) {
  return role === "administrator" &&
    (hostUserId === null || hostUserId === userId);
}

export function normalizeBoardMeetingSchedule({
  mode,
  scheduledAt,
  durationMinutes,
  now = Date.now(),
}) {
  const duration = durationMinutes === undefined || durationMinutes === null || durationMinutes === ""
    ? 60
    : Number(durationMinutes);
  if (!Number.isInteger(duration) || duration < 1 || duration > BOARD_MEETING_MAX_DURATION_MINUTES) {
    return { schedule: null, error: "Meeting duration must be between 1 and 480 minutes." };
  }
  if (mode === "startNow") {
    return {
      schedule: { scheduledAt: new Date(now).toISOString(), durationMinutes: duration },
      error: "",
    };
  }
  if (mode !== "schedule" || typeof scheduledAt !== "string") {
    return { schedule: null, error: "Choose whether to start the meeting now or schedule it." };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(scheduledAt);
  if (!match) {
    return { schedule: null, error: "Choose a valid meeting date and time in Cameroon time." };
  }
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const localDate = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (localDate.getUTCFullYear() !== year ||
      localDate.getUTCMonth() !== month - 1 ||
      localDate.getUTCDate() !== day ||
      hour > 23 || minute > 59) {
    return { schedule: null, error: "Choose a valid meeting date and time in Cameroon time." };
  }
  const start = localDate.getTime() - CAMEROON_OFFSET_MINUTES * 60_000;
  if (!Number.isFinite(now) || start <= now) {
    return { schedule: null, error: "Choose a future meeting time, or select Start now." };
  }
  return {
    schedule: { scheduledAt: new Date(start).toISOString(), durationMinutes: duration },
    error: "",
  };
}

export function canJoinBoardMeetingAt({
  classStatus,
  scheduledAt,
  durationMinutes,
  now = Date.now(),
}) {
  if (classStatus === "live") return true;
  if (classStatus !== "scheduled") return false;
  const start = Date.parse(scheduledAt);
  const current = now instanceof Date ? now.getTime() : Number(now);
  const duration = Number(durationMinutes);
  if (!Number.isFinite(start) || !Number.isFinite(current) ||
      !Number.isInteger(duration) || duration < 1) return false;
  const opensAt = start - BOARD_MEETING_JOIN_EARLY_MINUTES * 60_000;
  const closesAt = start + duration * 60_000 + BOARD_MEETING_JOIN_EARLY_MINUTES * 60_000;
  return current >= opensAt && current <= closesAt;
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
