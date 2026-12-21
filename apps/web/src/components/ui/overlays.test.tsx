import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from './sheet';

test.each([
  ['Dialog', Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription],
  ['Sheet', Sheet, SheetTrigger, SheetContent, SheetTitle, SheetDescription],
])(
  'Deve fechar o %s pelo botão "Fechar" e devolver o foco',
  async (_, Root, Trigger, Content, Title, Description) => {
    const user = userEvent.setup();
    render(
      <Root>
        <Trigger>Abrir</Trigger>
        <Content>
          <Title>Título</Title>
          <Description>Descrição</Description>
        </Content>
      </Root>,
    );
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
  },
);
