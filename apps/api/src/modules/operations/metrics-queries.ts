/*
 * Product metrics, computed from the domain tables (TechSpec, Monitoring). $1 is the instant they
 * are computed at, so that a retry gives the same numbers for the same day.
 */
export const METRICS_QUERY = `
  WITH completed AS (
    SELECT l.starts_at + l.duration_min * interval '1 minute' AS ended_at,
           g.created_at AS logged_at
    FROM lessons l LEFT JOIN lesson_logs g ON g.lesson_id = l.id
    WHERE l.status = 'completed'
      AND l.starts_at >= $1::timestamptz - interval '30 days' AND l.starts_at < $1
  ),
  paid AS (
    SELECT paid_via FROM charges
    WHERE status = 'paid' AND paid_at >= $1::timestamptz - interval '30 days' AND paid_at < $1
  ),
  ended_trials AS (
    SELECT EXISTS (
             SELECT 1 FROM subscriptions s
             WHERE s.teacher_id = t.id AND s.gateway_subscription_id IS NOT NULL
           ) AS converted
    FROM teachers t WHERE t.trial_ends_at < $1
  )
  SELECT
    (SELECT count(*) FROM teachers t JOIN users u ON u.id = t.user_id
      WHERE u.last_seen_at >= $1::timestamptz - interval '7 days')::int
      AS "weeklyActiveTeachers",
    (SELECT count(*) FROM teachers WHERE subscription_status = 'active')::int AS "payingTeachers",
    (SELECT count(DISTINCT u.id) FROM students s JOIN users u ON u.id = s.user_id
      WHERE u.last_seen_at >= $1::timestamptz - interval '30 days')::int
      AS "monthlyActiveStudents",
    (SELECT count(DISTINCT user_id) FROM students)::int AS "studentsWithAccount",
    (SELECT count(*) FROM completed)::int AS "completedLessons",
    (SELECT count(logged_at) FROM completed)::int AS "loggedLessons",
    (SELECT percentile_cont(0.5) WITHIN GROUP (
       ORDER BY greatest(extract(epoch FROM logged_at - ended_at) / 60, 0))
     FROM completed WHERE logged_at IS NOT NULL) AS "medianMinutesToLog",
    (SELECT count(*) FROM paid)::int AS "paidCharges",
    (SELECT count(*) FROM paid WHERE paid_via = 'platform')::int AS "platformPaidCharges",
    (SELECT count(*) FROM ended_trials)::int AS "endedTrials",
    (SELECT count(*) FROM ended_trials WHERE converted)::int AS "convertedTrials"
`;
