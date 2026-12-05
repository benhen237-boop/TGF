export const ATTENDANCE_MINIMUM_PRESENCE_PERCENT = 50;
export const ATTENDANCE_WEEK_START_ISO_DAY = 1;

export function calculateAttendancePercent(classesAttended, classesHeld) {
  return classesHeld ? (classesAttended * 100) / classesHeld : 0;
}

/** @param {string | null} [programmeId=null] */
export async function listWeeklyLiveAttendance(pool, account, programmeId = null) {
  const weekShiftDays = (8 - ATTENDANCE_WEEK_START_ISO_DAY) % 7;
  const accountId = account.role === "administrator" ? null : account.id;
  const result = await pool.query(
    `WITH live_classes AS (
       SELECT session.id, session.programme_id, session.teacher_id, session.class_date,
              (date_trunc('week', session.class_date::timestamp +
                INTERVAL '${weekShiftDays} days') - INTERVAL '${weekShiftDays} days')::date AS week_start,
              GREATEST(0, FLOOR(EXTRACT(EPOCH FROM
                (COALESCE(session.ended_at, NOW()) - session.started_at)))::integer) AS duration_seconds
       FROM tgf_live_sessions session
       WHERE session.started_at IS NOT NULL
         AND session.class_status <> 'cancelled'
     )
     SELECT programme.id AS programme_id, programme.title AS programme_title,
            class.teacher_id, teacher.full_name AS teacher_name,
            student.id AS student_id, student.full_name AS student_name,
            class.week_start,
            COUNT(*)::integer AS classes_held,
            COUNT(*) FILTER (
              WHERE COALESCE(attendance.total_seconds, 0) +
                CASE WHEN attendance.current_joined_at IS NOT NULL
                  THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM
                    (NOW() - attendance.current_joined_at)))::integer)
                  ELSE 0
                END >= CEIL(class.duration_seconds * ${ATTENDANCE_MINIMUM_PRESENCE_PERCENT} / 100.0)
            )::integer AS classes_attended
     FROM live_classes class
     JOIN tgf_programmes programme ON programme.id = class.programme_id
     JOIN tgf_users teacher ON teacher.id = class.teacher_id
     JOIN tgf_enrollments enrollment ON enrollment.programme_id = class.programme_id
       AND enrollment.approval_status = 'approved'
     JOIN tgf_users student ON student.id = enrollment.user_id
       AND student.role = 'learner' AND student.account_status = 'active'
       AND student.is_frozen = FALSE
     LEFT JOIN tgf_live_session_attendance attendance
       ON attendance.session_id = class.id AND attendance.user_id = student.id
     WHERE ($3::uuid IS NULL OR class.programme_id = $3)
       AND ($1 <> 'teacher' OR EXISTS (
         SELECT 1 FROM tgf_programme_teachers assigned
         WHERE assigned.teacher_id = $2 AND assigned.programme_id = class.programme_id
       ))
       AND ($1 = 'administrator' OR
       ($1 = 'teacher' AND class.teacher_id = $2) OR
       ($1 = 'learner' AND student.id = $2))
     GROUP BY programme.id, programme.title, class.teacher_id, teacher.full_name,
              student.id, student.full_name, class.week_start
     ORDER BY class.week_start DESC, programme.title, student.full_name
     LIMIT 5000`,
    [account.role, accountId, programmeId],
  );
  return result.rows.map((row) => {
    const classesHeld = Number(row.classes_held);
    const classesAttended = Number(row.classes_attended);
    return {
      programmeId: row.programme_id,
      programmeTitle: row.programme_title,
      teacherId: row.teacher_id,
      teacherName: row.teacher_name,
      studentId: row.student_id,
      studentName: row.student_name,
      weekStart: String(row.week_start).slice(0, 10),
      classesHeld,
      classesAttended,
      attendancePercent: calculateAttendancePercent(classesAttended, classesHeld),
    };
  });
}
