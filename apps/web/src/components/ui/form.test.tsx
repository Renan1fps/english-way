import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { beforeEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { Button } from './button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from './form';
import { Input } from './input';

const schema = z.object({ name: z.string().min(1, 'Informe o nome do aluno.') });
const onValid = vi.fn();

function StudentForm() {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '' } });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((values) => onValid(values))}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Salvar aluno</Button>
      </form>
    </Form>
  );
}

beforeEach(() => {
  onValid.mockReset();
  render(<StudentForm />);
});

test('Não deve enviar um campo inválido e deve ligar a mensagem ao campo', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Salvar aluno' }));
  const input = screen.getByRole('textbox', { name: 'Nome' });
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Informe o nome do aluno.');
  expect(onValid).not.toHaveBeenCalled();
});

test('Deve enviar os valores de um formulário válido', async () => {
  await userEvent.type(screen.getByRole('textbox', { name: 'Nome' }), 'Marina Duarte');
  await userEvent.click(screen.getByRole('button', { name: 'Salvar aluno' }));
  expect(onValid).toHaveBeenCalledWith({ name: 'Marina Duarte' });
});
