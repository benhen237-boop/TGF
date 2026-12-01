ALTER TABLE tgf_users
  ADD COLUMN IF NOT EXISTS freeze_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE tgf_users
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE tgf_users
  DROP CONSTRAINT IF EXISTS tgf_users_freeze_reason_length;

ALTER TABLE tgf_users
  ADD CONSTRAINT tgf_users_freeze_reason_length
  CHECK (length(freeze_reason) <= 1000);

CREATE INDEX IF NOT EXISTS tgf_users_active_accounts
  ON tgf_users (role, lower(full_name))
  WHERE deleted_at IS NULL;
