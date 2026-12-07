'use client';

import { useState, useTransition } from 'react';

import { saveDailyMenu, setDailyMenuEnabled } from './actions';

import { button, Card, input } from '@/components/ui';
import { DAILY_SECTIONS, type DailyMenuData } from '@/lib/daily-menu';
import { resizeImage } from '@/lib/resize-image';

type Dish = { key: string; section: string; name: string; description: string; photoUrl: string | null; photoKey: string | null };

async function uploadPhoto(file: File) {
  const small = await resizeImage(file, 800);
  const form = new FormData();
  form.set('file', small);
  form.set('target', 'photo');
  const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
  const json = (await res.json()) as any;
  if (!json.ok) throw new Error(json.error);
  return json.data as { url: string; key: string };
}

export function DailyMenuEditor({ initial, canEdit }: { initial: DailyMenuData; canEdit: boolean }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [price, setPrice] = useState(initial.priceCents ? (initial.priceCents / 100).toFixed(2).replace('.', ',') : '');
  const [includes, setIncludes] = useState(initial.includes);
  const [dishes, setDishes] = useState<Dish[]>(initial.dishes.map((d) => ({ ...d, key: d.id })));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);

  const patch = (key: string, p: Partial<Dish>) => setDishes((l) => l.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const add = (section: string) => setDishes((l) => [...l, { key: crypto.randomUUID(), section, name: '', description: '', photoUrl: null, photoKey: null }]);
  const remove = (d: Dish) => {
    if (confirm(`¿Eliminar «${d.name || 'este plato'}»? Se borrará al guardar los cambios.`)) setDishes((l) => l.filter((x) => x.key !== d.key));
  };
  const move = (d: Dish, dir: -1 | 1) =>
    setDishes((l) => {
      const same = l.filter((x) => x.section === d.section);
      const i = same.findIndex((x) => x.key === d.key);
      const o = same[i + dir];
      if (!o) return l;
      const a = l.indexOf(d);
      const b = l.indexOf(o);
      const n = [...l];
      [n[a], n[b]] = [n[b], n[a]];
      return n;
    });

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    start(async () => {
      const r = await setDailyMenuEnabled(next);
      if (!r.ok) {
        setEnabled(!next);
        setMsg({ ok: false, text: r.error });
      } else setMsg({ ok: true, text: next ? 'El menú del día ya es visible para los clientes.' : 'El menú del día está oculto. No se ha borrado nada.' });
    });
  };
  const save = () =>
    start(async () => {
      const r = await saveDailyMenu({ title, description, price, includes, dishes });
      setMsg(r.ok ? { ok: true, text: 'Cambios guardados correctamente.' } : { ok: false, text: r.error });
    });

  return (
    <div className="space-y-5 pb-24">
      <div className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5 ${enabled ? 'border-emerald-500 bg-emerald-50' : 'border-zinc-300 bg-zinc-50'}`}>
        <div>
          <p className={`text-lg font-bold tracking-wide ${enabled ? 'text-emerald-800' : 'text-zinc-700'}`}>{enabled ? 'MENÚ VISIBLE PARA CLIENTES' : 'MENÚ OCULTO PARA CLIENTES'}</p>
          <p className="mt-1 text-sm text-zinc-600">El cambio se aplica al instante en la carta pública.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Mostrar menú del día a los clientes"
          disabled={!canEdit || pending}
          onClick={toggle}
          className={`relative h-9 w-16 shrink-0 rounded-full transition-colors disabled:opacity-50 ${enabled ? 'bg-emerald-600' : 'bg-zinc-400'}`}
        >
          <span className={`absolute top-1 size-7 rounded-full bg-white shadow transition-all ${enabled ? 'left-8' : 'left-1'}`} />
        </button>
      </div>

      <Card title="Datos generales">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Título
            <input className={input} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Precio del menú completo (€)
            <input className={input} inputMode="decimal" placeholder="12,50" value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
        </div>
        <label className="mt-4 block text-sm font-medium">
          Descripción (opcional)
          <textarea className={input} rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Qué incluye el menú (opcional)
          <textarea className={input} rows={2} maxLength={600} placeholder="Pan, bebida y postre o café" value={includes} onChange={(e) => setIncludes(e.target.value)} />
        </label>
      </Card>

      {DAILY_SECTIONS.map((s) => {
        const list = dishes.filter((d) => d.section === s.code);
        return (
          <Card key={s.code} title={s.label}>
            {list.length === 0 && <p className="text-sm text-zinc-500">Aún no hay {s.label.toLowerCase()}. Este apartado no se muestra a los clientes.</p>}
            <ul className="space-y-3">
              {list.map((d, i) => (
                <li key={d.key} className="rounded-xl border border-zinc-200 bg-white p-3">
                  <div className="flex flex-wrap gap-3">
                    {s.code !== 'drink' && (
                      <div className="flex w-20 shrink-0 flex-col items-center gap-1">
                        {d.photoUrl ? <img src={d.photoUrl} alt="" className="size-20 rounded-lg object-cover" /> : <div className="flex size-20 items-center justify-center rounded-lg bg-zinc-100 text-xs text-zinc-400">Sin foto</div>}
                        <label className="cursor-pointer text-xs font-medium text-brand underline">
                          {busy === d.key ? 'Subiendo…' : d.photoUrl ? 'Cambiar' : 'Añadir foto'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              setBusy(d.key);
                              try {
                                const up = await uploadPhoto(f);
                                patch(d.key, { photoUrl: up.url, photoKey: up.key });
                              } catch (err) {
                                setMsg({ ok: false, text: (err as Error).message || 'No se pudo subir la foto.' });
                              }
                              setBusy(null);
                            }}
                          />
                        </label>
                        {d.photoUrl && (
                          <button type="button" className="text-xs text-red-700 underline" onClick={() => patch(d.key, { photoUrl: null, photoKey: null })}>
                            Quitar
                          </button>
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 basis-56 space-y-2">
                      <input className={input + ' mt-0'} placeholder="Nombre del plato" maxLength={120} value={d.name} onChange={(e) => patch(d.key, { name: e.target.value })} />
                      <input className={input + ' mt-0'} placeholder="Descripción breve (opcional)" maxLength={300} value={d.description} onChange={(e) => patch(d.key, { description: e.target.value })} />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className={button.secondary} disabled={i === 0} onClick={() => move(d, -1)} aria-label="Subir">↑ Subir</button>
                    <button type="button" className={button.secondary} disabled={i === list.length - 1} onClick={() => move(d, 1)} aria-label="Bajar">↓ Bajar</button>
                    <button type="button" className={button.secondary + ' ml-auto text-red-700'} onClick={() => remove(d)}>Eliminar</button>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className={button.secondary + ' mt-3'} onClick={() => add(s.code)}>+ Añadir {s.single}</button>
          </Card>
        );
      })}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <p role="status" className={`min-w-0 flex-1 text-sm font-medium ${msg ? (msg.ok ? 'text-emerald-700' : 'text-red-700') : 'text-zinc-500'}`}>{msg?.text ?? 'Recuerda guardar los cambios.'}</p>
          <button type="button" className={button.primary} disabled={!canEdit || pending} onClick={save}>{pending ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </div>
    </div>
  );
}
