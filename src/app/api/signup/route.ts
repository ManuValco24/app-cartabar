import { and, eq, gt, isNull } from 'drizzle-orm';

import { db } from '@/db';
import { bar, invitations, plans, subscriptions, users } from '@/db/schema';
import { adminEmails } from '@/lib/admin';
import { hashToken, newToken } from '@/lib/invite';
import { uid } from '@/lib/billing';

// Public: step 1 of the self-service sign-up. It validates the data, creates the establishment (status 'incomplete')
// and a single-use invitation for that e-mail, and returns its token: the browser then creates the account with it
// (the database still refuses any user without an open invitation). Nothing is paid or activated here.

const s = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

function slugify(name: string) {
  return (
    name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'bar'
  );
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: 'Datos no válidos.' }, { status: 400 });
  const name = s(b.name, 80);
  const ownerName = s(b.ownerName, 100);
  const email = s(b.email, 120).toLowerCase();
  const phone = s(b.phone, 30);
  const billingName = s(b.billingName, 120);
  const billingTaxId = s(b.billingTaxId, 30);
  const billingAddress = s(b.billingAddress, 250);
  const planId = s(b.planId, 40);
  const interval = b.interval === 'year' ? 'year' : 'month';
  if (!name || !ownerName || !phone || !billingName || !billingTaxId || !billingAddress) return Response.json({ error: 'Rellena todos los campos.' }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ error: 'Escribe un correo válido.' }, { status: 400 });
  if (b.accepted !== true) return Response.json({ error: 'Debes aceptar las condiciones del servicio, la política de privacidad y las condiciones de contratación.' }, { status: 400 });
  const [plan] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.active, true))).limit(1);
  if (!plan) return Response.json({ error: 'Ese plan no está disponible.' }, { status: 400 });
  if (interval === 'year' && plan.priceYearCents <= 0) return Response.json({ error: 'Ese plan no tiene precio anual.' }, { status: 400 });
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (taken || adminEmails().includes(email)) return Response.json({ error: 'Ya existe una cuenta con ese correo. Inicia sesión.' }, { status: 409 });

  const now = Date.now();
  // a previous unfinished try with the same e-mail: reuse its establishment instead of piling up new ones
  const [open] = await db
    .select({ id: invitations.id, venueId: invitations.venueId })
    .from(invitations)
    .where(and(eq(invitations.email, email), isNull(invitations.usedAt), isNull(invitations.revokedAt), gt(invitations.expiresAt, now)))
    .limit(1);
  const token = newToken();
  const venueFields = { name, planId, phone: '', ownerName, ownerEmail: email, ownerPhone: phone, billingName, billingTaxId, billingAddress, termsAcceptedAt: now, updatedAt: now };
  if (open) {
    await db.batch([
      db.update(bar).set(venueFields).where(eq(bar.id, open.venueId)),
      db.update(invitations).set({ tokenHash: await hashToken(token), expiresAt: now + 3_600_000 }).where(eq(invitations.id, open.id)),
    ]);
  } else {
    const venueId = uid();
    let slug = slugify(name);
    const [dup] = await db.select({ id: bar.id }).from(bar).where(eq(bar.slug, slug)).limit(1);
    if (dup) slug = `${slug}-${venueId.slice(0, 4)}`;
    await db.batch([
      db.insert(bar).values({ id: venueId, slug, status: 'incomplete', statusSince: now, createdAt: now, ...venueFields }),
      db.insert(subscriptions).values({ venueId, planId, interval, status: 'incomplete', createdAt: now, updatedAt: now }),
      db.insert(invitations).values({ id: uid(), email, tokenHash: await hashToken(token), venueId, expiresAt: now + 3_600_000, createdBy: 'self-service', createdAt: now }),
    ]);
  }
  console.log('self-service sign-up started');
  return Response.json({ token });
}
