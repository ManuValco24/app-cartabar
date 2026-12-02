import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { totalum } from 'totalum-sdk';

import { db } from '@/db';
import { activityLog, bar, emailLog, payments, plans, platformSettings, subscriptionEvents, subscriptions, users, venueMembers } from '@/db/schema';
import { formatPrice } from '@/lib/format';
import { site } from '@/lib/site';

// Everything about subscriptions: statuses, the provider sync, e-mails. The commercial status lives in
// `subscriptions.status`; `bar.status` is the effective one (the same, or 'suspended' when the superadmin suspended it).

export const DAY = 86_400_000;
export const DEFAULT_TRIAL_DAYS = 7;
export const DEFAULT_GRACE_DAYS = 15;

export const STATUS_LABELS: Record<string, string> = {
  incomplete: 'Pendiente de activar',
  trialing: 'Prueba gratuita',
  active: 'Activa',
  past_due: 'Pago pendiente',
  grace: 'Periodo de gracia',
  canceling: 'Cancelación programada',
  cancelled: 'Cancelada',
  suspended: 'Suspendida',
};
export const STATUS_TONES: Record<string, 'green' | 'amber' | 'red' | 'blue' | 'gray'> = {
  incomplete: 'gray',
  trialing: 'blue',
  active: 'green',
  past_due: 'red',
  grace: 'amber',
  canceling: 'amber',
  cancelled: 'gray',
  suspended: 'red',
};

/** The label to show: a past-due payment inside the grace period reads "Periodo de gracia". */
export function displayStatus(v: { status: string; statusSince: number; graceDays: number | null }, defaultGrace: number) {
  if (v.status === 'past_due' && Date.now() < v.statusSince + (v.graceDays ?? defaultGrace) * DAY) return 'grace';
  return v.status;
}

export const uid = () => crypto.randomUUID().slice(0, 12);
export const fmtDate = (ms?: number | null) => (ms ? new Date(ms).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', year: 'numeric' }) : '—');
export const daysLeft = (end?: number | null) => (end ? Math.max(0, Math.ceil((end - Date.now()) / DAY)) : 0);
export const intervalLabel = (i: string) => (i === 'year' ? 'anual' : 'mensual');

export async function trialDaysFor(plan: { trialEnabled: boolean; trialDays: number | null }) {
  if (!plan.trialEnabled) return 0;
  if (plan.trialDays != null) return plan.trialDays;
  const [r] = await db.select().from(platformSettings).where(eq(platformSettings.key, 'trial_days')).limit(1);
  const n = Number(r?.value);
  return Number.isFinite(n) && r?.value !== '' && r ? n : DEFAULT_TRIAL_DAYS;
}

export async function logActivity(venueId: string, actor: string, action: string, detail = '') {
  await db.insert(activityLog).values({ id: uid(), venueId, actorUserId: actor, action, detail: detail.slice(0, 1000), createdAt: Date.now() });
}

/** Stores the commercial status and the effective one (a suspended establishment stays suspended). */
export async function setCommercialStatus(venueId: string, status: string, reason: string, actor = '') {
  const now = Date.now();
  const [v] = await db.select({ status: bar.status }).from(bar).where(eq(bar.id, venueId)).limit(1);
  if (!v) return;
  const ops: BatchItem<'sqlite'>[] = [db.update(subscriptions).set({ status, updatedAt: now }).where(and(eq(subscriptions.venueId, venueId), sql`${subscriptions.status} <> ${status}`))];
  if (v.status !== 'suspended' && v.status !== status) {
    ops.push(db.update(bar).set({ status, statusSince: now }).where(eq(bar.id, venueId)));
    ops.push(db.insert(subscriptionEvents).values({ id: uid(), venueId, fromStatus: v.status, toStatus: status, reason, actorUserId: actor, createdAt: now }));
  }
  await db.batch(ops as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]);
}

// ---------- e-mails ----------

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? '';

