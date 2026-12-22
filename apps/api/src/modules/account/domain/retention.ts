/** How long anonymized payments are kept after a teacher deletes the account. */
export const PAYMENT_RETENTION_YEARS = 5;

/** The calendar date (`YYYY-MM-DD`) after which a payment retained today is deleted. */
export function retentionEndDate(deletedAt: Date): string {
  const end = new Date(deletedAt);
  end.setUTCFullYear(end.getUTCFullYear() + PAYMENT_RETENTION_YEARS);
  return end.toISOString().slice(0, 'YYYY-MM-DD'.length);
}
