import test from "node:test";
import assert from "node:assert/strict";

import {
  sortDailyAnswerSubmissions,
  summarizeDailyAnswerStudents,
} from "./daily-answer-reviews.js";

test("waiting submissions sort before approved submissions and newest first", () => {
  const sorted = sortDailyAnswerSubmissions([
    { reviewStatus: "approved", submittedAt: "2026-12-06T12:00:00Z" },
    { reviewStatus: "submitted", submittedAt: "2026-12-05T12:00:00Z" },
    { reviewStatus: "submitted", submittedAt: "2026-12-06T10:00:00Z" },
  ]);
  assert.deepEqual(sorted.map((item) => item.submittedAt), [
    "2026-12-06T10:00:00Z",
    "2026-12-05T12:00:00Z",
    "2026-12-06T12:00:00Z",
  ]);
});

test("student summary counts waiting approved and changes statuses", () => {
  const summary = summarizeDailyAnswerStudents([
    { learnerId: "1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "submitted" },
    { learnerId: "1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "approved" },
    { learnerId: "1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "changes_requested" },
  ]);
  assert.deepEqual(summary, [{
    learnerId: "1",
    learnerName: "Student One",
    learnerPhotoUrl: undefined,
    waiting: 1,
    approved: 1,
    changesRequested: 1,
  }]);
});
