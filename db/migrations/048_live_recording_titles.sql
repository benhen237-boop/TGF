ALTER TABLE tgf_live_sessions
  ADD COLUMN IF NOT EXISTS recording_title TEXT NOT NULL DEFAULT '';

ALTER TABLE tgf_live_sessions
  DROP CONSTRAINT IF EXISTS tgf_live_sessions_recording_title_length;

ALTER TABLE tgf_live_sessions
  ADD CONSTRAINT tgf_live_sessions_recording_title_length
  CHECK (length(recording_title) <= 100);
