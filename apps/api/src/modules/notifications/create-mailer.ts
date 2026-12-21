import type { AppConfig } from '../../common/config';
import { ConsoleMailer } from './console.mailer';
import { InMemoryMailer } from './in-memory.mailer';
import type { Mailer } from './mailer';

export function createMailer(config: Pick<AppConfig, 'mailDriver' | 'isDevelopment'>): Mailer {
  if (config.mailDriver === 'memory') return new InMemoryMailer();
  if (config.mailDriver === 'console') {
    return new ConsoleMailer({ logLinks: config.isDevelopment });
  }
  throw new Error(`MAIL_DRIVER=${config.mailDriver} is not available yet`);
}
