CREATE TABLE IF NOT EXISTS tgf_board_meeting_deletion_audit (
  session_id UUID NOT NULL,
  deleted_by_id TEXT NOT NULL,
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, deleted_at)
);

CREATE INDEX IF NOT EXISTS tgf_board_meeting_deletion_audit_deleted_at
  ON tgf_board_meeting_deletion_audit (deleted_at DESC);
