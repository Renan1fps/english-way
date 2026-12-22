import type { Resend } from 'resend';
import { renderMail } from './domain/email-templates';
import type { Mail, SendOptions } from './mailer';
import { Mailer } from './mailer';

export type ResendMailerOptions = { client: Pick<Resend, 'emails'>; from: string };

export class ResendMailer extends Mailer {
  constructor(private readonly options: ResendMailerOptions) {
    super();
  }

  async send(mail: Mail, { idempotencyKey }: SendOptions = {}): Promise<void> {
    const { client, from } = this.options;
    const message = { from, to: mail.to, ...renderMail(mail) };
    // The SDK reports a refused delivery in the answer instead of throwing.
    const { error } = await client.emails.send(message, { idempotencyKey });
    if (error) throw new Error(`Resend refused the email: ${error.name}: ${error.message}`);
  }
}
