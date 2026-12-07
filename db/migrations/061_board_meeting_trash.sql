ALTER TABLE tgf_board_meetings
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS tgf_board_meetings_trash
  ON tgf_board_meetings (deleted_at)
  WHERE deleted_at IS NOT NULL;
