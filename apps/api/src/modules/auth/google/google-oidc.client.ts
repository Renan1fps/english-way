import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { AppConfig } from '../../../common/config';
import { ProblemException } from '../../../common/errors';
import { GoogleIdentityClient } from './google-identity.client';
import type { AuthorizationRequest, CodeExchange, GoogleIdentity } from './google-identity.client';

// Sign-in only. The calendar scope is asked for by the calendar connection flow (ADR-008).
const SCOPES = ['openid', 'email', 'profile'];

@Injectable()
export class GoogleOidcClient extends GoogleIdentityClient {
  constructor(private readonly config: AppConfig) {
    super();
  }

  authorizationUrl({ state, nonce, codeVerifier }: AuthorizationRequest): string {
    const url = new URL(
      this.oauth().client.generateAuthUrl({
        scope: SCOPES,
        state,
        code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
        code_challenge_method: CodeChallengeMethod.S256,
      }),
    );
    url.searchParams.set('nonce', nonce);
    return url.toString();
  }

  async exchange({ code, codeVerifier, nonce }: CodeExchange): Promise<GoogleIdentity> {
    const { client, clientId } = this.oauth();
    const { tokens } = await client.getToken({ code, codeVerifier });
    if (!tokens.id_token) throw new Error('Google returned no id_token');
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
    const payload = ticket.getPayload();
    if (!payload?.email || payload.nonce !== nonce) {
      throw new Error('The id_token has no email or does not match this sign-in');
    }
    const { sub, email, name } = payload;
    return { sub, email, name, emailVerified: payload.email_verified === true };
  }

  private oauth(): { client: OAuth2Client; clientId: string } {
    const credentials = this.config.google;
    if (!credentials) {
      throw new ProblemException(HttpStatus.SERVICE_UNAVAILABLE, 'GOOGLE_UNAVAILABLE');
    }
    return { client: new OAuth2Client(credentials), clientId: credentials.clientId };
  }
}
