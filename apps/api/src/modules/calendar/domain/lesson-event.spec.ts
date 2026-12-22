import { buildLessonEvent, eventIdOf } from './lesson-event';

const lesson = {
  id: '0F3B1C2A-9D4E-4F60-8A71-2B3C4D5E6F70',
  startsAt: new Date('2027-01-18T13:00:00Z'),
  durationMin: 45,
};

describe('Evento de uma aula', () => {
  test('Deve derivar do id da aula um id aceito pelo Google', () => {
    const id = eventIdOf(lesson.id);

    expect(id).toBe('0f3b1c2a9d4e4f608a712b3c4d5e6f70');
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
  });

  test('Deve ter o nome do aluno, o fim pela duração e o link da área do aluno', () => {
    const event = buildLessonEvent({
      lesson,
      studentName: 'Bruno Lima',
      appUrl: 'https://app.example.com',
      withMeet: true,
    });

    expect(event).toEqual({
      id: eventIdOf(lesson.id),
      summary: 'Aula — Bruno Lima',
      description: 'Área do aluno: https://app.example.com/aluno',
      startsAt: lesson.startsAt,
      endsAt: new Date('2027-01-18T13:45:00Z'),
      withMeet: true,
    });
  });
});
