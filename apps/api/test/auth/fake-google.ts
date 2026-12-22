import { GoogleIdentityClient } from '../../src/modules/auth/google/google-identity.client';
import type {
  AuthorizationRequest,
  CodeExchange,
  GoogleIdentity,
} from '../../src/modules/auth/google/google-identity.client';

/** Approves every sign-in as `identity`, and remembers what it was asked. */
export class FakeGoogle extends GoogleIdentityClient {
  authorization?: AuthorizationRequest;
  readonly exchanges: CodeExchange[] = [];

  constructor(public identity: GoogleIdentity) {
    super();
  }

  authorizationUrl(request: AuthorizationRequest): string {
    this.authorization = request;
    return `https://accounts.google.test/auth?state=${request.state}`;
  }

  async exchange(exchange: CodeExchange): Promise<GoogleIdentity> {
    this.exchanges.push(exchange);
    return this.identity;
  }
}
