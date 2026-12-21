import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { AppConfig } from '../config';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const DEFAULT_TOKEN_BYTES = 32;

@Injectable()
export class CryptoService {
  constructor(private readonly config: AppConfig) {}

  /** Returns `v1:<iv>:<tag>:<data>`, each part base64url. */
  encrypt(plain: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.config.encryptionKey, iv, {
      authTagLength: TAG_BYTES,
    });
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const parts = [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'));
    return [VERSION, ...parts].join(':');
  }

  /** Throws when the value was tampered with, truncated or encrypted with another key. */
  decrypt(encrypted: string): string {
    const [version, iv, tag, data, ...rest] = encrypted.split(':');
    if (version !== VERSION || !iv || !tag || data === undefined || rest.length > 0) {
      throw new Error('Unsupported ciphertext format');
    }
    const decipher = createDecipheriv(
      ALGORITHM,
      this.config.encryptionKey,
      Buffer.from(iv, 'base64url'),
      { authTagLength: TAG_BYTES },
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(data, 'base64url'), decipher.final()]).toString('utf8');
  }

  sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  randomToken(bytes = DEFAULT_TOKEN_BYTES): string {
    return randomBytes(bytes).toString('base64url');
  }
}
