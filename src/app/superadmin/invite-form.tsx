'use client';

import { useActionState, useState } from 'react';

import { createInvitation, type InviteState } from './actions';

import { button, input } from '@/components/ui';

type Opt = { id: string; name: string };

export function InviteForm({ venues, plans }: { venues: Opt[]; plans: Opt[] }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(createInvitation, null);
  const [existing, setExisting] = useState(false);
  return (
    <form action={action} className="grid gap-3 sm:max-w-md">
      <label className="text-sm font-medium">
        Correo de la persona invitada
        <input className={input} name="email" required type="email" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input checked={existing} onChange={(e) => setExisting(e.target.checked)} type="checkbox" />
        Añadir a un establecimiento que ya existe
      </label>
      {existing ? (
        <select className={input} name="venueId" required>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      ) : (
        <>
          <label className="text-sm font-medium">
            Nombre del nuevo establecimiento
            <input className={input} name="name" required />
          </label>
          <label className="text-sm font-medium">
            Plan
            <select className={input} name="planId">
              <option value="">Sin plan</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label className="text-sm font-medium">
        Días de validez
        <input className={input} defaultValue={7} max={30} min={1} name="days" type="number" />
      </label>
      <button className={button.primary} disabled={pending} type="submit">
        {pending ? 'Creando…' : 'Crear invitación'}
      </button>
      {state?.error ? <p className="text-sm text-red-700" role="alert">{state.error}</p> : null}
      {state?.ok ? (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-900" role="status">
          {state.emailed ? 'Invitación enviada por correo. ' : 'No se pudo enviar el correo: copia el enlace y envíalo tú. '}
          Este enlace solo se muestra ahora:
          <input className={`${input} mt-2 font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} readOnly value={state.link} />
        </div>
      ) : null}
    </form>
  );
}
