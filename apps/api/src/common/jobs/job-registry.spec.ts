import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { mock } from 'jest-mock-extended';
import { jobContext } from './job-context';
import { JobHandler } from './job-handler.decorator';
import { JobRegistry } from './job-registry';

class Beats {
  readonly running: unknown[] = [];

  @JobHandler('system.heartbeat', { cron: '0 * * * *' })
  beat(): void {
    this.running.push(jobContext.getStore());
  }

  helper(): void {}
}

function registryOf(...instances: unknown[]): JobRegistry {
  const discovery = mock<DiscoveryService>();
  const wrappers = instances.map((instance) => ({ instance }));
  discovery.getProviders.mockReturnValue(wrappers as ReturnType<DiscoveryService['getProviders']>);
  return new JobRegistry(discovery, new MetadataScanner(), new Reflector());
}

test('Deve registrar o método decorado com os valores padrão', () => {
  const beats = new Beats();
  const [job, ...others] = registryOf(beats, beats, null, 'value').all();
  expect(others).toEqual([]);
  expect(job).toMatchObject({
    name: 'system.heartbeat',
    retryLimit: 3,
    retryBackoff: true,
    cron: '0 * * * *',
    tz: 'America/Sao_Paulo',
  });
});

test('Deve executar o handler informando o job em andamento', async () => {
  const beats = new Beats();
  await registryOf(beats).run('system.heartbeat', { scheduledFor: '2027-01-15T12:00:00.000Z' });
  expect(beats.running).toEqual(['system.heartbeat']);
});

test('Não deve aceitar dois handlers para o mesmo job', () => {
  expect(() => registryOf(new Beats(), new Beats()).all()).toThrow('more than one handler');
});

test('Não deve executar um job sem handler', async () => {
  const run = registryOf().run('system.heartbeat', { scheduledFor: '' });
  await expect(run).rejects.toThrow('has no handler');
});

test('Não deve aceitar um handler com dados de outro tipo', () => {
  class Wrong {
    // @ts-expect-error the data of system.heartbeat is a CronPayload
    @JobHandler('system.heartbeat')
    beat({ chargeId }: { chargeId: string }): string {
      return chargeId;
    }
  }
  expect(Wrong).toBeDefined();
});
