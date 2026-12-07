'use client';

import { useState, useTransition } from 'react';

import { saveInfo, type InfoInput } from './actions';

import { button, Card, input } from '@/components/ui';

const fields: { key: keyof InfoInput; label: string; hint?: string; area?: boolean }[] = [
  { key: 'about', label: 'Presentación', hint: 'Unas líneas sobre tu bar.', area: true },
  { key: 'address', label: 'Dirección' },
  { key: 'mapsUrl', label: 'Enlace de Google Maps', hint: 'Opcional. Al tocar la dirección se abrirá el mapa.' },
  { key: 'hours', label: 'Horario', hint: 'Por ejemplo: Lun-Vie 8:00-23:00, Sáb-Dom 10:00-01:00.', area: true },
  { key: 'wifi', label: 'Wifi', hint: 'Nombre y clave.' },
  { key: 'instagram', label: 'Instagram', hint: 'Tu usuario, por ejemplo @mibar.' },
  { key: 'website', label: 'Página web' },
  { key: 'allergyNote', label: 'Aviso de alérgenos', hint: 'Por ejemplo: Avisa al camarero si tienes alguna alergia.', area: true },
];

export function InfoForm({ initial, canEdit }: { initial: InfoInput; canEdit: boolean }) {
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await saveInfo(v);
      setMsg(r.ok ? { ok: true, text: 'Guardado. Ya se ve en tu carta.' } : { ok: false, text: r.error });
    });
  return (
    <Card title="Datos de tu bar">
      <div className="space-y-4">
        {fields.map((f) => (
          <label key={f.key} className="block">
            <span className="text-sm font-medium text-zinc-800">{f.label}</span>
            {f.hint ? <span className="block text-xs text-zinc-500">{f.hint}</span> : null}
            {f.area ? (
              <textarea className={`${input} mt-1 min-h-20`} value={v[f.key]} disabled={!canEdit} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
            ) : (
              <input className={`${input} mt-1`} value={v[f.key]} disabled={!canEdit} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
            )}
          </label>
        ))}
        <button className={button.primary} disabled={!canEdit || pending} onClick={save}>
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
        {msg ? (
          <p className={msg.ok ? 'text-sm text-green-700' : 'text-sm text-red-700'} role="status">
            {msg.text}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
