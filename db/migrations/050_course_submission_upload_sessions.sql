CREATE TABLE IF NOT EXISTS tgf_course_submission_upload_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES tgf_users(id) ON DELETE CASCADE,
  programme_id UUID NOT NULL REFERENCES tgf_programmes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0),
  file_format TEXT NOT NULL,
  duration_seconds INTEGER,
  cloudinary_public_id TEXT UNIQUE,
  provider_upload_id UUID NOT NULL,
  next_offset BIGINT NOT NULL DEFAULT 0,
  storage_offset BIGINT NOT NULL DEFAULT 0,
  pending_chunk BYTEA NOT NULL DEFAULT ''::bytea,
  status TEXT NOT NULL DEFAULT 'uploading'
    CHECK (status IN ('uploading', 'completed')),
  submission_id UUID REFERENCES tgf_course_submissions(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '24 hours',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tgf_course_upload_title_length CHECK (length(trim(title)) BETWEEN 2 AND 120),
  CONSTRAINT tgf_course_upload_filename_length CHECK (length(original_filename) BETWEEN 1 AND 200),
  CONSTRAINT tgf_course_upload_offsets_valid CHECK (
    next_offset BETWEEN 0 AND file_size AND
    storage_offset BETWEEN 0 AND next_offset AND
    octet_length(pending_chunk) = next_offset - storage_offset
  ),
  CONSTRAINT tgf_course_upload_pending_chunk_size CHECK (
    octet_length(pending_chunk) <= 3145728
  ),
  CONSTRAINT tgf_course_upload_completion_valid CHECK (
    (status = 'uploading' AND submission_id IS NULL) OR
    (status = 'completed' AND submission_id IS NOT NULL AND next_offset = file_size)
  )
);

CREATE INDEX IF NOT EXISTS tgf_course_upload_sessions_by_expiry
  ON tgf_course_submission_upload_sessions (expires_at);

CREATE INDEX IF NOT EXISTS tgf_course_upload_sessions_by_teacher
  ON tgf_course_submission_upload_sessions (teacher_id, status, expires_at);
