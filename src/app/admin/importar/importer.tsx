'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { button, Card, input } from '@/components/ui';

import { importItems, type ImportRow } from '../actions';

export function Importer() {
  const router = useRouter();
  const [rows, setRows] = useState<(ImportRow & { on: boolean })[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const patch = (i: number, p: Partial<ImportRow & { on: boolean }>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <>
      <Card title="1. Sube la carta">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            setMsg('Leyendo la carta… puede tardar hasta un minuto.');
            const form = new FormData();
            form.set('file', file);
            try {
              const j = await ((await (await fetch('/api/admin/import', { method: 'POST', body: form })).json()) as any);
              if (j.ok) {
                setRows(j.data.rows.map((r: ImportRow) => ({ ...r, on: true })));
                setMsg(j.data.rows.length ? `Encontrados ${j.data.rows.length} platos. Revísalos.` : 'No se encontró ningún plato.');
              } else setMsg(j.error);
            } catch {
              setMsg('No se pudo leer la carta.');
            }
            setBusy(false);
            e.target.value = '';
          }}
        />
        {msg && <p className="mt-3 text-sm text-zinc-600" role="status">{msg}</p>}
      </Card>
      {rows.length > 0 && (
        <Card title="2. Revisa y añade">
          <ul className="grid gap-3">
            {rows.map((r, i) => (
              <li key={i} className="grid items-center gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-[auto_2fr_2fr_1fr_1fr]">
                <input type="checkbox" checked={r.on} onChange={(e) => patch(i, { on: e.target.checked })} aria-label="Incluir" className="h-5 w-5" />
                <input className={`${input} !mt-0`} value={r.name} onChange={(e) => patch(i, { name: e.target.value })} aria-label="Nombre" />
                <input className={`${input} !mt-0`} value={r.description} onChange={(e) => patch(i, { description: e.target.value })} aria-label="Descripción" />
                <input className={`${input} !mt-0`} value={r.price} inputMode="decimal" onChange={(e) => patch(i, { price: e.target.value })} aria-label="Precio" />
                <input className={`${input} !mt-0`} value={r.category} onChange={(e) => patch(i, { category: e.target.value })} aria-label="Categoría" />
              </li>
            ))}
          </ul>
          <button
            className={`${button.primary} mt-4`}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await importItems(rows.filter((x) => x.on));
              setBusy(false);
              if (r.ok) {
                setRows([]);
                setMsg('Platos añadidos a tu carta.');
                router.push('/admin');
              } else setMsg(r.error);
            }}
          >
            Añadir los platos marcados
          </button>
        </Card>
      )}
    </>
  );
}
