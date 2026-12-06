ALTER TABLE tgf_live_session_attendance
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS is_board_host BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tgf_live_session_attendance
  DROP CONSTRAINT IF EXISTS tgf_live_session_attendance_pkey,
  DROP CONSTRAINT IF EXISTS tgf_live_session_attendance_board_host_identity_check;

ALTER TABLE tgf_live_session_attendance
  ADD CONSTRAINT tgf_live_session_attendance_board_host_identity_check
  CHECK (NOT is_board_host OR user_id IS NULL);

CREATE UNIQUE INDEX IF NOT EXISTS tgf_live_session_attendance_user_unique
  ON tgf_live_session_attendance (session_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS tgf_live_session_attendance_board_host_unique
  ON tgf_live_session_attendance (session_id)
  WHERE is_board_host = TRUE;
