'use server';

import { and, count, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { totalum } from 'totalum-sdk';

import { db } from '@/db';
import { bar, invitations, legalDocs, plans, platformSettings, sessions, subscriptionEvents, subscriptions, venueMembers } from '@/db/schema';
import { logActivity } from '@/lib/billing';
import { hashToken, newToken } from '@/lib/invite';
import { requireSuper } from '@/lib/tenant';

// Platform actions: every one re-checks on the server that the caller is the superadmin.
const uid = () => crypto.randomUUID().slice(0, 12);
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);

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

export async function suspendVenue(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const venueId = str(form, 'venueId', 40);
  const reason = str(form, 'reason', 200);
  const [v] = await db.select().from(bar).where(eq(bar.id, venueId)).limit(1);
  if (!v || v.status === 'suspended') return;
  const now = Date.now();
  await db.batch([
    db.update(bar).set({ status: 'suspended', statusSince: now }).where(eq(bar.id, venueId)),
    db.insert(subscriptionEvents).values({ id: uid(), venueId, fromStatus: v.status, toStatus: 'suspended', reason, actorUserId: sa.session.user.id, createdAt: now }),
  ]);
  await logActivity(venueId, sa.session.user.id, 'suspended', reason);
  revalidatePath('/superadmin', 'layout');
}

export async function reactivateVenue(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const venueId = str(form, 'venueId', 40);
  const [v] = await db.select().from(bar).where(eq(bar.id, venueId)).limit(1);
  if (!v || v.status !== 'suspended') return;
  const [sub] = await db.select({ status: subscriptions.status }).from(subscriptions).where(eq(subscriptions.venueId, venueId)).limit(1);
  const status = sub?.status ?? 'active';
  const now = Date.now();
  await db.batch([
    db.update(bar).set({ status, statusSince: now }).where(eq(bar.id, venueId)),
    db.insert(subscriptionEvents).values({ id: uid(), venueId, fromStatus: 'suspended', toStatus: status, reason: str(form, 'reason', 200), actorUserId: sa.session.user.id, createdAt: now }),
  ]);
  await logActivity(venueId, sa.session.user.id, 'reactivated', str(form, 'reason', 200));
  revalidatePath('/superadmin', 'layout');
}

/** Manual plan change: limits and features follow the new plan; the amount already charged by the provider does not change. */
export async function setVenuePlan(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const venueId = str(form, 'venueId', 40);
  const grace = str(form, 'graceDays', 4);
  const g = grace === '' ? null : Math.min(365, Math.max(0, Math.floor(Number(grace)) || 0));
  const planId = str(form, 'planId', 40) || null;
  await db.batch([
    db.update(bar).set({ planId, graceDays: g }).where(eq(bar.id, venueId)),
    db.update(subscriptions).set({ planId, updatedAt: Date.now() }).where(eq(subscriptions.venueId, venueId)),
  ]);
  await logActivity(venueId, sa.session.user.id, 'plan_set_manually', `Plan ${planId ?? 'ninguno'}; gracia ${g ?? 'general'}`);
  revalidatePath('/superadmin', 'layout');
}

/** Extra access days (the provider's own trial date cannot be moved: this keeps the panel open for the customer). */
export async function extendTrial(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const venueId = str(form, 'venueId', 40);
  const days = Math.min(60, Math.max(1, Math.floor(Number(form.get('days')) || 0)));
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.venueId, venueId)).limit(1);
  if (!sub) return;
  const base = Math.max(Date.now(), sub.courtesyUntil ?? 0, sub.trialEnd ?? 0);
  await db.update(subscriptions).set({ courtesyUntil: base + days * 86_400_000, updatedAt: Date.now() }).where(eq(subscriptions.venueId, venueId));
  await logActivity(venueId, sa.session.user.id, 'trial_extended', `${days} días de acceso extra`);
  revalidatePath('/superadmin', 'layout');
}

export async function addNote(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const note = str(form, 'note', 1000);
  if (!note) return;
  await logActivity(str(form, 'venueId', 40), sa.session.user.id, 'note', note);
  revalidatePath('/superadmin', 'layout');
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

const euros = (v: string) => Math.max(0, Math.round(Number(v.replace(',', '.')) * 100) || 0);

export async function savePlan(form: FormData) {
  const sa = await requireSuper();
  if (!sa) return;
  const name = str(form, 'name', 60);
  if (!name) return;
  const id = str(form, 'id', 40);
  const trialDays = str(form, 'trialDays', 4);
  const values = {
    name,
    description: str(form, 'description', 300),
    priceCents: euros(str(form, 'price', 12)),
    priceYearCents: euros(str(form, 'priceYear', 12)),
    features: str(form, 'features', 1500),
    maxItems: Math.max(0, Math.floor(Number(form.get('maxItems')) || 0)),
    active: form.get('active') === 'on',
    trialEnabled: form.get('trialEnabled') === 'on',
    trialDays: trialDays === '' ? null : Math.min(90, Math.max(0, Math.floor(Number(trialDays)) || 0)),
    sortOrder: Math.floor(Number(form.get('sortOrder')) || 0),
  };
  // a price change only affects new subscriptions: existing ones keep the amount stored at checkout
  if (id) await db.update(plans).set(values).where(eq(plans.id, id));
  else await db.insert(plans).values({ id: uid(), ...values, createdAt: Date.now() });
  console.log('plan saved', id || 'new', 'by', sa.session.user.id);
  revalidatePath('/superadmin/planes');
  revalidatePath('/');
}

/** Deleting is refused while any establishment or subscription uses the plan: deactivate it instead. */
export async function deletePlan(form: FormData) {
  if (!(await requireSuper())) return;
  const id = str(form, 'id', 40);
  const [inUse] = await db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.planId, id));
  const [inBars] = await db.select({ n: count() }).from(bar).where(eq(bar.planId, id));
  if ((inUse?.n ?? 0) + (inBars?.n ?? 0) > 0) return;
  await db.delete(plans).where(eq(plans.id, id));
  revalidatePath('/superadmin/planes');
  revalidatePath('/');
}

async function setting(key: string, value: string) {
  await db.insert(platformSettings).values({ key, value }).onConflictDoUpdate({ target: platformSettings.key, set: { value } });
}

export async function saveGrace(form: FormData) {
  if (!(await requireSuper())) return;
  await setting('default_grace_days', String(Math.min(365, Math.max(0, Math.floor(Number(form.get('days')) || 0)))));
  await setting('trial_days', String(Math.min(90, Math.max(0, Math.floor(Number(form.get('trialDays')) || 0)))));
  revalidatePath('/superadmin/planes');
  revalidatePath('/');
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
