import { asc, desc, eq } from 'drizzle-orm';

import { SubscriptionActions } from './actions-ui';

import { AppPage, Badge, Card } from '@/components/ui';
import { db } from '@/db';
import { payments, plans, subscriptions } from '@/db/schema';
import { daysLeft, displayStatus, fmtDate, intervalLabel, STATUS_LABELS, STATUS_TONES } from '@/lib/billing';
import { formatPrice } from '@/lib/format';
import { requireVenue } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi suscripción' };

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-zinc-100 py-2 text-sm last:border-0"><dt className="text-zinc-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
);

export default async function MySubscription({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; pending?: string }> }) {
  const a = await requireVenue();
  if (!a) return null;
  const q = await searchParams;
  const v = a.venue;
  const [[sub], planRows, pays] = await db.batch([
    db.select().from(subscriptions).where(eq(subscriptions.venueId, v.id)).limit(1),
    db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder)).limit(20),
    db.select().from(payments).where(eq(payments.venueId, v.id)).orderBy(desc(payments.createdAt)).limit(24),
  ]);
  const plan = planRows.find((p) => p.id === (sub?.planId ?? v.planId));
  const status = displayStatus(v, a.graceDefault ?? 15);
  const trialLeft = sub?.status === 'trialing' ? daysLeft(sub.trialEnd) : 0;
  const nextCharge = sub?.status === 'trialing' || sub?.status === 'active' || sub?.status === 'past_due';
  const until = fmtDate(sub?.status === 'canceling' || sub?.status === 'trialing' || sub?.status === 'active' ? sub.currentPeriodEnd : null);
  return (
    <AppPage title="Mi suscripción" description="Tu plan, tus pagos y tus facturas.">
      {q.ok ? <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">Listo: tu suscripción se ha actualizado.</p> : null}
      {q.pending ? <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Estamos confirmando tu pago. Recarga la página en unos segundos.</p> : null}
      {q.error ? <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">No hemos podido confirmar el pago. Si te han cobrado, aparecerá aquí en unos minutos.</p> : null}
      {sub?.status === 'trialing' && trialLeft <= 3 ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
          {trialLeft <= 1 ? 'Hoy termina tu prueba gratuita.' : `Te quedan ${trialLeft} días de prueba.`} Después se cobrará {formatPrice(sub.amountCents)}. Puedes cancelar antes sin coste.
        </p>
      ) : null}
      <Card title={<span className="flex flex-wrap items-center gap-2">Estado <Badge tone={STATUS_TONES[status] ?? 'gray'}>{STATUS_LABELS[status] ?? status}</Badge></span>}>
        {sub?.status === 'trialing' ? (
          <p className="mb-4 text-2xl font-semibold">{trialLeft} {trialLeft === 1 ? 'día' : 'días'} de prueba restantes</p>
        ) : null}
        <dl>
          <Row k="Plan contratado" v={plan?.name ?? (sub?.status === 'incomplete' ? 'Sin activar' : '—')} />
          <Row k="Periodicidad" v={sub?.stripeSubscriptionId ? intervalLabel(sub.interval) : '—'} />
          <Row k="Fecha de alta" v={fmtDate(v.createdAt)} />
          <Row k="Inicio de la prueba" v={fmtDate(sub?.trialStart)} />
          <Row k="Fin de la prueba" v={sub?.trialStart ? fmtDate(sub.trialEnd) : '—'} />
          <Row k="Próxima fecha de cobro" v={nextCharge ? fmtDate(sub?.currentPeriodEnd) : 'Sin cobros previstos'} />
          <Row k="Importe de la próxima renovación" v={nextCharge && sub?.amountCents ? `${formatPrice(sub.amountCents)} / ${sub.interval === 'year' ? 'año' : 'mes'}` : '—'} />
          <Row k="Método de pago" v={sub?.stripeCustomerId ? 'Registrado de forma segura en la pasarela de pago' : 'Aún no hay ninguno'} />
        </dl>
        {sub?.status === 'canceling' ? <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Cancelada: seguirás con acceso hasta el {until}. No se te cobrará más.</p> : null}
        {v.status === 'suspended' ? <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Tu cuenta está suspendida. Contacta con soporte.</p> : null}
      </Card>
      {v.status !== 'suspended' ? (
        <Card title="Gestionar">
          <SubscriptionActions
            currentInterval={sub?.interval ?? 'month'}
            currentPlanId={sub?.planId ?? null}
            hasCustomer={!!sub?.stripeCustomerId}
            hasSub={!!sub?.stripeSubscriptionId}
            plans={planRows.map((p) => ({ id: p.id, name: p.name, month: `${formatPrice(p.priceCents)}/mes`, year: p.priceYearCents ? `${formatPrice(p.priceYearCents)}/año` : null, hasYear: p.priceYearCents > 0 }))}
            status={sub?.status ?? 'incomplete'}
            until={until}
          />
        </Card>
      ) : null}
      <Card title="Historial de pagos">
        {pays.length === 0 ? <p className="text-sm text-zinc-600">Todavía no hay pagos. Durante la prueba no se cobra nada.</p> : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {pays.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{fmtDate(p.createdAt)} · {formatPrice(p.amountCents)} {p.status === 'failed' ? <Badge tone="red">Fallido</Badge> : <Badge tone="green">Pagado</Badge>}</span>
                <span className="flex gap-3">
                  {p.hostedUrl ? <a className="text-brand underline" href={p.hostedUrl} rel="noreferrer" target="_blank">Ver factura</a> : null}
                  {p.pdfUrl ? <a className="text-brand underline" href={p.pdfUrl} rel="noreferrer" target="_blank">Descargar PDF</a> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-zinc-500">Las facturas aparecen aquí cuando la pasarela de pago las emite; también puedes verlas desde «Actualizar método de pago».</p>
      </Card>
    </AppPage>
  );
}
