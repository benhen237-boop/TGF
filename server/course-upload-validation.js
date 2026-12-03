import path from "node:path";
import { getPrivateFileType } from "./private-file-validation.js";

export const COURSE_UPLOAD_LIMITS = Object.freeze({
  documentBytes: 10 * 1024 * 1024,
  imageBytes: 10 * 1024 * 1024,
  videoBytes: 100 * 1024 * 1024,
  browserChunkBytes: 3 * 1024 * 1024,
  storageChunkBytes: 6 * 1024 * 1024,
  sessionLifetimeHours: 24,
});

const COURSE_UPLOAD_TYPES = Object.freeze({
  ".pdf": { kind: "document", contentType: "application/pdf", format: "pdf" },
  ".doc": { kind: "document", contentType: "application/msword", format: "doc" },
  ".docx": {
    kind: "document",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    format: "docx",
  },
  ".jpg": { kind: "image", contentType: "image/jpeg", format: "jpg" },
  ".jpeg": { kind: "image", contentType: "image/jpeg", format: "jpg" },
  ".png": { kind: "image", contentType: "image/png", format: "png" },
  ".webp": { kind: "image", contentType: "image/webp", format: "webp" },
  ".mp4": { kind: "video", contentType: "video/mp4", format: "mp4" },
  ".mov": { kind: "video", contentType: "video/quicktime", format: "mov" },
  ".webm": { kind: "video", contentType: "video/webm", format: "webm" },
});

const MAX_BYTES_BY_KIND = Object.freeze({
  document: COURSE_UPLOAD_LIMITS.documentBytes,
  image: COURSE_UPLOAD_LIMITS.imageBytes,
  video: COURSE_UPLOAD_LIMITS.videoBytes,
});

export function getCourseUploadConfiguration() {
  return {
    limits: { ...MAX_BYTES_BY_KIND },
    browserChunkBytes: COURSE_UPLOAD_LIMITS.browserChunkBytes,
    types: Object.entries(COURSE_UPLOAD_TYPES).map(([extension, type]) => ({
      extension,
      contentType: type.contentType,
      kind: type.kind,
    })),
  };
}

export function validateCourseUploadMetadata({ filename, contentType, fileSize }) {
  const sourceName = typeof filename === "string" ? filename.replace(/\\/g, "/").split("/").pop() : "";
  const extension = path.extname(sourceName).toLowerCase();
  const expected = COURSE_UPLOAD_TYPES[extension];
  if (!expected || expected.contentType !== contentType) {
    return { error: "Choose a PDF, DOC, DOCX, JPG, JPEG, PNG, WebP, MP4, MOV or WebM file." };
  }
  const maxBytes = MAX_BYTES_BY_KIND[expected.kind];
  if (!Number.isSafeInteger(fileSize) || fileSize < 1) {
    return { error: "The selected file is empty or invalid." };
  }
  if (fileSize > maxBytes) {
    return {
      error: expected.kind === "video"
        ? "This file is too large. Videos can be up to 100 MB."
        : expected.kind === "image"
          ? "This file is too large. Images can be up to 10 MB."
          : "This file is too large. Documents can be up to 10 MB.",
    };
  }
  const basename = path.basename(sourceName).replace(/[\u0000-\u001f\u007f]/g, "").trim();
  const stem = basename.slice(0, -extension.length).trim() || "course-content";
  return {
    upload: {
      extension,
      kind: expected.kind,
      contentType: expected.contentType,
      format: expected.format,
      filename: `${stem.slice(0, 180)}${extension}`,
      fileSize,
    },
  };
}

export function validateCourseUploadHeader(upload, header) {
  const detected = getPrivateFileType(
    upload.extension,
    upload.contentType,
    header,
    true,
  );
  return detected?.format === upload.format;
}

export function planCourseUploadChunk({
  pendingChunk,
  incomingChunk,
  nextOffset,
  storageOffset,
  fileSize,
}) {
  const combined = Buffer.concat([pendingChunk, incomingChunk]);
  const receivedOffset = nextOffset + incomingChunk.length;
  const isFinal = receivedOffset === fileSize;
  const oneShot = isFinal && storageOffset === 0;
  let rangeBytes = Buffer.alloc(0);
  let rangeStart = storageOffset;
  let nextStorageOffset = storageOffset;
  let nextPendingChunk = combined;
  if (isFinal && !oneShot) {
    rangeBytes = combined;
    nextStorageOffset = fileSize;
    nextPendingChunk = Buffer.alloc(0);
  } else if (!isFinal && combined.length >= COURSE_UPLOAD_LIMITS.storageChunkBytes) {
    rangeBytes = combined.subarray(0, COURSE_UPLOAD_LIMITS.storageChunkBytes);
    nextStorageOffset += rangeBytes.length;
    nextPendingChunk = combined.subarray(rangeBytes.length);
  }
  return {
    combined,
    receivedOffset,
    isFinal,
    oneShot,
    rangeBytes,
    rangeStart,
    nextStorageOffset,
    pendingChunk: nextPendingChunk,
  };
}

export function courseUploadDisplayFilename(title, format) {
  const safeTitle = String(title || "")
    .replace(/[\u0000-\u001f\u007f/\\:"<>|?*]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "Course content";
  return `${safeTitle}.${format}`;
}
