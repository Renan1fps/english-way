import { mock } from 'jest-mock-extended';
import { FixedClock } from '../../common/clock';
import type { AlertsService } from './alerts.service';
import { ServerErrorRate } from './server-error-rate';

const MINUTE_MS = 60_000;

function setup() {
  const alerts = mock<AlertsService>();
  const clock = new FixedClock();
  const rate = new ServerErrorRate(alerts, clock);
  const record = (status: number, times: number) => {
    for (let index = 0; index < times; index += 1) rate.record(status);
  };
  const advance = (minutes: number) =>
    clock.set(new Date(clock.now().getTime() + minutes * MINUTE_MS));
  return { alerts, record, advance };
}

test('Deve alertar uma vez por janela quando os 5xx passam de 2%', () => {
  const { alerts, record } = setup();
  record(200, 98);

  record(500, 10);

  expect(alerts.raise).toHaveBeenCalledTimes(1);
  expect(alerts.raise).toHaveBeenCalledWith('api-5xx-rate', expect.objectContaining({ failed: 3 }));
});

test('Não deve contar respostas de mais de 10 minutos atrás', () => {
  const { alerts, record, advance } = setup();
  record(500, 40);
  advance(10);

  record(500, 10);

  expect(alerts.raise).not.toHaveBeenCalled();
});
