CREATE TABLE IF NOT EXISTS tgf_live_recording_upload_metrics (
  session_id UUID PRIMARY KEY REFERENCES tgf_live_sessions(id) ON DELETE CASCADE,
  total_bytes BIGINT NOT NULL DEFAULT 0 CHECK (total_bytes >= 0),
  range_count INTEGER NOT NULL DEFAULT 0 CHECK (range_count >= 0),
  sign_duration_ms BIGINT NOT NULL DEFAULT 0 CHECK (sign_duration_ms >= 0),
  upload_duration_ms BIGINT NOT NULL DEFAULT 0 CHECK (upload_duration_ms >= 0),
  finalize_duration_ms BIGINT NOT NULL DEFAULT 0 CHECK (finalize_duration_ms >= 0),
  ready_duration_ms BIGINT NOT NULL DEFAULT 0 CHECK (ready_duration_ms >= 0),
  ready_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tgf_live_recording_notification_jobs (
  session_id UUID PRIMARY KEY REFERENCES tgf_live_sessions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'complete', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tgf_live_recording_notification_jobs_error_length CHECK (length(last_error) <= 1000)
);

CREATE INDEX IF NOT EXISTS tgf_live_recording_notification_jobs_ready
  ON tgf_live_recording_notification_jobs (available_at, created_at)
  WHERE status IN ('pending', 'failed');

CREATE TABLE IF NOT EXISTS tgf_live_recording_notification_emails (
  session_id UUID NOT NULL REFERENCES tgf_live_sessions(id) ON DELETE CASCADE,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT NOT NULL DEFAULT '',
  sent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, recipient_email),
  CONSTRAINT tgf_live_recording_notification_emails_error_length CHECK (length(last_error) <= 1000)
);

CREATE INDEX IF NOT EXISTS tgf_live_recording_notification_emails_pending
  ON tgf_live_recording_notification_emails (session_id, next_attempt_at)
  WHERE status IN ('pending', 'failed');
