import { eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { bar, platformSettings, plans, subscriptions, venueMembers } from '@/db/schema';
import { DAY, DEFAULT_GRACE_DAYS, STATUS_LABELS } from '@/lib/billing';
import { isAdmin } from '@/lib/admin';
import { currentSession } from '@/lib/auth';
import { planLevel } from '@/lib/plans';

// Tenant access, decided on the server for every admin page, action and route: who the user is, which establishment
// is theirs (venue_members, never an id sent by the browser) and whether its subscription still allows editing.
// The superadmin is the platform owner (`isAdmin`): they manage the platform and, if they have no establishment of
// their own, the original one ('bar').

export type Venue = typeof bar.$inferSelect;
export { DEFAULT_GRACE_DAYS, STATUS_LABELS };

type AccessSub = { trialEnd: number | null; currentPeriodEnd: number | null; courtesyUntil: number | null } | null;

/** Whether editing is allowed now (data is never deleted either way). */
export function editState(v: Pick<Venue, 'status' | 'statusSince' | 'graceDays' | 'createdAt'>, defaultGrace: number, sub: AccessSub = null) {
  const now = Date.now();
  if (sub?.courtesyUntil && now < sub.courtesyUntil && v.status !== 'suspended') return { canEdit: true, message: '' };
  switch (v.status) {
    case 'active':
    case 'trialing':
      return { canEdit: true, message: '' };
    case 'incomplete': {
      const end = v.createdAt + 7 * DAY;
      if (now < end) return { canEdit: true, message: `Falta activar tu prueba gratuita: hazlo en «Mi suscripción» antes del ${new Date(end).toLocaleDateString('es-ES')} para seguir editando.` };
      return { canEdit: false, message: 'Activa tu prueba gratuita en «Mi suscripción» para volver a editar. Tus datos se conservan.' };
    }
    case 'canceling': {
      const end = sub?.currentPeriodEnd ?? 0;
      if (now < end) return { canEdit: true, message: `Tu suscripción está cancelada: conservas el acceso hasta el ${new Date(end).toLocaleDateString('es-ES')}.` };
      return { canEdit: false, message: 'Tu suscripción ha terminado: la edición está desactivada. Tus datos se conservan; puedes reactivarla en «Mi suscripción».' };
    }
    case 'past_due': {
      const end = v.statusSince + (v.graceDays ?? defaultGrace) * DAY;
      if (now < end) return { canEdit: true, message: `Pago pendiente (periodo de gracia): puedes editar hasta el ${new Date(end).toLocaleDateString('es-ES')}. Actualiza tu método de pago en «Mi suscripción».` };
      return { canEdit: false, message: 'El periodo de gracia ha terminado: la edición está desactivada hasta regularizar el pago. Tus datos se conservan.' };
    }
    default:
      return {
        canEdit: false,
        message: v.status === 'cancelled' ? 'Tu suscripción está cancelada: la edición está desactivada. Tus datos se conservan; puedes volver a suscribirte en «Mi suscripción».' : 'Tu cuenta está suspendida: la edición está desactivada. Tus datos se conservan; contacta con soporte para reactivarla.',
      };
  }
}

export async function platformNumber(key: string, fallback: number) {
  const [r] = await db.select().from(platformSettings).where(eq(platformSettings.key, key)).limit(1);
  const n = Number(r?.value);
  return Number.isFinite(n) && r?.value !== '' ? n : fallback;
}

export const getAccess = cache(async () => {
  const session = await currentSession();
  if (!session) return null;
  const superadmin = isAdmin(session.user);
  const [mine, setting] = await db.batch([
    db
      .select({ venue: bar, maxItems: plans.maxItems, sub: { trialEnd: subscriptions.trialEnd, currentPeriodEnd: subscriptions.currentPeriodEnd, courtesyUntil: subscriptions.courtesyUntil } })
      .from(venueMembers)
      .innerJoin(bar, eq(bar.id, venueMembers.venueId))
      .leftJoin(plans, eq(plans.id, bar.planId))
      .leftJoin(subscriptions, eq(subscriptions.venueId, bar.id))
      .where(eq(venueMembers.userId, session.user.id))
      .limit(1),
    db.select().from(platformSettings).where(eq(platformSettings.key, 'default_grace_days')).limit(1),
  ]);
  let row = mine[0];
  if (!row && superadmin) {
    [row] = await db
      .select({ venue: bar, maxItems: plans.maxItems, sub: { trialEnd: subscriptions.trialEnd, currentPeriodEnd: subscriptions.currentPeriodEnd, courtesyUntil: subscriptions.courtesyUntil } })
      .from(bar)
      .leftJoin(plans, eq(plans.id, bar.planId))
      .leftJoin(subscriptions, eq(subscriptions.venueId, bar.id))
      .where(eq(bar.id, 'bar'))
      .limit(1);
  }
  if (!row) return { session, superadmin, venue: null, canEdit: false, message: '', maxItems: 0, level: 1 };
  const grace = Number(setting[0]?.value) || DEFAULT_GRACE_DAYS;
  const st = superadmin ? { canEdit: true, message: '' } : editState(row.venue, grace, row.sub ?? null);
  return { session, superadmin, venue: row.venue, canEdit: st.canEdit, message: st.message, maxItems: row.maxItems ?? 0, graceDefault: grace, level: superadmin ? 3 : planLevel(row.venue.planId) };
});

/** Signed-in owner of an establishment (read access, even while suspended), or null. */
export async function requireVenue() {
  const a = await getAccess();
  return a && a.venue ? { ...a, venue: a.venue } : null;
}

/** Same, but editing must be allowed by the subscription. Returns `{ error }` otherwise. */
export async function requireVenueEdit() {
  const a = await requireVenue();
  if (!a) return { error: 'Inicia sesión con una cuenta de establecimiento.' } as const;
  if (!a.canEdit) return { error: a.message } as const;
  return a;
}

/** Superadmin session or null. Only they manage plans, subscriptions, invitations and the platform. */
export async function requireSuper() {
  const a = await getAccess();
  return a && a.superadmin ? a : null;
}
