'use client';

import { useState, useTransition } from 'react';

import { deletePromotion, savePromotion, setPromotionVisible } from './actions';

import { button, Card, input } from '@/components/ui';

export type PromoRow = { id: string; kind: string; title: string; body: string; visible: boolean };
const empty = { id: undefined as string | undefined, kind: 'promo', title: '', body: '' };

export function PromoEditor({ rows, canEdit }: { rows: PromoRow[]; canEdit: boolean }) {
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        setMsg(null);
        after?.();
      } else setMsg(r.error ?? 'No se pudo guardar.');
    });
  return (
    <>
      <Card title={f.id ? 'Editar' : 'Nueva promoción o novedad'}>
        <div className="space-y-3">
          <select className={input} value={f.kind} disabled={!canEdit} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            <option value="promo">Promoción</option>
            <option value="novedad">Novedad</option>
          </select>
          <input className={input} placeholder="Título (por ejemplo: 2x1 en cañas los jueves)" value={f.title} disabled={!canEdit} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <textarea className={`${input} min-h-20`} placeholder="Descripción (opcional)" value={f.body} disabled={!canEdit} onChange={(e) => setF({ ...f, body: e.target.value })} />
          <div className="flex gap-2">
            <button className={button.primary} disabled={!canEdit || pending} onClick={() => run(() => savePromotion(f), () => setF(empty))}>
              {f.id ? 'Guardar cambios' : 'Añadir'}
            </button>
            {f.id ? <button className={button.secondary} onClick={() => setF(empty)}>Cancelar</button> : null}
          </div>
          {msg ? <p className="text-sm text-red-700" role="alert">{msg}</p> : null}
        </div>
      </Card>
      <Card title="Publicadas en tu carta">
        {rows.length === 0 ? (
          <p className="text-zinc-500">Todavía no has añadido ninguna.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{r.title} <span className="ml-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs">{r.kind === 'novedad' ? 'Novedad' : 'Promoción'}</span></p>
                  {r.body ? <p className="text-sm text-zinc-600">{r.body}</p> : null}
                </div>
                <div className="flex gap-2">
                  <button className={button.secondary} disabled={!canEdit || pending} onClick={() => run(() => setPromotionVisible(r.id, !r.visible))}>{r.visible ? 'Ocultar' : 'Mostrar'}</button>
                  <button className={button.secondary} disabled={!canEdit} onClick={() => setF({ id: r.id, kind: r.kind, title: r.title, body: r.body })}>Editar</button>
                  <button className={button.secondary} disabled={!canEdit || pending} onClick={() => confirm('¿Eliminar?') && run(() => deletePromotion(r.id))}>Eliminar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
