import { describe, expect, test } from 'vitest';
import { normalizePhone } from '../../../api/src/common/phone';
import { normalizeCpf } from '../../../api/src/modules/students/domain/cpf';
import { isCpf, isPhone } from './validation';

describe('Regras espelhadas da API', () => {
  test.each([
    '(11) 98765-4321',
    '11987654321',
    '011987654321',
    '+55 11 98765-4321',
    '5511987654321',
    '1133334444',
    '+351 912 345 678',
    '987654321',
    '+55 123',
    '11 1987-65432',
    'telefone',
  ])('Deve aceitar o telefone %s só quando a API aceita', (value) => {
    expect(isPhone(value)).toBe(normalizePhone(value) !== null);
  });

  test.each(['529.982.247-25', '52998224725', '529.982.247-26', '111.111.111-11', '123'])(
    'Deve aceitar o CPF %s só quando a API aceita',
    (value) => {
      expect(isCpf(value)).toBe(normalizeCpf(value) !== null);
    },
  );
});
