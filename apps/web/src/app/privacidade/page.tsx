import * as React from 'react';
import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Política de privacidade' };

const SECTIONS = [
  {
    title: 'O que guardamos',
    body: 'Nome, e-mail e telefone; aulas, registros, materiais e cobranças; e, quando informado, o CPF, que é armazenado criptografado.',
  },
  {
    title: 'Para que usamos',
    body: 'Para organizar as aulas entre professor e aluno, enviar avisos por e-mail, registrar cobranças e cobrar a assinatura do professor. Não vendemos dados.',
  },
  {
    title: 'Seus direitos',
    body: 'Você pode baixar os seus dados e excluir a conta a qualquer momento, na área da sua conta.',
  },
  {
    title: 'Retenção',
    body: 'Depois da exclusão de uma conta de professor, mantemos por 5 anos apenas os valores e as datas dos pagamentos, sem nomes nem qualquer dado que identifique alguém.',
  },
];

export default function PrivacyPage() {
  return <LegalPage title="Política de privacidade" sections={SECTIONS} />;
}