function layout(title: string, body: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#faf5ef;font-family:Arial,Helvetica,sans-serif;color:#2b211c">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="100%" style="max-width:540px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #eadfd3" cellpadding="0" cellspacing="0">
<tr><td style="background:#b5502f;padding:18px 28px;color:#fff;font-size:20px;font-weight:bold">${esc(site.name)}</td></tr>
<tr><td style="padding:28px"><h1 style="margin:0 0 14px;font-size:21px">${esc(title)}</h1><div style="font-size:15px;line-height:1.6">${body}</div>
${cta ? `<p style="margin:24px 0 0"><a href="${cta.href}" style="background:#b5502f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;display:inline-block">${esc(cta.label)}</a></p>` : ''}
</td></tr><tr><td style="padding:16px 28px;background:#faf5ef;font-size:12px;color:#7a6b60">Recibes este mensaje porque tienes una cuenta en ${esc(site.name)}.</td></tr>
</table></td></tr></table></body></html>`;
}

export type MailKind =
  | 'welcome' | 'trial_started' | 'trial_3d' | 'trial_1d' | 'trial_last' | 'trial_ended'
  | 'first_payment' | 'renewal' | 'payment_failed' | 'grace' | 'cancelled' | 'plan_changed';

export const MAIL_LABELS: Record<MailKind, string> = {
  welcome: 'Bienvenida',
  trial_started: 'Prueba activada',
  trial_3d: 'Quedan 3 días de prueba',
  trial_1d: 'Queda 1 día de prueba',
  trial_last: 'Último día de prueba',
  trial_ended: 'Fin de la prueba',
  first_payment: 'Primer pago',
  renewal: 'Renovación',
  payment_failed: 'Pago fallido',
  grace: 'Periodo de gracia',
  cancelled: 'Cancelación',
  plan_changed: 'Cambio de plan',
};

type Ctx = { name: string; plan: string; end?: number | null; amount?: number; graceEnd?: number };

function template(kind: MailKind, c: Ctx): { subject: string; html: string } {
  const panel = { label: 'Ir a mi suscripción', href: `${appUrl()}/admin/suscripcion` };
  const n = esc(c.name);
  switch (kind) {
    case 'welcome':
      return { subject: `Bienvenido a ${site.name}`, html: layout(`¡Bienvenido, ${n}!`, `<p>Tu cuenta está creada. Entra en tu panel para preparar la carta digital de <b>${n}</b>: platos, precios, alérgenos y tu código QR.</p>`, { label: 'Abrir mi panel', href: `${appUrl()}/admin` }) };
    case 'trial_started':
      return { subject: 'Tu prueba gratuita ya está activa', html: layout('Tu prueba gratuita está activa', `<p>Plan <b>${esc(c.plan)}</b>. Puedes usar todo el servicio hasta el <b>${fmtDate(c.end)}</b>. No se te cobra nada durante la prueba; si no quieres continuar, cancela antes de esa fecha desde «Mi suscripción».</p>`, panel) };
    case 'trial_3d':
      return { subject: 'Te quedan 3 días de prueba', html: layout('Te quedan 3 días de prueba', `<p>Tu prueba gratuita termina el <b>${fmtDate(c.end)}</b>. Después se cobrará ${c.amount ? `<b>${formatPrice(c.amount)}</b> ` : ''}con la tarjeta que indicaste. Puedes cancelar sin coste hasta entonces.</p>`, panel) };
    case 'trial_1d':
      return { subject: 'Te queda 1 día de prueba', html: layout('Te queda 1 día de prueba', `<p>Tu prueba termina el <b>${fmtDate(c.end)}</b>. Si quieres cancelar sin cobro, hazlo desde «Mi suscripción».</p>`, panel) };
    case 'trial_last':
      return { subject: 'Hoy termina tu prueba gratuita', html: layout('Último día de prueba', `<p>Hoy termina tu prueba gratuita. Si no cancelas, se cobrará ${c.amount ? `<b>${formatPrice(c.amount)}</b>` : 'tu plan'} y tu suscripción seguirá activa.</p>`, panel) };
    case 'trial_ended':
      return { subject: 'Tu prueba gratuita ha terminado', html: layout('Ha terminado tu prueba gratuita', `<p>Tu prueba ha finalizado y tu suscripción al plan <b>${esc(c.plan)}</b> continúa. Gracias por confiar en nosotros.</p>`, panel) };
    case 'first_payment':
      return { subject: 'Hemos recibido tu primer pago', html: layout('Pago recibido', `<p>Hemos cobrado <b>${formatPrice(c.amount ?? 0)}</b> de tu plan <b>${esc(c.plan)}</b>. Tu próxima renovación será el ${fmtDate(c.end)}. Encontrarás tus facturas en «Mi suscripción».</p>`, panel) };
    case 'renewal':
      return { subject: 'Tu suscripción se ha renovado', html: layout('Suscripción renovada', `<p>Hemos renovado tu plan <b>${esc(c.plan)}</b> (${formatPrice(c.amount ?? 0)}). Próxima renovación: ${fmtDate(c.end)}.</p>`, panel) };
    case 'payment_failed':
      return { subject: 'No hemos podido cobrar tu suscripción', html: layout('Pago fallido', `<p>No hemos podido cobrar tu plan <b>${esc(c.plan)}</b>. Actualiza tu método de pago desde «Mi suscripción» para evitar la interrupción del servicio.</p>`, panel) };
    case 'grace':
      return { subject: 'Tienes un periodo de gracia para regularizar el pago', html: layout('Periodo de gracia', `<p>Mantienes el acceso a tu panel hasta el <b>${fmtDate(c.graceEnd)}</b>. Pasada esa fecha no podrás editar la carta (tus datos se conservan) hasta que se regularice el pago.</p>`, { label: 'Actualizar método de pago', href: `${appUrl()}/admin/suscripcion` }) };
    case 'cancelled':
      return { subject: 'Hemos cancelado tu suscripción', html: layout('Suscripción cancelada', `<p>Tu suscripción no se renovará y no se te cobrará más. Seguirás con acceso hasta el <b>${fmtDate(c.end)}</b>. Tus datos no se borran: puedes reactivarla cuando quieras.</p>`, panel) };
    case 'plan_changed':
      return { subject: 'Hemos cambiado tu plan', html: layout('Plan actualizado', `<p>Tu suscripción es ahora el plan <b>${esc(c.plan)}</b>${c.amount ? ` (${formatPrice(c.amount)})` : ''}.</p>`, panel) };
  }
}

async function recipient(venueId: string) {
  const [v] = await db.select({ name: bar.name, email: bar.ownerEmail }).from(bar).where(eq(bar.id, venueId)).limit(1);
  if (!v) return null;
  let email = v.email;
  if (!email) {
    const [m] = await db.select({ email: users.email }).from(venueMembers).innerJoin(users, eq(users.id, venueMembers.userId)).where(eq(venueMembers.venueId, venueId)).limit(1);
    email = m?.email ?? '';
  }
  return email ? { name: v.name, email } : null;
}

/** Sends an automatic e-mail once per (establishment, kind, ref) and logs the result (sent or error). */
export async function sendMail(venueId: string, kind: MailKind, ref: string, extra: Partial<Ctx> = {}) {
  const to = await recipient(venueId);
  if (!to) return false;
  const [sub] = await db.select({ plan: plans.name, amount: subscriptions.amountCents, end: subscriptions.currentPeriodEnd, trialEnd: subscriptions.trialEnd }).from(subscriptions).leftJoin(plans, eq(plans.id, subscriptions.planId)).where(eq(subscriptions.venueId, venueId)).limit(1);
  const id = uid();
  const inserted = await db
    .insert(emailLog)
    .values({ id, venueId, toEmail: to.email, kind, ref, status: 'sent', createdAt: Date.now() })
    .onConflictDoNothing()
    .returning({ id: emailLog.id });
  if (!inserted.length) return false;
  const { subject, html } = template(kind, { name: to.name, plan: sub?.plan ?? 'contratado', end: kind.startsWith('trial') ? sub?.trialEnd : sub?.end, amount: sub?.amount, ...extra });
  try {
    await totalum.email.send({ to: to.email, subject, html, from: { name: site.name } });
    console.log('mail sent', kind, venueId);
    return true;
  } catch (err) {
    console.error('mail failed', kind, venueId, err);
    await db.update(emailLog).set({ status: 'error', error: String(err instanceof Error ? err.message : err).slice(0, 300) }).where(eq(emailLog.id, id));
    return false;
  }
}

// ---------- provider sync ----------

const ms = (v: unknown) => {
  const t = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};

export function mapProviderStatus(status: string, cancelAtEnd: boolean) {
  if (status === 'trialing' || status === 'active') return cancelAtEnd ? 'canceling' : status;
  if (status === 'past_due' || status === 'unpaid') return 'past_due';
  if (status === 'canceled' || status === 'incomplete_expired') return 'cancelled';
  return 'incomplete';
}

/** Reads the subscription from the provider (the truth) and stores status, dates and payments. Safe to repeat. */
export async function syncSubscription(venueId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.venueId, venueId)).limit(1);
  if (!sub?.stripeSubscriptionId) return null;
  const s = await totalum.payments.subscriptions.get(sub.stripeSubscriptionId);
  const status = mapProviderStatus(s.status, s.cancelAtPeriodEnd);
  const periodEnd = ms(s.currentPeriodEnd);
  const now = Date.now();
  const wasTrial = sub.status === 'trialing' || (sub.status === 'canceling' && !!sub.trialEnd && now < sub.trialEnd);
  const inTrial = s.status === 'trialing';
  const trialEnd = inTrial ? periodEnd : sub.trialEnd;
  await db
    .update(subscriptions)
    .set({ currentPeriodEnd: periodEnd, trialEnd, cancelAtPeriodEnd: s.cancelAtPeriodEnd, stripeCustomerId: s.customerId || sub.stripeCustomerId, updatedAt: now })
    .where(eq(subscriptions.venueId, venueId));
  await setCommercialStatus(venueId, status, 'Evento verificado del proveedor de pagos');

  if (status === 'cancelled' && sub.status !== 'cancelled') console.log('subscription ended', venueId);
  if (status === 'canceling' && sub.status !== 'canceling') await sendMail(venueId, 'cancelled', `${sub.stripeSubscriptionId}:${periodEnd ?? 0}`, { end: periodEnd });
  if (status === 'past_due' && sub.status !== 'past_due') {
    const [v] = await db.select({ g: bar.graceDays }).from(bar).where(eq(bar.id, venueId)).limit(1);
    const grace = v?.g ?? (await graceDefault());
    await sendMail(venueId, 'grace', `${sub.stripeSubscriptionId}:${now - (now % DAY)}`, { graceEnd: now + grace * DAY });
  }
  if (!inTrial && wasTrial && (status === 'active' || status === 'past_due')) {
    await sendMail(venueId, 'trial_ended', sub.stripeSubscriptionId);
  }
  // a paid period begins when the status is active and the period moved forward (or the trial just ended)
  if (status === 'active' && periodEnd && (sub.currentPeriodEnd ?? 0) < periodEnd && (wasTrial || sub.status === 'past_due' || sub.status === 'active' || sub.status === 'incomplete')) {
    await recordPaid(venueId, `sub:${sub.stripeSubscriptionId}:${periodEnd}`, sub.amountCents, periodEnd);
  }
  return { status, periodEnd };
}

async function graceDefault() {
  const [r] = await db.select().from(platformSettings).where(eq(platformSettings.key, 'default_grace_days')).limit(1);
  return Number(r?.value) || DEFAULT_GRACE_DAYS;
}

/** Records a paid charge once and sends the first-payment or renewal e-mail. */
export async function recordPaid(venueId: string, ref: string, amount: number, periodEnd: number | null, extra: { number?: string; hostedUrl?: string; pdfUrl?: string; id?: string } = {}) {
  const now = Date.now();
  // an invoice event for a charge already seen through the subscription completes that row instead of duplicating it
  if (extra.id) {
    const [seen] = await db
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.venueId, venueId), eq(payments.status, 'paid'), gte(payments.createdAt, now - 15 * 60_000), sql`${payments.ref} like 'sub:%'`))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    if (seen) {
      await db.update(payments).set({ ref, invoiceNumber: extra.number ?? '', hostedUrl: extra.hostedUrl ?? '', pdfUrl: extra.pdfUrl ?? '', amountCents: amount || undefined }).where(eq(payments.id, seen.id));
      return;
    }
  }
  const [before] = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.venueId, venueId), eq(payments.status, 'paid'))).limit(1);
  const ins = await db
    .insert(payments)
    .values({ id: uid(), venueId, ref, status: 'paid', amountCents: amount, invoiceNumber: extra.number ?? '', hostedUrl: extra.hostedUrl ?? '', pdfUrl: extra.pdfUrl ?? '', createdAt: now })
    .onConflictDoNothing()
    .returning({ id: payments.id });
  if (!ins.length) return;
  await db.update(subscriptions).set({ lastPaymentAt: now, lastPaymentCents: amount }).where(eq(subscriptions.venueId, venueId));
  await sendMail(venueId, before ? 'renewal' : 'first_payment', ref, { amount, end: periodEnd });
}

/** Called after a verified checkout: ties the provider's subscription to the establishment. */
export async function adoptCheckout(sessionId: string) {
  const s = await totalum.payments.getCheckout(sessionId);
  const m = s.metadata ?? {};
  if (s.status !== 'complete' || !s.subscriptionId || !m.venueId) return null;
  const venueId = String(m.venueId);
  const [existing] = await db.select().from(subscriptions).where(eq(subscriptions.venueId, venueId)).limit(1);
  const now = Date.now();
  const planId = String(m.planId ?? '') || existing?.planId || null;
  const interval = m.interval === 'year' ? 'year' : 'month';
  const amountCents = Number(m.amountCents) || existing?.amountCents || 0;
  const trial = Number(m.trialDays) || 0;
  const values = {
    planId,
    interval,
    amountCents,
    stripeCustomerId: s.customerId ?? existing?.stripeCustomerId ?? null,
    stripeSubscriptionId: s.subscriptionId,
    trialStart: trial > 0 ? existing?.trialStart ?? now : existing?.trialStart ?? null,
    updatedAt: now,
  };
  const isNewSub = existing?.stripeSubscriptionId !== s.subscriptionId;
  if (existing) await db.update(subscriptions).set(values).where(eq(subscriptions.venueId, venueId));
  else await db.insert(subscriptions).values({ venueId, status: 'incomplete', createdAt: now, ...values });
  await db.update(bar).set({ planId, updatedAt: now }).where(eq(bar.id, venueId));
  const synced = await syncSubscription(venueId);
  if (isNewSub) {
    const oldId = String(m.changeFrom ?? '');
    if (oldId && oldId !== s.subscriptionId) {
      await totalum.payments.subscriptions.cancel(oldId).catch((err) => console.error('old subscription cancel failed', err));
      await sendMail(venueId, 'plan_changed', s.subscriptionId);
      await logActivity(venueId, '', 'plan_changed', `Plan ${planId} (${interval})`);
    } else if (synced?.status === 'trialing') {
      await sendMail(venueId, 'trial_started', s.subscriptionId);
    }
  }
  console.log('checkout adopted', venueId, synced?.status);
  return venueId;
}

/** Marks as failed a charge the provider reported and tells the customer. */
export async function recordFailed(venueId: string, ref: string, amount: number) {
  const ins = await db
    .insert(payments)
    .values({ id: uid(), venueId, ref, status: 'failed', amountCents: amount, createdAt: Date.now() })
    .onConflictDoNothing()
    .returning({ id: payments.id });
  if (ins.length) await sendMail(venueId, 'payment_failed', ref);
}

export async function venueBySubscription(subId: string) {
  if (!subId) return null;
  const [r] = await db.select({ venueId: subscriptions.venueId }).from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, subId)).limit(1);
  return r?.venueId ?? null;
}

/** Trial reminders for subscriptions whose trial ends within 3 days (the daily job). */
export async function sendTrialReminders() {
  const now = Date.now();
  const rows = await db
    .select({ venueId: subscriptions.venueId, trialEnd: subscriptions.trialEnd, sid: subscriptions.stripeSubscriptionId, status: subscriptions.status })
    .from(subscriptions)
    .where(and(eq(subscriptions.status, 'trialing'), lt(subscriptions.trialEnd, now + 3 * DAY)))
    .limit(200);
  let sent = 0;
  for (const r of rows) {
    const left = (r.trialEnd ?? 0) - now;
    if (left <= 0) {
      await syncSubscription(r.venueId).catch((e) => console.error('trial sync failed', e));
      continue;
    }
    const kind: MailKind = left <= DAY ? 'trial_last' : left <= 2 * DAY ? 'trial_1d' : 'trial_3d';
    if (await sendMail(r.venueId, kind, `${r.sid}:${r.trialEnd}`)) sent++;
  }
  // safety net: a period that ended without any event reaching us is read again from the provider
  const stale = await db
    .select({ venueId: subscriptions.venueId })
    .from(subscriptions)
    .where(and(sql`${subscriptions.status} in ('active','canceling','past_due')`, lt(subscriptions.currentPeriodEnd, now - 2 * 3_600_000)))
    .limit(100);
  for (const r of stale) await syncSubscription(r.venueId).catch((e) => console.error('stale sync failed', e));
  return { checked: rows.length, sent, stale: stale.length };
}
