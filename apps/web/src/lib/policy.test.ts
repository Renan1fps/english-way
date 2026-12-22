import { describe, expect, test } from 'vitest';
import { explainPolicy } from '../../../api/src/modules/policies/domain/explain-policy';
import {
  choicesFor,
  PRESETS,
  ruleSentences,
  sentenceText,
  TEACHER_CANCEL_SENTENCE,
} from './policy';

const BASE = PRESETS[0]!.policy;

describe('Frases da política', () => {
  test.each([
    BASE,
    { ...BASE, cancellationNoticeHours: 0, lateCancelCountsAsGiven: false },
    { ...BASE, makeupsPerMonth: 0, packCreditExpiryDays: null },
    { ...BASE, makeupsPerMonth: 2, makeupExpiryDays: 1, packCreditExpiryDays: 1 },
  ])('Deve dizer o mesmo que a explicação da API (%#)', (policy) => {
    const { cancellation, allowance, expiry, pack } = ruleSentences(policy);

    const [first, second] = [cancellation, allowance].map(sentenceText);
    const rest = [expiry, pack].map(sentenceText);

    expect([first, second, TEACHER_CANCEL_SENTENCE, ...rest]).toEqual(explainPolicy(policy));
  });

  test('Deve oferecer um valor salvo que não está entre as opções', () => {
    expect(choicesFor('cancellationNoticeHours', 36)).toEqual([0, 2, 6, 12, 24, 36, 48, 72]);
  });
});
