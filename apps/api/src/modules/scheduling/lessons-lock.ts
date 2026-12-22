/** Serializes what checks or rewrites a teacher's lessons. */
export const lessonsLockKey = (teacherId: string) => `scheduling:lessons:${teacherId}`;
