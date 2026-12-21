import { RecordingJobsService } from './recording-jobs.service';

test('Deve registrar o que foi enfileirado, na ordem', async () => {
  const jobs = new RecordingJobsService();
  await jobs.enqueue('system.heartbeat', { scheduledFor: 'a' });
  await jobs.enqueue('system.heartbeat', { scheduledFor: 'b' }, { singletonKey: 'key' });
  expect(jobs.jobs).toEqual([
    { name: 'system.heartbeat', data: { scheduledFor: 'a' }, options: {} },
    { name: 'system.heartbeat', data: { scheduledFor: 'b' }, options: { singletonKey: 'key' } },
  ]);
});
