/** What a verified id_token says about the person signing in. */
export type GoogleIdentity = { sub: string; email: string; emailVerified: boolean; name?: string };

export type AuthorizationRequest = { state: string; nonce: string; codeVerifier: string };

export type CodeExchange = { code: string; codeVerifier: string; nonce: string };

/** The only way to Google, so that tests replace it with a fake. */
export abstract class GoogleIdentityClient {
  /** The consent screen URL. Rejects with GOOGLE_UNAVAILABLE when no credentials are set. */
  abstract authorizationUrl(request: AuthorizationRequest): string;

  /** Trades the code for an id_token and verifies its signature, audience, expiry and nonce. */
  abstract exchange(exchange: CodeExchange): Promise<GoogleIdentity>;
}
