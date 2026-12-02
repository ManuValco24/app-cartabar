import { asc, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { addNote, closeUserSessions, extendTrial, reactivateVenue, revokeAccess, setVenuePlan, suspendVenue } from '../../actions';

import { AppPage, Badge, button, Card, input } from '@/components/ui';
import { db } from '@/db';
import { activityLog, bar, emailLog, payments, plans, subscriptionEvents, subscriptions, users, venueMembers } from '@/db/schema';
import { DEFAULT_GRACE_DAYS, displayStatus, fmtDate, intervalLabel, MAIL_LABELS, STATUS_LABELS, STATUS_TONES, type MailKind } from '@/lib/billing';
import { formatPrice } from '@/lib/format';
import { platformNumber } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between gap-4 border-b border-zinc-100 py-2 text-sm last:border-0"><dt className="text-zinc-500">{k}</dt><dd className="text-right font-medium">{v || '—'}</dd></div>;
const ACTIONS: Record<string, string> = { suspended: 'Suspendido', reactivated: 'Reactivado', plan_set_manually: 'Plan cambiado a mano', trial_extended: 'Acceso ampliado', note: 'Nota', cancel_requested: 'Cancelación pedida por el cliente', cancel_undone: 'Cancelación revocada', plan_changed: 'Cambio de plan' };

export default async function Venue({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [[v], [sub], planRows, pays, log, events, mails, members, grace] = await Promise.all([
    db.select().from(bar).where(eq(bar.id, id)).limit(1),
    db.select().from(subscriptions).where(eq(subscriptions.venueId, id)).limit(1),
    db.select({ id: plans.id, name: plans.name }).from(plans).orderBy(asc(plans.sortOrder)).limit(50),
    db.select().from(payments).where(eq(payments.venueId, id)).orderBy(desc(payments.createdAt)).limit(30),
    db.select().from(activityLog).where(eq(activityLog.venueId, id)).orderBy(desc(activityLog.createdAt)).limit(40),
    db.select().from(subscriptionEvents).where(eq(subscriptionEvents.venueId, id)).orderBy(desc(subscriptionEvents.createdAt)).limit(15),
    db.select().from(emailLog).where(eq(emailLog.venueId, id)).orderBy(desc(emailLog.createdAt)).limit(15),
    db.select({ userId: users.id, email: users.email }).from(venueMembers).innerJoin(users, eq(users.id, venueMembers.userId)).where(eq(venueMembers.venueId, id)).limit(10),
    platformNumber('default_grace_days', DEFAULT_GRACE_DAYS),
  ]);
  if (!v) notFound();
  const st = displayStatus(v, grace);
  const failed = pays.filter((p) => p.status === 'failed');
  const link = id === 'bar' ? '/' : `/c/${v.slug}`;
  return (
    <AppPage
      action={<Link className={button.secondary} href={link} target="_blank">Ver carta pública</Link>}
      description={<Link className="text-brand underline" href="/superadmin/establecimientos">← Todos los establecimientos</Link>}
      title={<span className="flex flex-wrap items-center gap-3">{v.name} <Badge tone={STATUS_TONES[st] ?? 'gray'}>{STATUS_LABELS[st] ?? st}</Badge></span>}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Datos del cliente">
          <dl>
            <Row k="Responsable" v={v.ownerName} />
            <Row k="Correo" v={v.ownerEmail || members[0]?.email} />
            <Row k="Teléfono" v={v.ownerPhone} />
            <Row k="Razón social / facturación" v={v.billingName} />
            <Row k="NIF / CIF" v={v.billingTaxId} />
            <Row k="Dirección fiscal" v={v.billingAddress} />
            <Row k="Registro" v={fmtDate(v.createdAt)} />
            <Row k="Condiciones aceptadas" v={v.termsAcceptedAt ? fmtDate(v.termsAcceptedAt) : 'Alta manual'} />
          </dl>
        </Card>
        <Card title="Plan y suscripción">
          <dl>
            <Row k="Plan" v={planRows.find((p) => p.id === v.planId)?.name} />
            <Row k="Periodicidad" v={sub?.stripeSubscriptionId ? intervalLabel(sub.interval) : ''} />
            <Row k="Importe" v={sub?.amountCents ? formatPrice(sub.amountCents) : ''} />
            <Row k="Inicio de prueba" v={sub?.trialStart ? fmtDate(sub.trialStart) : ''} />
            <Row k="Fin de prueba" v={sub?.trialStart ? fmtDate(sub.trialEnd) : ''} />
            <Row k="Próxima renovación" v={sub?.currentPeriodEnd ? fmtDate(sub.currentPeriodEnd) : ''} />
            <Row k="Último pago" v={sub?.lastPaymentAt ? `${fmtDate(sub.lastPaymentAt)} · ${formatPrice(sub.lastPaymentCents ?? 0)}` : ''} />
            <Row k="Acceso extra hasta" v={sub?.courtesyUntil ? fmtDate(sub.courtesyUntil) : ''} />
          </dl>
        </Card>
      </div>
      <Card title="Acciones">
        <div className="grid gap-5 lg:grid-cols-2">
          <form action={setVenuePlan} className="grid gap-2">
            <input name="venueId" type="hidden" value={v.id} />
            <p className="text-sm font-medium">Cambiar plan manualmente</p>
            <select className={input} defaultValue={v.planId ?? ''} name="planId"><option value="">Sin plan</option>{planRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <input className={input} defaultValue={v.graceDays ?? ''} min={0} name="graceDays" placeholder="Días de gracia (vacío = general)" type="number" />
            <button className={button.secondary} type="submit">Guardar plan</button>
            <p className="text-xs text-zinc-500">Cambia los límites y funciones del cliente; el importe que cobra la pasarela de pago no cambia.</p>
          </form>
          <form action={extendTrial} className="grid content-start gap-2">
            <input name="venueId" type="hidden" value={v.id} />
            <p className="text-sm font-medium">Ampliar excepcionalmente el acceso</p>
            <input className={input} defaultValue={7} max={60} min={1} name="days" type="number" />
            <button className={button.secondary} disabled={!sub} type="submit">Ampliar acceso (días)</button>
            <p className="text-xs text-zinc-500">Mantiene el panel abierto esos días más. La fecha de cobro de la prueba en la pasarela no se mueve.</p>
          </form>
          <form action={v.status === 'suspended' ? reactivateVenue : suspendVenue} className="grid content-start gap-2">
            <input name="venueId" type="hidden" value={v.id} />
            <p className="text-sm font-medium">{v.status === 'suspended' ? 'Reactivar acceso' : 'Suspender acceso'}</p>
            <input className={input} name="reason" placeholder="Motivo" />
            <button className={v.status === 'suspended' ? button.primary : button.secondary} type="submit">{v.status === 'suspended' ? 'Reactivar' : 'Suspender'}</button>
          </form>
          <form action={addNote} className="grid content-start gap-2">
            <input name="venueId" type="hidden" value={v.id} />
            <p className="text-sm font-medium">Nota interna</p>
            <textarea className={input} name="note" rows={2} required />
            <button className={button.secondary} type="submit">Añadir nota</button>
          </form>
        </div>
        <div className="mt-5 border-t border-zinc-100 pt-4">
          <p className="text-sm font-medium">Usuarios</p>
          {members.map((m) => (
            <div key={m.userId} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{m.email}</span>
              <span className="flex gap-2">
                <form action={closeUserSessions}><input name="userId" type="hidden" value={m.userId} /><button className={button.secondary} type="submit">Cerrar sesiones</button></form>
                <form action={revokeAccess}><input name="userId" type="hidden" value={m.userId} /><button className={button.secondary} type="submit">Revocar acceso</button></form>
              </span>
            </div>
          ))}
          {members.length === 0 ? <p className="mt-1 text-sm text-zinc-500">Sin usuarios todavía.</p> : null}
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Historial de pagos">
          {pays.length === 0 ? <p className="text-sm text-zinc-600">Sin pagos.</p> : <ul className="divide-y divide-zinc-100 text-sm">{pays.map((p) => <li key={p.id} className="flex justify-between gap-2 py-2"><span>{fmtDate(p.createdAt)} · {formatPrice(p.amountCents)}</span><Badge tone={p.status === 'paid' ? 'green' : 'red'}>{p.status === 'paid' ? 'Pagado' : 'Fallido'}</Badge></li>)}</ul>}
        </Card>
        <Card title="Incidencias de pago">
          {failed.length === 0 && st !== 'past_due' && st !== 'grace' ? <p className="text-sm text-zinc-600">Sin incidencias.</p> : <ul className="space-y-1 text-sm">{failed.map((p) => <li key={p.id}>{fmtDate(p.createdAt)} · cobro fallido de {formatPrice(p.amountCents)}</li>)}{st === 'past_due' || st === 'grace' ? <li className="text-red-700">Pago pendiente desde {fmtDate(v.statusSince)}.</li> : null}</ul>}
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Historial de actividad y notas">
          {log.length === 0 ? <p className="text-sm text-zinc-600">Sin actividad.</p> : <ul className="space-y-2 text-sm">{log.map((l) => <li key={l.id}><b>{ACTIONS[l.action] ?? l.action}</b> · <span className="text-zinc-500">{new Date(l.createdAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}</span>{l.detail ? <p className="whitespace-pre-wrap text-zinc-700">{l.detail}</p> : null}</li>)}</ul>}
        </Card>
        <Card title="Cambios de estado y avisos">
          <ul className="space-y-1 text-sm text-zinc-600">
            {events.map((e) => <li key={e.id}>{fmtDate(e.createdAt)} · {STATUS_LABELS[e.fromStatus] ?? '—'} → {STATUS_LABELS[e.toStatus] ?? e.toStatus}{e.reason ? ` · ${e.reason}` : ''}</li>)}
            {mails.map((m) => <li key={m.id}>{fmtDate(m.createdAt)} · correo «{MAIL_LABELS[m.kind as MailKind] ?? m.kind}» {m.status === 'sent' ? 'enviado' : `con error: ${m.error}`}</li>)}
          </ul>
        </Card>
      </div>
    </AppPage>
  );
}
