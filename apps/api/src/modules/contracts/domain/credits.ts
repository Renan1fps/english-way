export const CREDIT_REASONS = ['purchase', 'consumed', 'refunded', 'expired'] as const;

export type CreditReason = (typeof CREDIT_REASONS)[number];

export type LedgerEntry = {
  id: string;
  delta: number;
  reason: CreditReason;
  expiresAt: Date | null;
  /** The purchase that a consumed, refunded or expired entry draws from. */
  sourceEntryId: string | null;
};

/** A purchase and how many of its credits are left. */
export type CreditLot = { purchaseId: string; remaining: number; expiresAt: Date | null };

/** Credits that can still be used at `now`. What is left of an expired purchase does not count. */
export function computeBalance(entries: LedgerEntry[], now: Date): number {
  return usableLots(entries, now).reduce((total, lot) => total + lot.remaining, 0);
}

/** The purchase to take a credit from: the one that expires soonest, never-expiring ones last. */
export function pickCreditToConsume(entries: LedgerEntry[], at: Date): string | null {
  return usableLots(entries, at)[0]?.purchaseId ?? null;
}

export function nextExpiry(entries: LedgerEntry[], now: Date): Date | null {
  return usableLots(entries, now)[0]?.expiresAt ?? null;
}

/** Expired purchases that still have credits, which the ledger has to write off. */
export function expiredRemainders(entries: LedgerEntry[], now: Date): CreditLot[] {
  const writtenOff = new Set(
    entries.filter(({ reason }) => reason === 'expired').map((entry) => entry.sourceEntryId),
  );
  return toLots(entries).filter(
    (lot) => !isUsableAt(lot, now) && lot.remaining > 0 && !writtenOff.has(lot.purchaseId),
  );
}

function usableLots(entries: LedgerEntry[], at: Date): CreditLot[] {
  return toLots(entries)
    .filter((lot) => isUsableAt(lot, at) && lot.remaining > 0)
    .sort((a, b) => expiryRank(a) - expiryRank(b));
}

function toLots(entries: LedgerEntry[]): CreditLot[] {
  return entries
    .filter(({ reason }) => reason === 'purchase')
    .map(({ id, delta, expiresAt }) => {
      const movements = entries.filter(({ sourceEntryId }) => sourceEntryId === id);
      const remaining = movements.reduce((total, movement) => total + movement.delta, delta);
      return { purchaseId: id, remaining, expiresAt };
    });
}

/** At `expiresAt` itself the credit is already expired. */
function isUsableAt({ expiresAt }: CreditLot, at: Date): boolean {
  return expiresAt === null || expiresAt > at;
}

function expiryRank({ expiresAt }: CreditLot): number {
  return expiresAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
}
