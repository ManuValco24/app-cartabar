import { totalum } from 'totalum-sdk';

import { adoptCheckout } from '@/lib/billing';
import { requireVenue } from '@/lib/tenant';

// The payment page sends the customer back here. The session is read from the provider (not trusted from the URL)
// and must belong to the signed-in establishment; the webhook does the same work, so doing it twice changes nothing.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const a = await requireVenue();
  const back = (q: string) => Response.redirect(new URL(`/admin/suscripcion?${q}`, req.url), 303);
  if (!a) return Response.redirect(new URL('/login', req.url), 303);
  try {
    const id = u.searchParams.get('session_id') ?? '';
    const s = await totalum.payments.getCheckout(id);
    if (s.metadata?.venueId !== a.venue.id) return back('error=1');
    const done = await adoptCheckout(id);
    return back(done ? 'ok=1' : 'pending=1');
  } catch (err) {
    console.error('billing return failed', err);
    return back('error=1');
  }
}
