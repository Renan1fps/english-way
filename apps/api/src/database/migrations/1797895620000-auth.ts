import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['users', 'sessions', 'auth_tokens'];

const BASE_COLUMNS = `
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
`;

export class Auth1797895620000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        ${BASE_COLUMNS},
        email citext NOT NULL,
        password_hash text,
        google_sub text,
        name text NOT NULL,
        email_verified_at timestamptz,
        last_seen_at timestamptz,
        CONSTRAINT users_pkey PRIMARY KEY (id),
        CONSTRAINT users_email_key UNIQUE (email),
        CONSTRAINT users_google_sub_key UNIQUE (google_sub)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE sessions (
        ${BASE_COLUMNS},
        user_id uuid NOT NULL,
        token_hash text NOT NULL,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        user_agent text,
        ip inet,
        CONSTRAINT sessions_pkey PRIMARY KEY (id),
        CONSTRAINT sessions_token_hash_key UNIQUE (token_hash),
        CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query('CREATE INDEX sessions_user_id_idx ON sessions (user_id)');
    await queryRunner.query(`
      CREATE TABLE auth_tokens (
        ${BASE_COLUMNS},
        user_id uuid,
        kind text NOT NULL,
        token_hash text NOT NULL,
        student_id uuid,
        expires_at timestamptz NOT NULL,
        used_at timestamptz,
        CONSTRAINT auth_tokens_pkey PRIMARY KEY (id),
        CONSTRAINT auth_tokens_token_hash_key UNIQUE (token_hash),
        CONSTRAINT auth_tokens_kind_check
          CHECK (kind IN ('invite', 'password_reset', 'email_verify')),
        CONSTRAINT auth_tokens_user_id_fkey FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE CASCADE
      )
    `);
    for (const table of TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION set_updated_at()
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE auth_tokens');
    await queryRunner.query('DROP TABLE sessions');
    await queryRunner.query('DROP TABLE users');
  }
}
