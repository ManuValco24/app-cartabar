import { and, eq } from 'drizzle-orm';
import { isTotalumError, totalum } from 'totalum-sdk';

import { db } from '@/db';
import { plans, subscriptions } from '@/db/schema';
import { DAY, trialDaysFor } from '@/lib/billing';
import { requireVenue } from '@/lib/tenant';

// Signed-in owner of an establishment: opens the payment page for a plan (new subscription or a plan/period change).
// Price and trial come from the database, never from the browser.
export async function POST(req: Request) {
  const a = await requireVenue();
  if (!a) return Response.json({ error: 'Inicia sesión.' }, { status: 401 });
  if (a.venue.status === 'suspended') return Response.json({ error: 'Tu cuenta está suspendida.' }, { status: 403 });
  const b = (await req.json().catch(() => null)) as { planId?: string; interval?: string } | null;
  const interval = b?.interval === 'year' ? 'year' : 'month';
  const [plan] = await db.select().from(plans).where(and(eq(plans.id, String(b?.planId ?? '')), eq(plans.active, true))).limit(1);
  if (!plan) return Response.json({ error: 'Ese plan no está disponible.' }, { status: 400 });
  const unit = interval === 'year' ? plan.priceYearCents : plan.priceCents;
  if (unit <= 0) return Response.json({ error: 'Ese plan no tiene ese periodo.' }, { status: 400 });
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.venueId, a.venue.id)).limit(1);
  const live = !!sub?.stripeSubscriptionId && ['trialing', 'active', 'canceling', 'past_due'].includes(sub.status);
  let trialDays = 0;
  if (live && sub.status === 'trialing' && sub.trialEnd && sub.trialEnd > Date.now()) trialDays = Math.ceil((sub.trialEnd - Date.now()) / DAY); // a change keeps the trial left
  else if (!sub?.trialStart) trialDays = await trialDaysFor(plan); // the free trial is given once
  let origin = new URL(req.url).origin;
  if (origin.startsWith('http://localhost') && process.env.NEXT_PUBLIC_APP_URL) origin = process.env.NEXT_PUBLIC_APP_URL;
  try {
    const { url } = await totalum.payments.createCheckout({
      mode: 'subscription',
      lineItems: [{ name: `${plan.name} (${interval === 'year' ? 'anual' : 'mensual'})`, unitAmount: unit, currency: 'eur', quantity: 1, recurring: { interval } }],
      customerEmail: sub?.stripeCustomerId ? undefined : a.venue.ownerEmail || a.session.user.email,
      customerId: sub?.stripeCustomerId ?? undefined,
      trialDays: trialDays > 0 ? trialDays : undefined,
      clientReferenceId: a.venue.id,
      metadata: {
        venueId: a.venue.id,
        planId: plan.id,
        interval,
        amountCents: String(unit),
        trialDays: String(trialDays),
        ...(live && sub.stripeSubscriptionId ? { changeFrom: sub.stripeSubscriptionId } : {}),
      },
      successUrl: `${origin}/api/billing/return?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/admin/suscripcion`,
    });
    console.log('checkout created', a.venue.id, plan.id, interval);
    return Response.json({ url });
  } catch (err) {
    console.error('checkout failed', err);
    if (isTotalumError(err) && (err.errorCode === 'PAYMENTS_NOT_ENABLED' || err.errorCode === 'PAYMENTS_LIVE_ONBOARDING_REQUIRED'))
      return Response.json({ error: 'Los pagos aún no están disponibles. Inténtalo más tarde.' }, { status: 503 });
    return Response.json({ error: 'No hemos podido abrir la página de pago.' }, { status: 502 });
  }
}
