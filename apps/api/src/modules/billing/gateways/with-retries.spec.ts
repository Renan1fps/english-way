import { withRetries } from './with-retries';

describe('withRetries', () => {
  const wait = jest.fn(async () => {});

  beforeEach(() => wait.mockClear());

  test('Deve devolver o resultado sem esperar quando a chamada funciona', async () => {
    const call = jest.fn().mockResolvedValue('ok');
    await expect(withRetries(call, wait)).resolves.toBe('ok');
    expect(call).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  test('Deve tentar de novo com espera exponencial até funcionar', async () => {
    const call = jest
      .fn()
      .mockRejectedValueOnce(new Error('a'))
      .mockRejectedValueOnce(new Error('b'))
      .mockRejectedValueOnce(new Error('c'))
      .mockResolvedValue('ok');
    await expect(withRetries(call, wait)).resolves.toBe('ok');
    expect(wait.mock.calls).toEqual([[200], [400], [800]]);
  });

  test('Não deve tentar mais que três vezes além da primeira', async () => {
    const call = jest.fn().mockRejectedValue(new Error('fora do ar'));
    await expect(withRetries(call, wait)).rejects.toThrow('fora do ar');
    expect(call).toHaveBeenCalledTimes(4);
  });
});
