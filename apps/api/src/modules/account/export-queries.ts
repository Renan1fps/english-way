/*
 * A data subject export is a read across every context, so it is written as SQL here instead of
 * asking each module for a method. Secrets (hashes, tokens, encrypted credentials) are left out.
 */
export type ExportQueries = Record<string, string>;

export const USER_QUERIES: ExportQueries = {
  user: `SELECT id, email, name, email_verified_at, last_seen_at, created_at,
                google_sub IS NOT NULL AS signs_in_with_google
         FROM users WHERE id = $1`,
  sessions: `SELECT created_at, expires_at, revoked_at, user_agent, ip
             FROM sessions WHERE user_id = $1 ORDER BY created_at`,
};

const teacherTable = (table: string, without = '') =>
  `SELECT to_jsonb(t)${without} AS row FROM ${table} t
   WHERE teacher_id = $1 ORDER BY created_at, id`;

/** `$1` is the teacher id. Each row comes wrapped in `row`. */
export const TEACHER_QUERIES: ExportQueries = {
  profile: 'SELECT to_jsonb(t) AS row FROM teachers t WHERE id = $1',
  students: teacherTable('students', " - 'tax_id_encrypted' - 'user_id'"),
  levelHistory: teacherTable('level_history'),
  policies: teacherTable('policies'),
  availability: teacherTable('availability_windows'),
  contracts: teacherTable('contracts'),
  contractPauses: teacherTable('contract_pauses'),
  creditEntries: teacherTable('credit_entries'),
  lessons: teacherTable('lessons'),
  lessonLogs: teacherTable('lesson_logs'),
  lessonLogItems: teacherTable('log_items'),
  makeupCredits: teacherTable('makeup_credits'),
  materials: teacherTable('materials'),
  charges: teacherTable('charges'),
  subscription: teacherTable('subscriptions'),
  paymentAccounts: teacherTable('teacher_payment_accounts', " - 'credentials_encrypted'"),
  calendar: teacherTable('calendar_connections', " - 'refresh_token_encrypted'"),
};

/**
 * `$1` is the id of one of the user's student records. Only what the teacher shares with the
 * student: private notes and unshared items stay out, as in the student area.
 */
export const ENROLLMENT_QUERIES: ExportQueries = {
  lessons: `SELECT id, starts_at, duration_min, status, is_makeup, cancel_reason
            FROM lessons WHERE student_id = $1 ORDER BY starts_at`,
  lessonLogs: `SELECT lesson_id, topic, notes_shared,
                      CASE WHEN homework_shared THEN homework END AS homework
               FROM lesson_logs WHERE student_id = $1 ORDER BY created_at`,
  lessonLogItems: `SELECT l.lesson_id, i.kind, i.content, i.correction
                   FROM log_items i JOIN lesson_logs l ON l.id = i.lesson_log_id
                   WHERE i.student_id = $1 AND i.shared ORDER BY l.created_at, i.position`,
  levelHistory: `SELECT cefr_level, assessed_on FROM level_history
                 WHERE student_id = $1 ORDER BY assessed_on`,
  materials: `SELECT kind, title, url, created_at FROM materials
              WHERE student_id = $1 AND status = 'ready' ORDER BY created_at`,
  charges: `SELECT amount_cents, due_on, status, paid_at, paid_via, description
            FROM charges WHERE student_id = $1 ORDER BY due_on`,
  makeupCredits: `SELECT month_key, expires_at, used_by_lesson_id FROM makeup_credits
                  WHERE student_id = $1 ORDER BY created_at`,
};
