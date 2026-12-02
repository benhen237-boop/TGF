const MEDIA_ID = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";

export function isPublicMediaReference(value) {
  return typeof value === "string" &&
    new RegExp(`^/api/public/media/(?:${MEDIA_ID}|legacy/[a-f0-9]{64})$`, "i").test(value);
}
