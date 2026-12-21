import { Logger } from '@nestjs/common';
import type { Mail } from './mailer';
import { Mailer } from './mailer';

/** Development mailer: nothing is delivered. Links carry tokens, so they are logged only on request. */
export class ConsoleMailer extends Mailer {
  private readonly logger = new Logger(ConsoleMailer.name);

  constructor(private readonly options: { logLinks: boolean }) {
    super();
  }

  async send({ to, template, data }: Mail): Promise<void> {
    const link = this.options.logLinks ? data.link : undefined;
    this.logger.log({ to, template, link }, 'Email not delivered (console mailer)');
  }
}
