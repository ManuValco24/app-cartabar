'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { totalum } from 'totalum-sdk';

import { db } from '@/db';
import { subscriptions } from '@/db/schema';
import { fmtDate, logActivity, syncSubscription } from '@/lib/billing';
import { requireVenue } from '@/lib/tenant';

// The establishment's own owner cancels or resumes their subscription (never someone else's: the venue comes from the
// session). Access continues until the paid or trial period ends; no data is deleted.
export type SubResult = { ok?: boolean; error?: string; message?: string };

async function change(cancel: boolean): Promise<SubResult> {
  const a = await requireVenue();
  if (!a) return { error: 'Inicia sesión.' };
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.venueId, a.venue.id)).limit(1);
  if (!sub?.stripeSubscriptionId) return { error: 'Todavía no tienes una suscripción.' };
  try {
    await totalum.payments.subscriptions.update(sub.stripeSubscriptionId, { cancelAtPeriodEnd: cancel });
    const r = await syncSubscription(a.venue.id);
    await logActivity(a.venue.id, a.session.user.id, cancel ? 'cancel_requested' : 'cancel_undone', '');
    revalidatePath('/admin/suscripcion');
    return {
      ok: true,
      message: cancel
        ? `Suscripción cancelada. No se te cobrará más y seguirás con acceso hasta el ${fmtDate(r?.periodEnd)}.`
        : 'Hemos reactivado tu suscripción: se renovará con normalidad.',
    };
  } catch (err) {
    console.error('subscription change failed', err);
    return { error: 'No hemos podido completar el cambio. Inténtalo de nuevo.' };
  }
}

export const cancelSubscription = async () => change(true);
export const resumeSubscription = async () => change(false);
