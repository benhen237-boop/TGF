export async function getCourseTrashImpact(pool, courseId) {
  const result = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM tgf_enrollments WHERE programme_id = $1) AS learner_count,
       (SELECT COUNT(*)::int
        FROM tgf_payment_submissions submission
        JOIN tgf_enrollments enrollment ON enrollment.id = submission.enrollment_id
        WHERE enrollment.programme_id = $1) AS payment_count`,
    [courseId],
  );
  const row = result.rows[0] || {};
  return {
    learnerCount: Number(row.learner_count || 0),
    paymentCount: Number(row.payment_count || 0),
  };
}

export async function assertCourseCanBePurged(pool, courseId) {
  const impact = await getCourseTrashImpact(pool, courseId);
  if (impact.learnerCount > 0 || impact.paymentCount > 0) {
    throw new Error(
      `Permanent deletion is blocked because this course keeps ${impact.learnerCount} learner record(s) and ${impact.paymentCount} payment record(s). Restore or retain the course to preserve its history.`,
    );
  }
  return impact;
}
