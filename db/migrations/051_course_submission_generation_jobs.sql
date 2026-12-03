ALTER TABLE tgf_course_submissions
  ADD COLUMN IF NOT EXISTS generation_progress SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS generation_partial_draft JSONB NOT NULL DEFAULT '{"modules":[]}'::jsonb,
  ADD COLUMN IF NOT EXISTS generation_heartbeat_at TIMESTAMPTZ;

ALTER TABLE tgf_course_submissions
  DROP CONSTRAINT IF EXISTS tgf_course_submission_generation_progress_valid;

ALTER TABLE tgf_course_submissions
  ADD CONSTRAINT tgf_course_submission_generation_progress_valid
  CHECK (generation_progress BETWEEN 0 AND 8);

ALTER TABLE tgf_course_submissions
  DROP CONSTRAINT IF EXISTS tgf_course_submission_generation_partial_object;

ALTER TABLE tgf_course_submissions
  ADD CONSTRAINT tgf_course_submission_generation_partial_object
  CHECK (jsonb_typeof(generation_partial_draft) = 'object');
