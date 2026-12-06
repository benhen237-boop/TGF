ALTER TABLE tgf_live_session_chat_messages
  ALTER COLUMN sender_user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS is_board_host BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sender_name TEXT NOT NULL DEFAULT '';

ALTER TABLE tgf_live_session_chat_messages
  DROP CONSTRAINT IF EXISTS tgf_live_session_chat_messages_board_host_identity_check;

ALTER TABLE tgf_live_session_chat_messages
  ADD CONSTRAINT tgf_live_session_chat_messages_board_host_identity_check
  CHECK (NOT is_board_host OR (sender_user_id IS NULL AND length(trim(sender_name)) > 0));

CREATE UNIQUE INDEX IF NOT EXISTS tgf_live_session_chat_board_host_message_unique
  ON tgf_live_session_chat_messages (session_id, client_message_id)
  WHERE is_board_host = TRUE;
