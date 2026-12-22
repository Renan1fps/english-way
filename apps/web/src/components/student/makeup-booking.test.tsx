import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { apiResult } from '@/test/api';
import { renderWithQuery } from '@/test/render';
import { MakeupBooking } from './makeup-booking';

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ api: { GET: mocks.GET, POST: mocks.POST } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const SLOTS = [
  { startsAt: '2027-01-14T17:00:00Z', durationMin: 60 },
  { startsAt: '2027-01-15T12:00:00Z', durationMin: 60 },
];
const MAKEUP = { id: 'm1', expiresAt: '2027-02-10T12:00:00Z', grantedBy: 'policy' as const };

const renderBooking = (makeups = [{ ...MAKEUP, sourceLessonStartsAt: null }]) =>
  renderWithQuery(<MakeupBooking studentId="s1" timeZone="America/Sao_Paulo" makeups={makeups} />);

const chooseFirstSlot = async () => {
  await userEvent.click(await screen.findByRole('button', { name: '14:00' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Marcar reposição' }));
};

describe('Reposições', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-10T12:00:00Z'), toFake: ['Date'] });
    mocks.GET.mockResolvedValue(apiResult(SLOTS));
  });
  afterEach(() => vi.useRealTimers());

  test('Deve buscar duas semanas a partir de hoje e mostrar os horários do dia escolhido', async () => {
    renderBooking();

    await userEvent.click(await screen.findByRole('button', { name: /15 de jan/ }));

    expect(screen.getByRole('button', { name: '09:00' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '14:00' })).not.toBeInTheDocument();
    expect(mocks.GET).toHaveBeenCalledWith('/student/enrollments/{sid}/makeup-slots', {
      params: { path: { sid: 's1' }, query: { from: '2027-01-10', to: '2027-01-23' } },
    });
  });

  test('Deve marcar a reposição depois da confirmação', async () => {
    mocks.POST.mockResolvedValue(apiResult({ lesson: { startsAt: SLOTS[0]!.startsAt } }, 201));
    renderBooking();

    await chooseFirstSlot();

    expect(await screen.findByRole('status')).toHaveTextContent('Reposição marcada');
    expect(mocks.POST).toHaveBeenCalledWith('/student/enrollments/{sid}/makeups', {
      params: { path: { sid: 's1' } },
      body: { startsAt: SLOTS[0]!.startsAt },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  test.each([
    ['SLOT_UNAVAILABLE', 409, 'Alguém marcou este horário primeiro'],
    ['POLICY_MAKEUP_EXPIRED', 422, 'Sua reposição vence antes deste horário'],
    ['POLICY_MAKEUP_NONE', 422, 'Você não tem reposição em aberto'],
  ])('Deve explicar a recusa %s e buscar os horários de novo', async (code, status, message) => {
    mocks.POST.mockResolvedValue(apiResult({ code }, status));
    renderBooking();

    await chooseFirstSlot();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    await vi.waitFor(() => expect(mocks.GET).toHaveBeenCalledTimes(2));
  });

  test('Não deve buscar datas passadas nem mostrar horários sem reposição', () => {
    renderBooking([]);

    expect(screen.getByText(/a reposição aparece aqui/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Escolha o horário' })).not.toBeInTheDocument();
  });
});
