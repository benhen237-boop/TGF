ALTER TABLE tgf_live_class_groups
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL;

ALTER TABLE tgf_live_sessions
  ADD COLUMN IF NOT EXISTS group_name_snapshot TEXT NOT NULL DEFAULT '';

UPDATE tgf_live_sessions session
SET group_name_snapshot = live_group.name
FROM tgf_live_class_groups live_group
WHERE session.group_id = live_group.id
  AND session.group_name_snapshot = '';

DROP INDEX IF EXISTS tgf_live_class_groups_teacher_programme_name;

CREATE UNIQUE INDEX IF NOT EXISTS tgf_live_class_groups_teacher_programme_name
  ON tgf_live_class_groups (teacher_id, programme_id, lower(name))
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS tgf_live_class_group_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL,
  owner_id UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  programme_id UUID REFERENCES tgf_programmes(id) ON DELETE SET NULL,
  action TEXT NOT NULL
    CHECK (action IN ('created', 'updated', 'deleted', 'restored', 'permanently_deleted')),
  group_name TEXT NOT NULL,
  previous_name TEXT NOT NULL DEFAULT '',
  member_count INTEGER NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  linked_session_count INTEGER NOT NULL DEFAULT 0 CHECK (linked_session_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tgf_live_class_group_audit_group
  ON tgf_live_class_group_audit (group_id, created_at DESC);
