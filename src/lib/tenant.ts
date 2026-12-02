import { eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { bar, platformSettings, plans, venueMembers } from '@/db/schema';
import { isAdmin } from '@/lib/admin';
import { currentSession } from '@/lib/auth';

// Tenant access, decided on the server for every admin page, action and route: who the user is, which establishment
// is theirs (venue_members, never an id sent by the browser) and whether its subscription still allows editing.
// The superadmin is the platform owner (`isAdmin`): they manage the platform and, if they have no establishment of
// their own, the original one ('bar').

export type Venue = typeof bar.$inferSelect;
const DAY = 86_400_000;
export const DEFAULT_GRACE_DAYS = 15;

export const STATUS_LABELS: Record<string, string> = {
  active: 'Activa',
  past_due: 'Pago pendiente',
  suspended: 'Suspendida',
  cancelled: 'Cancelada',
};

/** Whether editing is allowed now: active, or past due inside the grace period. Data is never deleted either way. */
export function editState(v: Pick<Venue, 'status' | 'statusSince' | 'graceDays'>, defaultGrace: number) {
  if (v.status === 'active') return { canEdit: true, message: '' };
  if (v.status === 'past_due') {
    const days = v.graceDays ?? defaultGrace;
    const end = v.statusSince + days * DAY;
    if (Date.now() < end) return { canEdit: true, message: `Pago pendiente: puedes editar hasta el ${new Date(end).toLocaleDateString('es-ES')}.` };
    return { canEdit: false, message: 'El periodo de gracia ha terminado: la edición está desactivada hasta regularizar el pago. Tus datos se conservan.' };
  }
  return {
    canEdit: false,
    message: `Tu suscripción está ${v.status === 'cancelled' ? 'cancelada' : 'suspendida'}: la edición está desactivada. Tus datos se conservan; contacta con el administrador para reactivarla.`,
  };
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
      .select({ venue: bar, maxItems: plans.maxItems })
      .from(venueMembers)
      .innerJoin(bar, eq(bar.id, venueMembers.venueId))
      .leftJoin(plans, eq(plans.id, bar.planId))
      .where(eq(venueMembers.userId, session.user.id))
      .limit(1),
    db.select().from(platformSettings).where(eq(platformSettings.key, 'default_grace_days')).limit(1),
  ]);
  let row = mine[0];
  if (!row && superadmin) {
    [row] = await db
      .select({ venue: bar, maxItems: plans.maxItems })
      .from(bar)
      .leftJoin(plans, eq(plans.id, bar.planId))
      .where(eq(bar.id, 'bar'))
      .limit(1);
  }
  if (!row) return { session, superadmin, venue: null, canEdit: false, message: '', maxItems: 0 };
  const grace = Number(setting[0]?.value) || DEFAULT_GRACE_DAYS;
  const st = superadmin ? { canEdit: true, message: '' } : editState(row.venue, grace);
  return { session, superadmin, venue: row.venue, canEdit: st.canEdit, message: st.message, maxItems: row.maxItems ?? 0 };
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
