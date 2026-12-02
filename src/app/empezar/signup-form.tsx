'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { button, input } from '@/components/ui';
import { sessionKept, signUp } from '@/lib/auth-client';
import { captchaHeaders, getChallenge, type Challenge } from '@/lib/captcha-client';

type Opt = { id: string; name: string; month: string; year: string | null; trial: number };

const F = ({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className="block text-sm font-medium text-zinc-800">{label}<input className={input} {...p} /></label>
);

export function SignupForm({ plans, initialPlan, initialInterval }: { plans: Opt[]; initialPlan: string; initialInterval: 'month' | 'year' }) {
  const router = useRouter();
  const [planId, setPlanId] = useState(initialPlan);
  const [interval, setIntervalValue] = useState<'month' | 'year'>(initialInterval);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const challenge = useRef<Promise<Challenge | null>>(undefined);
  useEffect(() => { challenge.current = getChallenge(); }, []);
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  const yearOk = !!plan?.year;
  const period = interval === 'year' && yearOk ? 'year' : 'month';

  async function submit(form: FormData) {
    setError('');
    setBusy(true);
    const v = (k: string) => String(form.get(k) ?? '').trim();
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: v('name'), ownerName: v('ownerName'), email: v('email'), phone: v('phone'), billingName: v('billingName'), billingTaxId: v('billingTaxId'), billingAddress: v('billingAddress'), planId, interval: period, accepted: form.get('accepted') === 'on' }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) throw new Error(data.error || 'No hemos podido crear la cuenta.');
      const send = async (c: Challenge | null) =>
        signUp.email({ email: v('email').toLowerCase(), password: String(form.get('password') ?? ''), name: v('ownerName'), fetchOptions: { headers: { ...(c ? await captchaHeaders(c, v('website')) : {}), 'x-invite': data.token as string } } });
      let c = await (challenge.current ?? getChallenge());
      if (c && Date.now() - c.at > 4 * 60_000) c = await getChallenge();
      let { error: err } = await send(c);
      if (err?.code === 'CHALLENGE_REQUIRED' && c) {
        const harder = err as unknown as Omit<Challenge, 'at'>;
        ({ error: err } = await send({ challenge: harder.challenge, difficulty: harder.difficulty, at: 0 }));
      }
      if (err) throw new Error(err.message ?? 'No hemos podido crear la cuenta.');
      if (!(await sessionKept())) throw new Error('Tu navegador bloquea la sesión. Abre esta página en una pestaña nueva.');
      router.replace('/admin/suscripcion?activar=1');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
      challenge.current = getChallenge();
      setBusy(false);
    }
  }

  return (
    <form action={submit} className="mt-8 grid gap-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8">
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-medium">1. Elige tu plan</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {plans.map((p) => (
            <label key={p.id} className={`cursor-pointer rounded-xl border p-3 text-sm ${p.id === planId ? 'border-brand bg-brand/5 ring-2 ring-brand/30' : 'border-zinc-300'}`}>
              <input checked={p.id === planId} className="sr-only" name="plan" onChange={() => setPlanId(p.id)} type="radio" />
              <span className="block font-semibold">{p.name}</span>
              <span className="text-zinc-600">{p.month}/mes{p.year ? ` · ${p.year}/año` : ''}</span>
            </label>
          ))}
        </div>
        <div className="flex gap-2 text-sm" role="group">
          <button className={period === 'month' ? button.primary : button.secondary} onClick={() => setIntervalValue('month')} type="button">Mensual</button>
          <button className={period === 'year' ? button.primary : button.secondary} disabled={!yearOk} onClick={() => setIntervalValue('year')} type="button">Anual</button>
        </div>
        <p className="text-sm text-zinc-600">{plan?.trial ? `Pagarás ${period === 'year' ? plan.year : plan.month} ${period === 'year' ? 'al año' : 'al mes'} al terminar los ${plan.trial} días de prueba; hasta entonces, nada. ` : `Pagarás ${period === 'year' ? plan?.year : plan?.month} ${period === 'year' ? 'al año' : 'al mes'}. `}Cancela cuando quieras.</p>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 font-medium">2. Tu establecimiento y tu cuenta</legend>
        <F autoComplete="organization" label="Nombre del establecimiento" maxLength={80} name="name" required />
        <F autoComplete="name" label="Nombre y apellidos del responsable" maxLength={100} name="ownerName" required />
        <F autoComplete="email" label="Correo electrónico" name="email" required type="email" />
        <F autoComplete="tel" label="Teléfono de contacto" maxLength={30} name="phone" required type="tel" />
        <div className="sm:col-span-2"><F autoComplete="new-password" label="Contraseña (mínimo 8 caracteres)" maxLength={128} minLength={8} name="password" required type="password" /></div>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 font-medium">3. Datos de facturación</legend>
        <F label="Nombre o razón social" maxLength={120} name="billingName" required />
        <F label="NIF / CIF" maxLength={30} name="billingTaxId" required />
        <div className="sm:col-span-2"><F autoComplete="street-address" label="Dirección fiscal" maxLength={250} name="billingAddress" required /></div>
      </fieldset>
      <input aria-hidden autoComplete="off" className="absolute -left-[9999px] h-px w-px" name="website" tabIndex={-1} />
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" name="accepted" required type="checkbox" />
        <span>Acepto las <Link className="text-brand underline" href="/legal/condiciones-de-uso" target="_blank">condiciones del servicio</Link>, la <Link className="text-brand underline" href="/legal/privacidad" target="_blank">política de privacidad</Link> y las <Link className="text-brand underline" href="/legal/condiciones-de-suscripcion" target="_blank">condiciones de contratación</Link>.</span>
      </label>
      <div>
        <button className={`${button.primary} w-full py-3 text-base`} disabled={busy} type="submit">{busy ? 'Creando tu cuenta…' : 'Crear cuenta y empezar la prueba'}</button>
        <p className="mt-2 text-center text-xs text-zinc-500">En el siguiente paso introducirás tu tarjeta en la página de pago segura. No se cobra nada durante la prueba.</p>
      </div>
      {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p> : null}
    </form>
  );
}
