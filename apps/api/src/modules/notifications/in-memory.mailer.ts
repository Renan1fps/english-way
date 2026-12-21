import type { Mail } from './mailer';
import { Mailer } from './mailer';

export class InMemoryMailer extends Mailer {
  readonly sent: Mail[] = [];

  async send(mail: Mail): Promise<void> {
    this.sent.push(mail);
  }
}
