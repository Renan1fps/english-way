/** The data each template needs. Add a template by adding its entry here. */
export type MailTemplates = {
  'email-verify': { name: string; link: string };
  'password-reset': { name: string; link: string };
};

export type MailTemplate = keyof MailTemplates;

export type Mail = {
  [T in MailTemplate]: { to: string; template: T; data: MailTemplates[T] };
}[MailTemplate];

export abstract class Mailer {
  abstract send(mail: Mail): Promise<void>;
}
