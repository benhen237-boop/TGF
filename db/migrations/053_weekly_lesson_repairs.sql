CREATE TABLE IF NOT EXISTS tgf_weekly_lesson_repairs (
  module_week_id UUID PRIMARY KEY REFERENCES tgf_module_weeks(id) ON DELETE CASCADE,
  source_material_id UUID NOT NULL REFERENCES tgf_learning_materials(id) ON DELETE CASCADE,
  source_lesson_content TEXT NOT NULL,
  repair_draft JSONB,
  status TEXT NOT NULL DEFAULT 'generating'
    CHECK (status IN ('generating', 'drafted', 'failed', 'applied')),
  generation_error TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  applied_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  applied_at TIMESTAMPTZ,
  CHECK (repair_draft IS NULL OR jsonb_typeof(repair_draft) = 'object')
);

CREATE INDEX IF NOT EXISTS tgf_weekly_lesson_repairs_by_status
  ON tgf_weekly_lesson_repairs (status, updated_at DESC);
