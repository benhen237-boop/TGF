CREATE TABLE IF NOT EXISTS tgf_public_media_assets (
  id UUID PRIMARY KEY,
  storage_public_id TEXT NOT NULL UNIQUE,
  format TEXT NOT NULL,
  content_type TEXT NOT NULL,
  media_group TEXT NOT NULL,
  uploaded_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tgf_public_media_assets_format_check
    CHECK (format IN ('jpg', 'jpeg', 'png', 'webp')),
  CONSTRAINT tgf_public_media_assets_content_type_check
    CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT tgf_public_media_assets_group_check
    CHECK (media_group IN ('locations', 'flyers', 'board'))
);
