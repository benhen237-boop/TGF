ALTER TABLE tgf_live_class_media_participants
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS is_board_host BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tgf_live_class_media_participants
  DROP CONSTRAINT IF EXISTS tgf_live_class_media_participants_board_host_identity_check;

ALTER TABLE tgf_live_class_media_participants
  ADD CONSTRAINT tgf_live_class_media_participants_board_host_identity_check
  CHECK (NOT is_board_host OR user_id IS NULL);

CREATE UNIQUE INDEX IF NOT EXISTS tgf_live_class_media_one_board_host
  ON tgf_live_class_media_participants (session_id)
  WHERE is_board_host = TRUE;
