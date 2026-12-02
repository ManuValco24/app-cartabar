import { eq } from 'drizzle-orm';
import { isTotalumError, totalum } from 'totalum-sdk';

import { db } from '@/db';
import { stripeEvents } from '@/db/schema';
import { adoptCheckout, recordFailed, recordPaid, syncSubscription, venueBySubscription } from '@/lib/billing';

// Payment events, signed and verified on the server. Subscription state changes only come from here (or from the
// provider's own data read after a verified checkout); each event id is processed once.
type Obj = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : 0);

export async function POST(req: Request) {
  let event;
  try {
    event = await totalum.webhooks.verify(await req.text(), req.headers);
  } catch (err) {
    console.error('webhook refused', isTotalumError(err) ? err.errorCode : err);
    return new Response('invalid', { status: 400 });
  }
  const now = Date.now();
  const fresh = await db.insert(stripeEvents).values({ id: event.id, type: event.type, createdAt: now }).onConflictDoNothing().returning({ id: stripeEvents.id });
  if (!fresh.length) return Response.json({ ok: true, duplicate: true });
  const o = ((event.data as { object?: Obj }).object ?? {}) as Obj;
  try {
    console.log('payment event', event.type);
    if (event.type === 'payments.checkout.session.completed') {
      await adoptCheckout(str(o.id));
    } else if (event.type.startsWith('payments.customer.subscription.')) {
      const venueId = await venueBySubscription(str(o.id)); // events of an old, replaced subscription match nothing
      if (venueId) await syncSubscription(venueId);
    } else if (event.type.startsWith('payments.invoice.')) {
      const venueId = await venueBySubscription(str(o.subscription));
      if (venueId) {
        if (event.type.endsWith('payment_failed')) {
          await recordFailed(venueId, str(o.id) || event.id, num(o.amount_due));
          await syncSubscription(venueId);
        } else if (event.type.endsWith('.paid') || event.type.endsWith('payment_succeeded')) {
          const paid = num(o.amount_paid);
          if (paid > 0) await recordPaid(venueId, str(o.id), paid, null, { id: str(o.id), number: str(o.number), hostedUrl: str(o.hosted_invoice_url), pdfUrl: str(o.invoice_pdf) });
          await syncSubscription(venueId);
        }
      }
    }
  } catch (err) {
    console.error('payment event failed', event.type, err);
    await db.delete(stripeEvents).where(eq(stripeEvents.id, event.id)); // the retry may process it
    return new Response('error', { status: 500 });
  }
  return Response.json({ ok: true });
}
