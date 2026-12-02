'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { totalum } from 'totalum-sdk';

import { db } from '@/db';
import { bar, invitations, legalDocs, plans, platformSettings, sessions, subscriptionEvents, venueMembers } from '@/db/schema';
import { hashToken, newToken } from '@/lib/invite';
import { requireSuper } from '@/lib/tenant';

// Platform actions: every one re-checks on the server that the caller is the superadmin.
const uid = () => crypto.randomUUID().slice(0, 12);
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
const STATUSES = ['active', 'past_due', 'suspended', 'cancelled'];

export type InviteState = { ok?: boolean; error?: string; link?: string; emailed?: boolean } | null;

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'bar'
  );
}

export async function createInvitation(_prev: InviteState, form: FormData): Promise<InviteState> {
  const sa = await requireSuper();
  if (!sa) return { error: 'No tienes permiso.' };
  const email = str(form, 'email', 120).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Escribe un correo válido.' };
  const days = Math.min(30, Math.max(1, Number(form.get('days')) || 7));
  const now = Date.now();
  let venueId = str(form, 'venueId', 40);
  const batch: Parameters<typeof db.batch>[0][number][] = [];
  if (venueId) {
    const [v] = await db.select({ id: bar.id }).from(bar).where(eq(bar.id, venueId)).limit(1);
    if (!v) return { error: 'Ese establecimiento no existe.' };
  } else {
    const name = str(form, 'name', 80);
    if (!name) return { error: 'Escribe el nombre del establecimiento.' };
    venueId = uid();
    let slug = slugify(name);
    const [taken] = await db.select({ id: bar.id }).from(bar).where(eq(bar.slug, slug)).limit(1);
    if (taken) slug = `${slug}-${venueId.slice(0, 4)}`;
    const planId = str(form, 'planId', 40) || null;
    batch.push(
      db.insert(bar).values({ id: venueId, name, slug, planId, status: 'active', statusSince: now, createdAt: now, updatedAt: now }),
      db.insert(subscriptionEvents).values({ id: uid(), venueId, fromStatus: '', toStatus: 'active', reason: 'Alta del establecimiento', actorUserId: sa.session.user.id, createdAt: now }),
    );
  }
  const token = newToken();
  batch.push(
    db.insert(invitations).values({
      id: uid(),
      email,
      tokenHash: await hashToken(token),
      venueId,
      expiresAt: now + days * 86_400_000,
      createdBy: sa.session.user.id,
      createdAt: now,
    }),
  );
  await db.batch(batch as [(typeof batch)[number], ...(typeof batch)[number][]]);
  const link = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/register?invite=${token}`;
  let emailed = false;
  try {
    await totalum.email.send({
      to: email,
      subject: 'Invitación para crear tu carta digital',
      html: `<p>Te han invitado a crear tu cuenta de establecimiento.</p><p><a href="${link}">Crear mi cuenta</a></p><p>La invitación caduca en ${days} días y solo sirve para este correo.</p>`,
    });
    emailed = true;
  } catch (err) {
    console.error('invitation e-mail failed', err);
  }
  console.log('invitation created', venueId, emailed);
  revalidatePath('/superadmin/invitaciones');
  revalidatePath('/superadmin/establecimientos');
  return { ok: true, link, emailed };
}

export async function revokeInvitation(form: FormData) {
  if (!(await requireSuper())) return;
  await db
    .update(invitations)
    .set({ revokedAt: Date.now() })
    .where(and(eq(invitations.id, str(form, 'id', 40)), isNull(invitations.usedAt), isNull(invitations.revokedAt)));
  revalidatePath('/superadmin/invitaciones');
}

export async function setVenueStatus(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const venueId = str(form, 'venueId', 40);
  const status = str(form, 'status', 20);
  if (!STATUSES.includes(status)) return;
  const [v] = await db.select().from(bar).where(eq(bar.id, venueId)).limit(1);
  if (!v || v.status === status) return;
  const now = Date.now();
  await db.batch([
    db.update(bar).set({ status, statusSince: now }).where(eq(bar.id, venueId)),
    db.insert(subscriptionEvents).values({ id: uid(), venueId, fromStatus: v.status, toStatus: status, reason: str(form, 'reason', 200), actorUserId: sa.session.user.id, createdAt: now }),
  ]);
  console.log('venue status', venueId, v.status, '->', status);
  revalidatePath('/superadmin', 'layout');
}

export async function setVenuePlan(form: FormData) {
  if (!(await requireSuper())) return;
  const grace = str(form, 'graceDays', 4);
  const g = grace === '' ? null : Math.min(365, Math.max(0, Math.floor(Number(grace)) || 0));
  const planId = str(form, 'planId', 40) || null;
  await db.update(bar).set({ planId, graceDays: g }).where(eq(bar.id, str(form, 'venueId', 40)));
  revalidatePath('/superadmin/establecimientos');
}

export async function closeUserSessions(form: FormData) {
  if (!(await requireSuper())) return;
  await db.delete(sessions).where(eq(sessions.userId, str(form, 'userId', 60)));
  revalidatePath('/superadmin/establecimientos');
}

export async function revokeAccess(form: FormData) {
  if (!(await requireSuper())) return;
  const userId = str(form, 'userId', 60);
  await db.batch([db.delete(venueMembers).where(eq(venueMembers.userId, userId)), db.delete(sessions).where(eq(sessions.userId, userId))]);
  console.log('access revoked', userId);
  revalidatePath('/superadmin/establecimientos');
}

export async function savePlan(form: FormData) {
  if (!(await requireSuper())) return;
  const name = str(form, 'name', 60);
  if (!name) return;
  const id = str(form, 'id', 40);
  const values = {
    name,
    priceCents: Math.max(0, Math.round(Number(str(form, 'price', 12).replace(',', '.')) * 100) || 0),
    period: str(form, 'period', 10) === 'year' ? 'year' : 'month',
    maxItems: Math.max(0, Math.floor(Number(form.get('maxItems')) || 0)),
    active: form.get('active') === 'on',
  };
  if (id) await db.update(plans).set(values).where(eq(plans.id, id));
  else await db.insert(plans).values({ id: uid(), ...values, active: true, createdAt: Date.now() });
  revalidatePath('/superadmin/planes');
}

export async function saveGrace(form: FormData) {
  if (!(await requireSuper())) return;
  const days = Math.min(365, Math.max(0, Math.floor(Number(form.get('days')) || 0)));
  await db
    .insert(platformSettings)
    .values({ key: 'default_grace_days', value: String(days) })
    .onConflictDoUpdate({ target: platformSettings.key, set: { value: String(days) } });
  revalidatePath('/superadmin/planes');
}

export async function saveLegal(form: FormData) {
  if (!(await requireSuper())) return;
  await db
    .update(legalDocs)
    .set({ title: str(form, 'title', 120), body: str(form, 'body', 20000), updatedAt: Date.now() })
    .where(eq(legalDocs.slug, str(form, 'slug', 60)));
  revalidatePath('/legal', 'layout');
  revalidatePath('/superadmin/legal');
}
