'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { cancelSubscription, resumeSubscription } from './actions';

import { button } from '@/components/ui';

type PlanOpt = { id: string; name: string; month: string; year: string | null; hasYear: boolean };

// Stripe's pages cannot open inside a frame: they open in a new tab.
async function openPage(path: string, body: unknown, setError: (e: string) => void, setBusy: (b: boolean) => void) {
  setBusy(true);
  setError('');
  const tab = window.open('', '_blank');
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) throw new Error(data.error || 'No se ha podido abrir.');
    if (tab) tab.location.href = data.url;
    else window.location.href = data.url;
  } catch (e) {
    tab?.close();
    setError(e instanceof Error ? e.message : 'Error');
  } finally {
    setBusy(false);
  }
}

export function SubscriptionActions(props: {
  hasSub: boolean;
  status: string;
  currentPlanId: string | null;
  currentInterval: string;
  plans: PlanOpt[];
  until: string;
  hasCustomer: boolean;
}) {
  const router = useRouter();
  const [planId, setPlanId] = useState(props.currentPlanId ?? props.plans[0]?.id ?? '');
  const [interval, setIntervalValue] = useState(props.currentInterval);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState(false);
  const plan = props.plans.find((p) => p.id === planId);
  const live = ['trialing', 'active', 'canceling', 'past_due'].includes(props.status);
  const unchanged = live && planId === props.currentPlanId && interval === props.currentInterval;

  async function run(fn: typeof cancelSubscription) {
    setBusy(true);
    setError('');
    const r = await fn();
    setBusy(false);
    setConfirming(false);
    if (r.error) setError(r.error);
    else {
      setNotice(r.message ?? '');
      router.refresh();
    }
  }

  return (
    <div className="grid gap-5">
      {!props.plans.length ? <p className="text-sm text-zinc-600">No hay planes disponibles ahora mismo.</p> : (
        <div className="grid gap-3 rounded-xl border border-zinc-200 p-4">
          <p className="font-medium">{live ? 'Cambiar de plan o de periodicidad' : props.hasSub && props.status !== 'incomplete' ? 'Volver a suscribirte' : 'Activar mi prueba gratuita'}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm">Plan
              <select className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2" value={planId} onChange={(e) => { setPlanId(e.target.value); if (!props.plans.find((p) => p.id === e.target.value)?.hasYear) setIntervalValue('month'); }}>
                {props.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="text-sm">Periodicidad
              <select className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2" value={interval} onChange={(e) => setIntervalValue(e.target.value)}>
                <option value="month">Mensual · {plan?.month}</option>
                {plan?.hasYear ? <option value="year">Anual · {plan.year}</option> : null}
              </select>
            </label>
          </div>
          <div>
            <button className={button.primary} disabled={busy || unchanged} onClick={() => openPage('/api/billing/checkout', { planId, interval }, setError, setBusy)} type="button">
              {live ? 'Cambiar plan' : props.status === 'incomplete' ? 'Activar prueba gratuita' : 'Suscribirme'}
            </button>
            <p className="mt-2 text-xs text-zinc-500">Se abre la página de pago segura en una pestaña nueva. {live ? 'Al cambiar, la nueva suscripción sustituye a la actual y se conserva la prueba que te quede.' : 'No se cobra nada durante la prueba.'}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {props.hasCustomer ? <button className={button.secondary} disabled={busy} onClick={() => openPage('/api/billing/portal', {}, setError, setBusy)} type="button">Actualizar método de pago</button> : null}
        {props.status === 'canceling' ? <button className={button.secondary} disabled={busy} onClick={() => run(resumeSubscription)} type="button">Reactivar suscripción</button> : null}
        {['trialing', 'active', 'past_due'].includes(props.status) ? <button className={button.secondary} disabled={busy} onClick={() => setConfirming(true)} type="button">Cancelar suscripción</button> : null}
      </div>
      {confirming ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm" role="alertdialog">
          <p className="font-medium text-red-900">¿Seguro que quieres cancelar?</p>
          <p className="mt-1 text-red-900">No se te cobrará más. Conservarás el acceso hasta el <b>{props.until}</b> y tus datos no se borran.</p>
          <div className="mt-3 flex gap-2">
            <button className={button.primary} disabled={busy} onClick={() => run(cancelSubscription)} type="button">Sí, cancelar</button>
            <button className={button.secondary} onClick={() => setConfirming(false)} type="button">Volver</button>
          </div>
        </div>
      ) : null}
      {notice ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{notice}</p> : null}
      {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p> : null}
    </div>
  );
}
