import test from "node:test";
import assert from "node:assert/strict";

import { validateRecordingTitle } from "./recording-title.js";

test("recording title is trimmed and accepted up to 100 characters", () => {
  assert.deepEqual(validateRecordingTitle("  Revision class  "), { title: "Revision class" });
  assert.equal(validateRecordingTitle("x".repeat(100)).title.length, 100);
});

test("recording title rejects blank, oversized, and control-character input", () => {
  assert.equal(validateRecordingTitle("  ").error, "Enter a recording title.");
  assert.match(validateRecordingTitle("x".repeat(101)).error, /100 characters/);
  assert.match(validateRecordingTitle("unsafe\u0000title").error, /control characters/);
});
