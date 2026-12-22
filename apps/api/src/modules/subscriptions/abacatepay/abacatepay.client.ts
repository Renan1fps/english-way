const BASE_URL = 'https://api.abacatepay.com/v2';
const TIMEOUT_MS = 10_000;

/** The HTTP client, injected so that tests answer in the provider's place. */
export const ABACATEPAY_FETCH = Symbol('abacatepay-fetch');

export type Fetch = typeof fetch;

export class AbacatePayError extends Error {
  constructor(
    readonly status: number,
    readonly providerMessage: string,
  ) {
    super(`AbacatePay answered ${status}: ${providerMessage}`);
  }
}

type Envelope = { success?: boolean; data?: unknown; error?: string | null };

export class AbacatePayClient {
  constructor(
    private readonly fetch: Fetch,
    private readonly apiKey: string,
  ) {}

  async post(path: string, body: object): Promise<unknown> {
    const response = await this.fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // A gateway error page is not JSON; the status below is then all there is to report.
    const envelope = (await response.json().catch(() => null)) as Envelope | null;
    if (!response.ok || !envelope?.success) {
      throw new AbacatePayError(response.status, envelope?.error ?? 'Unreadable response');
    }
    return envelope.data;
  }
}
