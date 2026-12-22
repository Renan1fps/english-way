import { billablePeriods, monthInstants, previousMonth } from './billing-periods';

const CONTRACT = {
  id: 'contract',
  priceCents: 40000,
  billingDay: 5,
  startsOn: '2025-03-01',
  endsOn: null,
  studentName: 'Bruno',
};

describe('billablePeriods', () => {
  test('Não deve cobrar os meses encerrados antes do cadastro', () => {
    const periods = billablePeriods(CONTRACT, {
      today: '2027-01-20',
      registeredOn: '2027-01-15',
    });
    expect(periods).toEqual(['2027-01']);
  });

  test('Deve recuperar os meses perdidos desde o cadastro', () => {
    const periods = billablePeriods(CONTRACT, {
      today: '2027-03-01',
      registeredOn: '2027-01-15',
    });
    expect(periods).toEqual(['2027-01', '2027-02', '2027-03']);
  });
});

describe('Meses no fuso do professor', () => {
  test('Deve voltar ao ano anterior a partir de janeiro', () => {
    expect(previousMonth('2027-01-01')).toBe('2026-12');
  });

  test('Deve delimitar o mês pela meia-noite local', () => {
    expect(monthInstants('2027-01', 'America/Sao_Paulo')).toEqual({
      from: new Date('2027-01-01T03:00:00Z'),
      to: new Date('2027-02-01T03:00:00Z'),
    });
  });

  test('Não deve aceitar um fuso inválido', () => {
    expect(() => monthInstants('2027-01', 'Nope/Zone')).toThrow(RangeError);
  });
});
