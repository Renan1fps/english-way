import type { Policy } from './policy';

/** The policy's consequences in plain Portuguese, one sentence each, for the teacher to read. */
export function explainPolicy(policy: Policy): string[] {
  return [
    explainLateCancellation(policy),
    explainMakeupAllowance(policy.makeupsPerMonth),
    'Quando o cancelamento é do professor, o aluno sempre ganha uma reposição.',
    `Cada reposição vale por ${days(policy.makeupExpiryDays)}.`,
    explainPackExpiry(policy.packCreditExpiryDays),
  ];
}

function explainLateCancellation(policy: Policy): string {
  const { cancellationNoticeHours, lateCancelCountsAsGiven } = policy;
  const when =
    cancellationNoticeHours === 0
      ? 'depois do início da aula'
      : `com menos de ${cancellationNoticeHours}h de antecedência`;
  const verb = lateCancelCountsAsGiven ? 'contam' : 'não contam';
  return `Cancelamentos ${when} ${verb} como aula dada.`;
}

function explainMakeupAllowance(makeupsPerMonth: number): string {
  if (makeupsPerMonth === 0) return 'Cancelamentos do aluno não geram reposição.';
  const noun = makeupsPerMonth === 1 ? 'reposição' : 'reposições';
  return `Cancelando no prazo, o aluno ganha até ${makeupsPerMonth} ${noun} por mês.`;
}

function explainPackExpiry(packCreditExpiryDays: number | null): string {
  if (packCreditExpiryDays === null) return 'Os créditos de pacote não expiram.';
  return `Os créditos de pacote expiram em ${days(packCreditExpiryDays)}.`;
}

function days(count: number): string {
  return count === 1 ? '1 dia' : `${count} dias`;
}
