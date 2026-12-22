import { redirect } from 'next/navigation';

export default async function ContractsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/app/alunos/${id}?aba=Contratos`);
}
