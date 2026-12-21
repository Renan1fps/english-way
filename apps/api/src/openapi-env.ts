// The OpenAPI document needs no real configuration, but importing AppModule validates the
// environment. Fixed values also keep the exported document independent of the developer's .env.
Object.assign(process.env, {
  DATABASE_URL: 'postgresql://openapi:openapi@localhost:5432/openapi',
  DATABASE_DIRECT_URL: 'postgresql://openapi:openapi@localhost:5432/openapi',
  APP_URL: 'http://localhost:3001',
  API_URL: 'http://localhost:3000',
  SESSION_SECRET: 'openapi-export-placeholder-secret',
  ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
});
