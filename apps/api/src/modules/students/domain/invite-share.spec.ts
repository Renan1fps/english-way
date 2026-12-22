import { buildInviteShare } from './invite-share';

const INVITE_URL = 'https://app.test/convite/abc_-123';
const TEXT = `Olá João & Ana! Criei seu acesso à minha área de alunos no TeacherHub: ${INVITE_URL}`;

test('Deve montar a mensagem do convite com o nome e o link', () => {
  const share = buildInviteShare({ studentName: 'João & Ana', inviteUrl: INVITE_URL, phone: null });
  expect(share.whatsappText).toBe(TEXT);
});

test.each([
  ['+5511987654321', 'https://wa.me/5511987654321'],
  [null, 'https://wa.me/'],
])('Deve apontar o WhatsApp para o telefone %s, com o texto codificado', (phone, base) => {
  const share = buildInviteShare({ studentName: 'João & Ana', inviteUrl: INVITE_URL, phone });
  const url = new URL(share.whatsappUrl);
  expect(share.whatsappUrl).toBe(`${base}?text=${encodeURIComponent(TEXT)}`);
  expect(url.searchParams.get('text')).toBe(TEXT);
});
