import {
  chargeText,
  inviteText,
  lessonReminderText,
  lessonSummaryText,
  makeupText,
  toShare,
} from './share-texts';

const LESSON = {
  studentName: 'João & Ana',
  link: 'https://app.test/aluno/s1/aulas',
  // 10:00 in São Paulo.
  startsAt: new Date('2027-01-18T13:00:00Z'),
  timezone: 'America/Sao_Paulo',
};

const words = ['one', 'two', 'three', 'four', 'five', 'six'].map((content) => ({
  kind: 'vocabulary',
  content,
}));

test('Deve montar o resumo com tema, tarefa e até 5 palavras', () => {
  const log = {
    topic: 'Past simple',
    homework: 'Exercícios 1 a 3',
    items: [{ kind: 'error', content: 'He go' }, ...words],
  };
  expect(lessonSummaryText({ ...LESSON, log })).toMatchInlineSnapshot(`
    "Olá João & Ana! Resumo da aula de segunda-feira, 18/01 às 10:00:
    Tema: Past simple
    Tarefa: Exercícios 1 a 3
    Vocabulário: one, two, three, four, five
    Veja na sua área: https://app.test/aluno/s1/aulas"
  `);
});

test('Deve omitir do resumo o que a aula não tem', () => {
  const log = { topic: null, homework: null, items: [] };
  expect(lessonSummaryText({ ...LESSON, log })).toMatchInlineSnapshot(`
    "Olá João & Ana! Resumo da aula de segunda-feira, 18/01 às 10:00:
    Veja na sua área: https://app.test/aluno/s1/aulas"
  `);
});

test('Não deve incluir no resumo as notas privadas nem outros campos do registro', () => {
  const log = {
    topic: 'Past simple',
    homework: null,
    items: [],
    notesPrivate: 'struggles a lot',
    notesShared: 'well done',
  };
  const text = lessonSummaryText({ ...LESSON, log });
  expect(text).not.toContain('struggles a lot');
  expect(text).not.toContain('well done');
});

test('Deve mostrar a cobrança em reais e a data por extenso em números', () => {
  const text = chargeText({
    studentName: 'Ana',
    link: 'https://app.test/aluno/s1/pagamentos',
    description: 'Mensalidade de janeiro',
    amountCents: 123456,
    dueOn: '2027-01-05',
  });
  expect(text.replace(/\u00a0/g, ' ')).toMatchInlineSnapshot(`
    "Olá Ana! Segue a cobrança:
    Mensalidade de janeiro: R$ 1.234,56, vencimento em 05/01/2027.
    Veja os detalhes na sua área: https://app.test/aluno/s1/pagamentos"
  `);
});

test.each([
  ['o lembrete', lessonReminderText],
  ['a reposição', makeupText],
])('Deve pedir ao aluno sem conta que peça o convite, n%s', (_case, write) => {
  expect(write({ ...LESSON, needsInvite: true })).toContain('Me peça o link de convite.');
  expect(write(LESSON)).not.toContain('convite');
});

test('Deve lembrar a aula e confirmar a reposição no fuso do professor', () => {
  const lisbon = { ...LESSON, timezone: 'Europe/Lisbon' };
  expect(lessonReminderText(lisbon)).toContain('nossa aula é segunda-feira, 18/01 às 13:00.');
  expect(makeupText(LESSON)).toContain(
    'reposição está confirmada para segunda-feira, 18/01 às 10:00',
  );
});

test('Deve montar a mensagem do convite com o nome e o link', () => {
  const link = 'https://app.test/convite/abc_-123';
  expect(inviteText({ studentName: 'João', link })).toBe(
    `Olá João! Criei seu acesso à minha área de alunos no TeacherHub: ${link}`,
  );
});

test.each([
  ['+5511987654321', '5511987654321'],
  ['(11) 98765-4321', '5511987654321'],
  ['+351 912 345 678', '351912345678'],
  ['ramal 2', ''],
  [null, ''],
])('Deve apontar o WhatsApp para o telefone %s, com o texto codificado', (phone, digits) => {
  const share = toShare('Olá & tchau', phone);
  expect(share.whatsappUrl).toBe(`https://wa.me/${digits}?text=Ol%C3%A1%20%26%20tchau`);
});
