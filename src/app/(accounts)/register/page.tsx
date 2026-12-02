import type { Metadata } from 'next';
import { connection } from 'next/server';

import { AuthForm } from '../auth-form';
import { text } from '../text';

import { openInvitation } from '@/lib/invite';
import { isPreviewSurface } from '@/lib/request-origin';

export const metadata: Metadata = { title: text.signUp.title };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  await connection(); // read at request time: the Google button follows the project's secrets
  const token = String((await searchParams).invite ?? '').slice(0, 100);
  const inv = token ? await openInvitation(token) : null;
  return (
    <AuthForm
      google={false}
      invite={inv ? token : ''}
      inviteEmail={inv?.email ?? ''}
      mode="sign-up"
      preview={isPreviewSurface()}
    />
  );
}
