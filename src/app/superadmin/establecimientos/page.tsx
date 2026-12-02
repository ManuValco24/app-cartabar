import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm';
import Link from 'next/link';

import { AppPage, Badge, button, Card, input } from '@/components/ui';
import { db } from '@/db';
import { bar, plans, subscriptions, users, venueMembers } from '@/db/schema';
import { DEFAULT_GRACE_DAYS, displayStatus, fmtDate, intervalLabel, STATUS_LABELS, STATUS_TONES } from '@/lib/billing';
import { formatPrice } from '@/lib/format';
import { platformNumber } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
const PAGE = 25;
const SORTS = { date: bar.createdAt, name: bar.name, plan: plans.name, status: bar.status } as const;

export default async function Venues({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const term = (q.q ?? '').trim().toLowerCase().slice(0, 60);
  const sortKey = (q.sort && q.sort in SORTS ? q.sort : 'date') as keyof typeof SORTS;
  const dir = q.dir === 'asc' ? asc : desc;
  const page = Math.max(0, Math.floor(Number(q.page) || 0));
  const where = and(
    term ? or(like(sql`lower(${bar.name})`, `%${term}%`), like(sql`lower(${bar.ownerName})`, `%${term}%`), like(sql`lower(${bar.ownerEmail})`, `%${term}%`)) : undefined,
    q.status ? eq(bar.status, q.status) : undefined,
    q.plan ? eq(bar.planId, q.plan) : undefined,
  );
  const [rows, planRows, grace] = await Promise.all([
    db
      .select({ v: bar, sub: subscriptions, plan: plans.name, memberEmail: users.email })
      .from(bar)
      .leftJoin(subscriptions, eq(subscriptions.venueId, bar.id))
      .leftJoin(plans, eq(plans.id, bar.planId))
      .leftJoin(venueMembers, eq(venueMembers.venueId, bar.id))
      .leftJoin(users, eq(users.id, venueMembers.userId))
      .where(where)
      .orderBy(dir(SORTS[sortKey]), asc(bar.id))
      .limit(PAGE + 1)
      .offset(page * PAGE),
    db.select({ id: plans.id, name: plans.name }).from(plans).limit(50),
    platformNumber('default_grace_days', DEFAULT_GRACE_DAYS),
  ]);
  const shown = rows.slice(0, PAGE);
  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(term ? { q: term } : {}), ...(q.status ? { status: q.status } : {}), ...(q.plan ? { plan: q.plan } : {}), sort: sortKey, ...(q.dir ? { dir: q.dir } : {}), ...over });
    return `/superadmin/establecimientos?${p.toString()}`;
  };
  const sortLink = (key: string, label: string) => <Link className="hover:underline" href={href({ sort: key, dir: sortKey === key && q.dir !== 'asc' ? 'asc' : 'desc', page: '0' })}>{label}{sortKey === key ? (q.dir === 'asc' ? ' ↑' : ' ↓') : ''}</Link>;
  return (
    <AppPage title="Establecimientos" description="Todos los bares y restaurantes registrados.">
      <Card>
        <form className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]" method="get">
          <input className={input} defaultValue={term} name="q" placeholder="Buscar por nombre, responsable o correo" />
          <select className={input} defaultValue={q.status ?? ''} name="status"><option value="">Todos los estados</option>{Object.entries(STATUS_LABELS).filter(([k]) => k !== 'grace').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select className={input} defaultValue={q.plan ?? ''} name="plan"><option value="">Todos los planes</option>{planRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <button className={`${button.primary} mt-1.5`} type="submit">Filtrar</button>
        </form>
      </Card>
      <Card>
        {shown.length === 0 ? <p className="text-zinc-600">No hay establecimientos con esos filtros.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-zinc-500">
                <tr>
                  <th className="py-2 pr-3">{sortLink('name', 'Establecimiento')}</th>
                  <th className="hidden py-2 pr-3 md:table-cell">Responsable</th>
                  <th className="hidden py-2 pr-3 lg:table-cell">{sortLink('date', 'Alta')}</th>
                  <th className="py-2 pr-3">{sortLink('status', 'Estado')}</th>
                  <th className="hidden py-2 pr-3 sm:table-cell">{sortLink('plan', 'Plan')}</th>
                  <th className="hidden py-2 pr-3 xl:table-cell">Fin prueba / renovación</th>
                  <th className="hidden py-2 xl:table-cell">Último pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {shown.map(({ v, sub, plan, memberEmail }) => {
                  const st = displayStatus(v, grace);
                  return (
                    <tr key={v.id}>
                      <td className="py-3 pr-3">
                        <Link className="font-medium text-brand hover:underline" href={`/superadmin/establecimientos/${v.id}`}>{v.name}</Link>
                        <p className="text-xs text-zinc-500 md:hidden">{v.ownerEmail || memberEmail}</p>
                      </td>
                      <td className="hidden py-3 pr-3 md:table-cell">{v.ownerName || '—'}<p className="text-xs text-zinc-500">{v.ownerEmail || memberEmail}</p></td>
                      <td className="hidden py-3 pr-3 lg:table-cell">{fmtDate(v.createdAt)}</td>
                      <td className="py-3 pr-3"><Badge tone={STATUS_TONES[st] ?? 'gray'}>{STATUS_LABELS[st] ?? st}</Badge></td>
                      <td className="hidden py-3 pr-3 sm:table-cell">{plan ?? '—'}{sub?.amountCents ? <p className="text-xs text-zinc-500">{formatPrice(sub.amountCents)} {intervalLabel(sub.interval)}</p> : null}</td>
                      <td className="hidden py-3 pr-3 xl:table-cell">{sub?.status === 'trialing' ? `Prueba: ${fmtDate(sub.trialEnd)}` : sub?.currentPeriodEnd ? fmtDate(sub.currentPeriodEnd) : '—'}</td>
                      <td className="hidden py-3 xl:table-cell">{sub?.lastPaymentAt ? `${fmtDate(sub.lastPaymentAt)} · ${formatPrice(sub.lastPaymentCents ?? 0)}` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex justify-between text-sm">
          {page > 0 ? <Link className="text-brand underline" href={href({ page: String(page - 1) })}>← Anteriores</Link> : <span />}
          {rows.length > PAGE ? <Link className="text-brand underline" href={href({ page: String(page + 1) })}>Siguientes →</Link> : null}
        </div>
      </Card>
    </AppPage>
  );
}
