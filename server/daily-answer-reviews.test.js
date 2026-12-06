import test from "node:test";
import assert from "node:assert/strict";

import {
  mapDailyAnswerSubmissionRow,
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
    { learnerId: "1", programmeId: "course-1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "submitted" },
    { learnerId: "1", programmeId: "course-1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "approved" },
    { learnerId: "1", programmeId: "course-1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "changes_requested" },
  ]);
  assert.deepEqual(summary, [{
    learnerId: "1",
    programmeId: "course-1",
    learnerName: "Student One",
    learnerPhotoUrl: "",
    learnerDeleted: false,
    waiting: 1,
    approved: 1,
    changesRequested: 1,
  }]);
});

test("daily answer response retains learner identity and lesson details without private fields", () => {
  const submission = mapDailyAnswerSubmissionRow({
    id: "answer-1",
    module_id: "module-1",
    module_title: "Foundations",
    position: 1,
    programme_id: "course-1",
    programme_title: "Software Engineering",
    learner_id: "student-1",
    learner_name: "Student One",
    learner_photo: "/profile/photo",
    learner_deleted: false,
    week_number: 1,
    day_number: 1,
    submission_number: 1,
    response_text: "A clear answer to the question.",
    review_status: "submitted",
    teacher_feedback: "",
    submitted_at: "2026-12-06T12:00:00Z",
    lesson_content: "Day 1 | Explain the design.",
    email: "private@example.test",
    phone: "private",
  });
  assert.equal(submission.learnerId, "student-1");
  assert.equal(submission.learnerName, "Student One");
  assert.equal(submission.learnerPhotoUrl, "/profile/photo");
  assert.equal(submission.lessonContent, "Day 1 | Explain the design.");
  assert.equal(submission.responseText, "A clear answer to the question.");
  assert.equal("email" in submission, false);
  assert.equal("phone" in submission, false);
});

test("student summaries remain separate per course and badge totals match listed waiting answers", () => {
  const submissions = [
    { learnerId: "student-1", programmeId: "course-1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "submitted" },
    { learnerId: "student-2", programmeId: "course-2", learnerName: "Student Two", learnerDeleted: false, reviewStatus: "submitted" },
    { learnerId: "student-1", programmeId: "course-1", learnerName: "Student One", learnerDeleted: false, reviewStatus: "approved" },
  ];
  const students = summarizeDailyAnswerStudents(submissions);
  assert.equal(students.length, 2);
  assert.equal(students.reduce((count, student) => count + student.waiting, 0), 2);
  assert.deepEqual(students.map((student) => student.programmeId), ["course-1", "course-2"]);
});

test("deleted learners are identified as former students and their profile photo is hidden", () => {
  const submission = mapDailyAnswerSubmissionRow({
    learner_id: "former-1",
    learner_name: "Anonymized account",
    learner_photo: "/private/photo",
    learner_deleted: true,
  });
  assert.equal(submission.learnerName, "Former student");
  assert.equal(submission.learnerPhotoUrl, "");
  assert.equal(submission.learnerDeleted, true);
});

test("placeholder account values are never presented as student details", () => {
  const submission = mapDailyAnswerSubmissionRow({
    learner_id: "student-2",
    learner_name: "Deleted account",
    learner_photo: "null",
    learner_deleted: false,
  });
  assert.equal(submission.learnerName, "Student");
  assert.equal(submission.learnerPhotoUrl, "");
});
