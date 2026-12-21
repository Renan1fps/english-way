import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { generateToken } from './secret-token';

export const PASSWORD_MIN_LENGTH = 8;

// OWASP's floor for argon2id is m=19 MiB and t=2; these are well above it.
const HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
} satisfies argon2.HashOptions;

@Injectable()
export class PasswordHasher {
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return argon2.hash(password, HASH_OPTIONS);
  }

  /**
   * Without a stored hash (unknown email, or an account with no password) it still pays for one
   * verification, so the response time does not reveal which emails exist.
   */
  async verify(storedHash: string | null, password: string): Promise<boolean> {
    if (storedHash) return argon2.verify(storedHash, password);
    this.dummyHash ??= this.hash(generateToken());
    await argon2.verify(await this.dummyHash, password);
    return false;
  }
}
