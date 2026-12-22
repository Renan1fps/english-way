import { maskCpf, normalizeCpf } from './cpf';

test.each([
  ['529.982.247-25', '52998224725'],
  ['52998224725', '52998224725'],
  ['111.444.777-35', '11144477735'],
  [' 123 456 789 09 ', '12345678909'],
  ['100.000.001-08', '10000000108'],
])('Deve aceitar o CPF "%s"', (input, expected) => {
  expect(normalizeCpf(input)).toBe(expected);
});

test.each([
  '',
  '529.982.247-24',
  '529.982.247-35',
  '111.111.111-11',
  '000.000.000-00',
  '5299822472',
  '529982247250',
  '529a982247-25',
])('Não deve aceitar o CPF "%s"', (input) => {
  expect(normalizeCpf(input)).toBeNull();
});

test('Deve mostrar apenas os dois últimos dígitos', () => {
  expect(maskCpf('52998224725')).toBe('***.***.***-25');
});
