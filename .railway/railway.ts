// Optional: Railway Infrastructure as Code for the services in DEPLOY.md. Variables stay in the
// dashboard (deploy/*.env.example), so no secret is ever read from or written by this file.
// Always read `railway config plan` before `railway config apply`: apply can delete resources.
import { defineRailway, github, postgres, project, service } from 'railway/iac';

const REPOSITORY = 'Renan1fps/english-way';
// US East (Virginia): Railway has no South American region.
const REGION = 'us-east4-eqdc4a';

export default defineRailway(({ environment }) => {
  // One replica each: the API counts its rate limits in memory.
  const shared = {
    source: github(REPOSITORY, { branch: environment === 'dev' ? 'dev' : 'main' }),
    build: {
      builder: 'DOCKERFILE' as const,
      dockerfilePath: 'apps/api/Dockerfile',
      watchPatterns: ['apps/api/**', 'package.json', 'package-lock.json', 'tsconfig.base.json'],
    },
    replicas: { [REGION]: 1 },
  };

  const database = postgres('Postgres', { region: REGION });

  const api = service('api', {
    ...shared,
    start: 'node dist/main.js',
    preDeploy:
      'node /app/node_modules/typeorm/cli.js -d /app/apps/api/dist/database/data-source.js migration:run',
    healthcheck: '/api/v1/health',
  });

  const worker = service('worker', { ...shared, start: 'node dist/worker.js' });

  return project('teacherhub', {
    environments: ['production', 'dev'],
    variables: { managed: false },
    resources: [database, api, worker],
  });
});
