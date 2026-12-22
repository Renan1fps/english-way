import { Resend } from 'resend';
import type { AppConfig } from '../../common/config';
import { ConsoleMailer } from './console.mailer';
import { InMemoryMailer } from './in-memory.mailer';
import type { Mailer } from './mailer';
import { ResendMailer } from './resend.mailer';

export function createMailer(
  config: Pick<AppConfig, 'mailDriver' | 'isDevelopment' | 'resend'>,
): Mailer {
  if (config.mailDriver === 'memory') return new InMemoryMailer();
  if (config.mailDriver === 'console') {
    return new ConsoleMailer({ logLinks: config.isDevelopment });
  }
  if (!config.resend) {
    throw new Error('MAIL_DRIVER=resend needs RESEND_API_KEY and MAIL_FROM');
  }
  const { apiKey, from } = config.resend;
  return new ResendMailer({ client: new Resend(apiKey), from });
}
