import { Client } from 'pg';

const LIST_TABLES = `
  SELECT format('%I.%I', schemaname, tablename) AS name
  FROM pg_tables
  WHERE schemaname = 'public' AND tablename <> 'migrations'
`;

/** Empties every application table. Other schemas (the job queue's) are left alone. */
export async function truncateAll(): Promise<void> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ name: string }>(LIST_TABLES);
    if (rows.length === 0) return;
    const tables = rows.map((row) => row.name).join(', ');
    await client.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
  } finally {
    await client.end();
  }
}
