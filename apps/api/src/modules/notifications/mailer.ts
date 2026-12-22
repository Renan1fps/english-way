type AccountMail = { name: string; link: string };

type ChargeMail = {
  name: string;
  teacherName: string;
  description: string;
  /** Already formatted, as are all the values a template shows. */
  amount: string;
  dueOn: string;
  link: string;
  /** The student has no account yet, so the link alone does not get them in. */
  needsInvite?: boolean;
};

/** The data each template needs. Add a template by adding its entry here. */
export type MailTemplates = {
  'email-verify': AccountMail;
  'password-reset': AccountMail;
  invite: AccountMail & { teacherName: string };
  'lesson-reminder': AccountMail & { teacherName: string; startsAt: string };
  'charge-created': ChargeMail;
  'charge-reminder': ChargeMail;
  'charge-overdue': ChargeMail;
};

export type MailTemplate = keyof MailTemplates;

export type Mail = {
  [T in MailTemplate]: { to: string; template: T; data: MailTemplates[T] };
}[MailTemplate];

export type SendOptions = {
  /** Lets the provider drop a repeat of a delivery that it already accepted. */
  idempotencyKey?: string;
};

export abstract class Mailer {
  abstract send(mail: Mail, options?: SendOptions): Promise<void>;
}
