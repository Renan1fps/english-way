const NON_DIGITS = /\D/g;

export type InviteShareInput = { studentName: string; inviteUrl: string; phone: string | null };

export type InviteShare = { whatsappText: string; whatsappUrl: string };

/** The message a teacher sends on WhatsApp. Without a phone, WhatsApp asks who to send it to. */
export function buildInviteShare({ studentName, inviteUrl, phone }: InviteShareInput): InviteShare {
  const whatsappText = `Olá ${studentName}! Criei seu acesso à minha área de alunos no TeacherHub: ${inviteUrl}`;
  const digits = phone?.replace(NON_DIGITS, '') ?? '';
  const whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(whatsappText)}`;
  return { whatsappText, whatsappUrl };
}
