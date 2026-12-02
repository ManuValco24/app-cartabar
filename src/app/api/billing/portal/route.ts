import { eq } from 'drizzle-orm';
import { totalum } from 'totalum-sdk';

import { db } from '@/db';
import { subscriptions } from '@/db/schema';
import { requireVenue } from '@/lib/tenant';

// Signed-in owner: the provider's page to change the card and see invoices.
export async function POST(req: Request) {
  const a = await requireVenue();
  if (!a) return Response.json({ error: 'Inicia sesión.' }, { status: 401 });
  const [sub] = await db.select({ c: subscriptions.stripeCustomerId }).from(subscriptions).where(eq(subscriptions.venueId, a.venue.id)).limit(1);
  if (!sub?.c) return Response.json({ error: 'Aún no tienes método de pago.' }, { status: 404 });
  let origin = new URL(req.url).origin;
  if (origin.startsWith('http://localhost') && process.env.NEXT_PUBLIC_APP_URL) origin = process.env.NEXT_PUBLIC_APP_URL;
  try {
    const { url } = await totalum.payments.customerPortalLink({ customerId: sub.c, returnUrl: `${origin}/admin/suscripcion` });
    return Response.json({ url });
  } catch (err) {
    console.error('portal failed', err);
    return Response.json({ error: 'No hemos podido abrir la página.' }, { status: 502 });
  }
}
