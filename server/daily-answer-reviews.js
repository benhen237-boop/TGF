export function sortDailyAnswerSubmissions(submissions) {
  const statusRank = {
    submitted: 0,
    changes_requested: 1,
    approved: 2,
    superseded: 3,
  };
  return [...submissions].sort((left, right) => {
    const rankDifference =
      (statusRank[left.reviewStatus] ?? 3) - (statusRank[right.reviewStatus] ?? 3);
    if (rankDifference) return rankDifference;
    return new Date(right.submittedAt || 0).getTime() -
      new Date(left.submittedAt || 0).getTime();
  });
}

export function mapDailyAnswerSubmissionRow(row) {
  const learnerDeleted = Boolean(row.learner_deleted);
  const rawLearnerName = String(row.learner_name || "").trim();
  const learnerName = learnerDeleted
    ? "Former student"
    : ["undefined", "null", "deleted account"].includes(rawLearnerName.toLowerCase())
      ? "Student"
      : rawLearnerName || "Student";
  const learnerPhoto = String(row.learner_photo || "").trim();
  return {
    id: row.id,
    moduleId: row.module_id,
    moduleTitle: row.module_title,
    modulePosition: row.position,
    programmeId: row.programme_id,
    programmeTitle: row.programme_title,
    learnerId: row.learner_id,
    learnerName,
    learnerPhotoUrl: learnerDeleted ||
      ["undefined", "null"].includes(learnerPhoto.toLowerCase()) ? "" : learnerPhoto,
    learnerDeleted,
    weekNumber: row.week_number,
    dayNumber: row.day_number,
    submissionNumber: row.submission_number,
    responseText: row.response_text,
    reviewStatus: row.review_status,
    teacherFeedback: row.teacher_feedback,
    submittedAt: row.submitted_at,
    lessonContent: row.lesson_content || "",
  };
}

export function summarizeDailyAnswerStudents(submissions) {
  const students = new Map();
  for (const submission of submissions) {
    if (!submission.learnerId) continue;
    const key = `${submission.programmeId || ""}:${submission.learnerId}`;
    if (!students.has(key)) {
      students.set(key, {
        learnerId: submission.learnerId,
        programmeId: submission.programmeId,
        learnerName: submission.learnerDeleted
          ? "Former student"
          : submission.learnerName || "Student",
        learnerPhotoUrl: submission.learnerDeleted ? "" : submission.learnerPhotoUrl || "",
        learnerDeleted: Boolean(submission.learnerDeleted),
        waiting: 0,
        approved: 0,
        changesRequested: 0,
      });
    }
    const student = students.get(key);
    if (submission.reviewStatus === "submitted") student.waiting += 1;
    if (submission.reviewStatus === "approved") student.approved += 1;
    if (submission.reviewStatus === "changes_requested") student.changesRequested += 1;
  }
  return [...students.values()];
}
