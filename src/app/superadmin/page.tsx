import { and, count, desc, eq, gt, gte, isNull, ne, sql, sum } from 'drizzle-orm';

import { AppPage, Card, Stat } from '@/components/ui';
import { db } from '@/db';
import { bar, invitations, payments, subscriptionEvents, subscriptions, visitStats } from '@/db/schema';
import { STATUS_LABELS } from '@/lib/billing';
import { formatPrice } from '@/lib/format';

export const dynamic = 'force-dynamic';

function months(n: number) {
  const out: string[] = [];
  const d = new Date();
  d.setUTCDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(x.toISOString().slice(0, 7));
  }
  return out;
}

function Bars({ title, data, labels, money }: { title: string; data: number[]; labels: string[]; money?: boolean }) {
  const max = Math.max(1, ...data);
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-medium">{title}</p>
      <div className="mt-3 flex h-28 items-end gap-2">
        {data.map((v, i) => (
          <div key={labels[i]} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] text-zinc-500">{money ? formatPrice(v) : v}</span>
            <div className="w-full rounded-t bg-brand/80" style={{ height: `${Math.max(2, (v / max) * 80)}px` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2">{labels.map((l) => <span key={l} className="flex-1 text-center text-[10px] text-zinc-400">{l.slice(5)}/{l.slice(2, 4)}</span>)}</div>
    </div>
  );
}

export default async function Overview() {
  const ms = months(6);
  const from = Date.parse(`${ms[0]}-01T00:00:00Z`);
  const monthStart = Date.parse(`${ms[ms.length - 1]}-01T00:00:00Z`);
  const since = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  const ym = (col: unknown) => sql<string>`strftime('%Y-%m', ${col} / 1000, 'unixepoch')`;
  const [byStatus, mrr, fresh, conv, altas, bajas, convs, income, pending, views, events, trialEnding] = await db.batch([
    db.select({ status: bar.status, n: count() }).from(bar).groupBy(bar.status),
    db.select({ v: sql<number>`coalesce(sum(case when ${subscriptions.interval} = 'year' then ${subscriptions.amountCents} / 12.0 else ${subscriptions.amountCents} end), 0)` }).from(subscriptions).where(sql`${subscriptions.status} in ('active','canceling')`),
    db.select({ n: count() }).from(bar).where(and(gte(bar.createdAt, monthStart), ne(bar.id, 'bar'))),
    db.select({ n: count() }).from(subscriptionEvents).where(and(eq(subscriptionEvents.fromStatus, 'trialing'), eq(subscriptionEvents.toStatus, 'active'))),
    db.select({ m: ym(bar.createdAt), n: count() }).from(bar).where(and(gte(bar.createdAt, from), ne(bar.id, 'bar'))).groupBy(ym(bar.createdAt)),
    db.select({ m: ym(subscriptionEvents.createdAt), n: count() }).from(subscriptionEvents).where(and(gte(subscriptionEvents.createdAt, from), eq(subscriptionEvents.toStatus, 'cancelled'))).groupBy(ym(subscriptionEvents.createdAt)),
    db.select({ m: ym(subscriptionEvents.createdAt), n: count() }).from(subscriptionEvents).where(and(gte(subscriptionEvents.createdAt, from), eq(subscriptionEvents.fromStatus, 'trialing'), eq(subscriptionEvents.toStatus, 'active'))).groupBy(ym(subscriptionEvents.createdAt)),
    db.select({ m: ym(payments.createdAt), n: sum(payments.amountCents) }).from(payments).where(and(gte(payments.createdAt, from), eq(payments.status, 'paid'))).groupBy(ym(payments.createdAt)),
    db.select({ n: count() }).from(invitations).where(and(isNull(invitations.usedAt), isNull(invitations.revokedAt), gt(invitations.expiresAt, Date.now()))),
    db.select({ n: sum(visitStats.count) }).from(visitStats).where(and(eq(visitStats.kind, 'view'), gte(visitStats.day, since))),
    db.select({ e: subscriptionEvents, name: bar.name }).from(subscriptionEvents).innerJoin(bar, eq(bar.id, subscriptionEvents.venueId)).orderBy(desc(subscriptionEvents.createdAt)).limit(12),
    db.select({ n: count() }).from(subscriptions).where(and(eq(subscriptions.status, 'trialing'), gt(subscriptions.trialEnd, Date.now()), sql`${subscriptions.trialEnd} < ${Date.now() + 3 * 86_400_000}`)),
  ]);
  const n = (s: string) => byStatus.find((r) => r.status === s)?.n ?? 0;
  const total = byStatus.reduce((t, r) => t + r.n, 0);
  const series = (rows: { m: string; n: unknown }[]) => ms.map((m) => Number(rows.find((r) => r.m === m)?.n ?? 0));
  const mrrCents = Math.round(Number(mrr[0]?.v ?? 0));
  const trialsAndConv = n('trialing') + (conv[0]?.n ?? 0);
  return (
    <AppPage title="Resumen comercial" description="Estado del negocio de un vistazo.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Establecimientos" value={total} hint={`${fresh[0]?.n ?? 0} nuevos este mes`} />
        <Stat label="En prueba gratuita" value={n('trialing')} hint={`${trialEnding[0]?.n ?? 0} terminan en 3 días`} />
        <Stat label="Suscripciones activas" value={n('active') + n('canceling')} hint={`${n('canceling')} con cancelación programada`} />
        <Stat label="Pagos pendientes" value={n('past_due')} />
        <Stat label="Canceladas" value={n('cancelled')} />
        <Stat label="Suspendidos" value={n('suspended')} />
        <Stat label="MRR" value={formatPrice(mrrCents)} hint="Ingresos mensuales recurrentes" />
        <Stat label="ARR" value={formatPrice(mrrCents * 12)} hint={`Conversiones de prueba a pago: ${conv[0]?.n ?? 0}${trialsAndConv ? ` (${Math.round(((conv[0]?.n ?? 0) / trialsAndConv) * 100)} %)` : ''}`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Bars data={series(altas)} labels={ms} title="Altas por mes" />
        <Bars data={series(bajas)} labels={ms} title="Bajas por mes" />
        <Bars data={series(convs)} labels={ms} title="Conversiones prueba → pago" />
        <Bars data={series(income)} labels={ms} money title="Ingresos cobrados" />
      </div>
      <p className="text-sm text-zinc-500">{Number(views[0]?.n ?? 0)} visitas a cartas en 30 días · {pending[0]?.n ?? 0} invitaciones manuales pendientes</p>
      <Card title="Últimos cambios de estado">
        {events.length === 0 ? <p className="text-zinc-600">Aún no hay cambios.</p> : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {events.map(({ e, name }) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><strong>{name}</strong>: {STATUS_LABELS[e.fromStatus] ?? '—'} → {STATUS_LABELS[e.toStatus] ?? e.toStatus}{e.reason ? <span className="text-zinc-500"> · {e.reason}</span> : null}</span>
                <span className="text-zinc-500">{new Date(e.createdAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppPage>
  );
}
