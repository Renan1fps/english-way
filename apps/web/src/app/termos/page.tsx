import * as React from 'react';
import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Termos de uso' };

const SECTIONS = [
  {
    title: 'O serviço',
    body: 'A TeacherHub é uma ferramenta de gestão para professores de inglês independentes e seus alunos.',
  },
  {
    title: 'Sua responsabilidade',
    body: 'Cadastre apenas dados que você tem permissão para usar e mantenha a sua senha em segredo.',
  },
  {
    title: 'Pagamentos',
    body: 'As regras de cobrança, cancelamento e reposição são definidas por cada professor.',
  },
];

export default function TermsPage() {
  return <LegalPage title="Termos de uso" sections={SECTIONS} />;
}
