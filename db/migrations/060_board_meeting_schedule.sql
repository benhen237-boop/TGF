CREATE TABLE IF NOT EXISTS tgf_board_meeting_schedule (
  session_id UUID PRIMARY KEY REFERENCES tgf_live_sessions(id) ON DELETE CASCADE,
  scheduled_start_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO tgf_board_meeting_schedule
  (session_id, scheduled_start_at, duration_minutes)
SELECT session.id, session.created_at, 480
FROM tgf_live_sessions session
JOIN tgf_board_meetings meeting ON meeting.session_id = session.id
WHERE NOT EXISTS (
  SELECT 1 FROM tgf_board_meeting_schedule schedule
  WHERE schedule.session_id = session.id
);

CREATE INDEX IF NOT EXISTS tgf_board_meeting_schedule_start
  ON tgf_board_meeting_schedule (scheduled_start_at);

ALTER TABLE tgf_board_meeting_audit
  DROP CONSTRAINT IF EXISTS tgf_board_meeting_audit_action_check;

ALTER TABLE tgf_board_meeting_audit
  ADD CONSTRAINT tgf_board_meeting_audit_action_check
  CHECK (action IN ('created', 'invited', 'recording_shared', 'renamed', 'cancelled', 'rescheduled'));
