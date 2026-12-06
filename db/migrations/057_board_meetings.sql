ALTER TABLE tgf_live_sessions
  ADD COLUMN IF NOT EXISTS session_kind TEXT NOT NULL DEFAULT 'course',
  ADD COLUMN IF NOT EXISTS host_user_id UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS max_end_at TIMESTAMPTZ;

ALTER TABLE tgf_live_sessions
  ALTER COLUMN programme_id DROP NOT NULL,
  ALTER COLUMN teacher_id DROP NOT NULL;

ALTER TABLE tgf_live_sessions
  DROP CONSTRAINT IF EXISTS tgf_live_sessions_kind_consistency_check;

ALTER TABLE tgf_live_sessions
  ADD CONSTRAINT tgf_live_sessions_kind_consistency_check
  CHECK (
    (session_kind = 'course' AND programme_id IS NOT NULL
      AND teacher_id IS NOT NULL AND host_user_id IS NULL AND max_end_at IS NULL)
    OR
    (session_kind = 'board' AND programme_id IS NULL AND timetable_slot_id IS NULL
      AND group_id IS NULL AND teacher_id IS NULL
      AND ((started_at IS NULL AND max_end_at IS NULL)
        OR (started_at IS NOT NULL AND max_end_at IS NOT NULL)))
  );

ALTER TABLE tgf_live_sessions
  DROP CONSTRAINT IF EXISTS tgf_live_sessions_session_kind_check;

ALTER TABLE tgf_live_sessions
  ADD CONSTRAINT tgf_live_sessions_session_kind_check
  CHECK (session_kind IN ('course', 'board'));

CREATE INDEX IF NOT EXISTS tgf_live_sessions_board_meetings
  ON tgf_live_sessions (class_status, created_at DESC)
  WHERE session_kind = 'board';

CREATE TABLE IF NOT EXISTS tgf_board_meetings (
  session_id UUID PRIMARY KEY REFERENCES tgf_live_sessions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tgf_board_meetings_title_length CHECK (length(trim(title)) BETWEEN 2 AND 120)
);

CREATE TABLE IF NOT EXISTS tgf_board_meeting_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  actor_id UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL
    CHECK (action IN ('created', 'invited', 'recording_shared', 'renamed', 'cancelled')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(details) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tgf_board_meeting_audit_session
  ON tgf_board_meeting_audit (session_id, created_at DESC);
