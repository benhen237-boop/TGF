import test from "node:test";
import assert from "node:assert/strict";
import {
  COURSE_UPLOAD_LIMITS,
  courseUploadDisplayFilename,
  getCourseUploadConfiguration,
  planCourseUploadChunk,
  validateCourseUploadHeader,
  validateCourseUploadMetadata,
} from "./course-upload-validation.js";

test("course upload limits and accepted types are served from one configuration", () => {
  const config = getCourseUploadConfiguration();
  assert.deepEqual(config.limits, {
    document: COURSE_UPLOAD_LIMITS.documentBytes,
    image: COURSE_UPLOAD_LIMITS.imageBytes,
    video: COURSE_UPLOAD_LIMITS.videoBytes,
  });
  assert.deepEqual(config.types.map((type) => type.extension), [
    ".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".webp", ".mp4", ".mov", ".webm",
  ]);
});

test("accepts supported document, image, and video metadata at the size limits", () => {
  for (const [filename, contentType, fileSize] of [
    ["course.pdf", "application/pdf", COURSE_UPLOAD_LIMITS.documentBytes],
    ["photo.jpg", "image/jpeg", COURSE_UPLOAD_LIMITS.imageBytes],
    ["photo.webp", "image/webp", COURSE_UPLOAD_LIMITS.imageBytes],
    ["lesson.mp4", "video/mp4", COURSE_UPLOAD_LIMITS.videoBytes],
  ]) {
    assert.ok(validateCourseUploadMetadata({ filename, contentType, fileSize }).upload);
  }
});

test("rejects mismatched declarations and files over the per-type limit", () => {
  assert.match(
    validateCourseUploadMetadata({
      filename: "payload.exe",
      contentType: "application/pdf",
      fileSize: 10,
    }).error,
    /Choose a PDF/,
  );
  assert.match(
    validateCourseUploadMetadata({
      filename: "large.png",
      contentType: "image/png",
      fileSize: COURSE_UPLOAD_LIMITS.imageBytes + 1,
    }).error,
    /Images can be up to 10 MB/,
  );
});

test("rejects a renamed executable using its file signature", () => {
  const upload = validateCourseUploadMetadata({
    filename: "setup.exe.pdf",
    contentType: "application/pdf",
    fileSize: 64,
  }).upload;
  assert.equal(validateCourseUploadHeader(upload, Buffer.from("MZ executable")), false);
  assert.equal(validateCourseUploadHeader(upload, Buffer.from("%PDF-1.7")), true);
});

test("course source filenames use the teacher-selected title", () => {
  assert.equal(courseUploadDisplayFilename("  Lesson 1 / Intro  ", "mp4"), "Lesson 1 Intro.mp4");
});

test("assembles a 50 MiB upload into bounded browser requests and storage ranges", () => {
  const fileSize = 50 * 1024 * 1024;
  const file = Buffer.alloc(fileSize, 0x41);
  let nextOffset = 0;
  let storageOffset = 0;
  let pendingChunk = Buffer.alloc(0);
  const storageRanges = [];
  while (nextOffset < fileSize) {
    const incomingChunk = file.subarray(
      nextOffset,
      Math.min(nextOffset + COURSE_UPLOAD_LIMITS.browserChunkBytes, fileSize),
    );
    assert.ok(incomingChunk.length <= COURSE_UPLOAD_LIMITS.browserChunkBytes);
    const plan = planCourseUploadChunk({
      pendingChunk,
      incomingChunk,
      nextOffset,
      storageOffset,
      fileSize,
    });
    if (plan.rangeBytes.length) storageRanges.push(plan.rangeBytes.length);
    nextOffset = plan.receivedOffset;
    storageOffset = plan.nextStorageOffset;
    pendingChunk = plan.pendingChunk;
  }

  assert.equal(nextOffset, fileSize);
  assert.equal(storageOffset, fileSize);
  assert.deepEqual(
    storageRanges.slice(0, -1),
    Array(Math.floor((fileSize - 1) / COURSE_UPLOAD_LIMITS.storageChunkBytes))
      .fill(COURSE_UPLOAD_LIMITS.storageChunkBytes),
  );
  assert.ok(storageRanges[storageRanges.length - 1] > 0);
  assert.ok(storageRanges[storageRanges.length - 1] <= COURSE_UPLOAD_LIMITS.storageChunkBytes);
  assert.equal(pendingChunk.length, 0);
});
