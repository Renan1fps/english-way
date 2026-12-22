import * as React from 'react';
import type { Metadata } from 'next';
import { AuthHeading } from '@/components/auth/auth-heading';
import { InviteAccept } from '@/components/student/invite-accept';
import { ApiError, unwrap } from '@/lib/api/errors';
import { getMe } from '@/lib/api/me';
import { createServerApiClient } from '@/lib/api/server';
import type { InvitePreview } from '@/lib/student';

export const metadata: Metadata = { title: 'Convite' };

type PageProps = { params: Promise<{ token: string }> };

export default async function InvitePage({ params }: PageProps) {
  const { token } = await params;
  const preview = await loadPreview(token);
  if (!preview) return <InvalidInvite />;
  const me = await getMe();
  return (
    <>
      <AuthHeading
        title={`Olá, ${preview.studentName}`}
        description={`${preview.teacherName} convidou você para a área do aluno: aulas, lição de casa, vocabulário e pagamentos.`}
      />
      <InviteAccept token={token} preview={preview} sessionEmail={me?.email} />
    </>
  );
}

async function loadPreview(token: string): Promise<InvitePreview | null> {
  const client = await createServerApiClient();
  try {
    return await unwrap(client.GET('/auth/invites/{token}', { params: { path: { token } } }));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'INVITE_INVALID') return null;
    throw error;
  }
}

function InvalidInvite() {
  return (
    <AuthHeading
      title="Este convite não vale mais"
      description="O link expirou, já foi usado ou está incompleto. Peça um novo link ao seu professor."
    />
  );
}
