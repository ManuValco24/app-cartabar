import { and, eq, gt, isNull } from 'drizzle-orm';

import { db } from '@/db';
import { invitations } from '@/db/schema';
import { adminEmails } from '@/lib/admin';

export async function hashToken(token: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token.trim()));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The open (unused, not revoked, not expired) invitation for this token, or null. */
export async function openInvitation(token: string) {
  if (!token || token.length > 100) return null;
  const hash = await hashToken(token);
  const [inv] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.tokenHash, hash), isNull(invitations.usedAt), isNull(invitations.revokedAt), gt(invitations.expiresAt, Date.now())))
    .limit(1);
  return inv ?? null;
}

/** May this e-mail open an account now? The platform owner's address, or an open invitation for it with its token. */
export async function mayRegister(email: string, token: string) {
  const e = email.trim().toLowerCase();
  if (e && adminEmails().includes(e)) return true;
  const inv = await openInvitation(token);
  return !!inv && inv.email === e;
}
