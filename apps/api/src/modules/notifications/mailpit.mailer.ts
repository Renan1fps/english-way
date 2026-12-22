import { renderMail } from './domain/email-templates';
import type { Mail } from './mailer';
import { Mailer } from './mailer';

export type MailpitMailerOptions = { url: string; send?: typeof fetch };

const SENDER = { Email: 'teacherhub@localhost', Name: 'TeacherHub' };

/** Delivers to a Mailpit inbox through its HTTP API, so that tests can read the emails. */
export class MailpitMailer extends Mailer {
  constructor(private readonly options: MailpitMailerOptions) {
    super();
  }

  async send(mail: Mail): Promise<void> {
    const { url, send = fetch } = this.options;
    const { subject, html, text } = renderMail(mail);
    const message = {
      From: SENDER,
      To: [{ Email: mail.to }],
      Subject: subject,
      HTML: html,
      Text: text,
    };
    const response = await send(new URL('/api/v1/send', url), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(message),
    });
    if (!response.ok) throw new Error(`Mailpit refused the email: ${response.status}`);
  }
}
