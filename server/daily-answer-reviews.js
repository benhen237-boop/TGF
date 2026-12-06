export function sortDailyAnswerSubmissions(submissions) {
  const statusRank = {
    submitted: 0,
    changes_requested: 1,
    approved: 2,
  };
  return [...submissions].sort((left, right) => {
    const rankDifference =
      (statusRank[left.reviewStatus] ?? 3) - (statusRank[right.reviewStatus] ?? 3);
    if (rankDifference) return rankDifference;
    return new Date(right.submittedAt || 0).getTime() -
      new Date(left.submittedAt || 0).getTime();
  });
}

export function summarizeDailyAnswerStudents(submissions) {
  const students = new Map();
  for (const submission of submissions) {
    if (!submission.learnerId || submission.learnerDeleted) continue;
    if (!students.has(submission.learnerId)) {
      students.set(submission.learnerId, {
        learnerId: submission.learnerId,
        learnerName: submission.learnerName,
        learnerPhotoUrl: submission.learnerPhotoUrl,
        waiting: 0,
        approved: 0,
        changesRequested: 0,
      });
    }
    const student = students.get(submission.learnerId);
    if (submission.reviewStatus === "submitted") student.waiting += 1;
    if (submission.reviewStatus === "approved") student.approved += 1;
    if (submission.reviewStatus === "changes_requested") student.changesRequested += 1;
  }
  return [...students.values()];
}
