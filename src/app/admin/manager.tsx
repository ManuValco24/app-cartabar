'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';

import { Card } from '@/components/ui';
import { button, input } from '@/components/ui';
import { ALLERGENS } from '@/lib/allergens';
import { formatPrice, PRICE_KINDS, priceLines } from '@/lib/format';
import { DEFAULT_PALETTE, PALETTE_LABELS, parsePalette } from '@/lib/palette';
import { resizeImage } from '@/lib/resize-image';

import {
  deleteCategory,
  deleteItem,
  moveCategory,
  moveItem,
  saveBarName,
  saveCategory,
  setCategoryVisible,
  saveItem,
  setItemStatus,
  saveBarPhone,
  saveBarColors,
} from './actions';

type Cat = { id: string; name: string; position: number; visible: boolean };
type Item = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  prices: string;
  allergens: string;
  status: string;
  photoUrl: string | null;
  photoKey: string | null;
};

async function upload(file: File, target: 'logo' | 'photo', max: number) {
  const small = await resizeImage(file, max);
  const form = new FormData();
  form.set('file', small);
  form.set('target', target);
  const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
  const json = (await res.json()) as any;
  if (!json.ok) throw new Error(json.error);
  return json.data as { url: string; key: string };
}

export function BarCard({ name, logoUrl, phone }: { name: string; logoUrl: string | null; phone: string }) {
  const router = useRouter();
  const [n, setN] = useState(name);
  const [ph, setPh] = useState(phone);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  return (
    <Card title="Logo y nombre">
      <div className="flex flex-wrap items-center gap-5">
        {logoUrl ? (
          <img src={logoUrl} alt="Logo actual" className="h-24 w-24 rounded-2xl border border-zinc-200 bg-white object-contain" />
        ) : (
          <div className="grid h-24 w-24 place-items-center rounded-2xl bg-zinc-100 text-xs text-zinc-500">Sin logo</div>
        )}
        <div className="grid flex-1 gap-3" style={{ minWidth: 220 }}>
          <input
            ref={file}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              setMsg('Subiendo logo…');
              try {
                await upload(f, 'logo', 512);
                setMsg('Logo cambiado.');
                router.refresh();
              } catch (err) {
                setMsg((err as Error).message || 'No se pudo subir.');
              }
              setBusy(false);
              e.target.value = '';
            }}
          />
          <button className={button.primary} disabled={busy} onClick={() => file.current?.click()}>
            Subir logo
          </button>
          <label className="text-sm font-medium">
            Nombre del bar
            <div className="flex gap-2">
              <input className={input} value={n} onChange={(e) => setN(e.target.value)} maxLength={80} />
              <button
                className={`${button.secondary} mt-1.5`}
                onClick={async () => {
                  const r = await saveBarName(n);
                  setMsg(r.ok ? 'Nombre guardado.' : r.error);
                  router.refresh();
                }}
              >
                Guardar
              </button>
            </div>
          </label>
          <label className="text-sm font-medium">
            Reservas: teléfono o web
            <div className="flex gap-2">
              <input className={input} type="text" placeholder="600 123 456 o https://mireserva.com" value={ph} onChange={(e) => setPh(e.target.value)} maxLength={300} />
              <button
                className={`${button.secondary} mt-1.5`}
                onClick={async () => {
                  const r = await saveBarPhone(ph);
                  setMsg(r.ok ? 'Reservas guardadas.' : r.error);
                  router.refresh();
                }}
              >
                Guardar
              </button>
            </div>
          </label>
          {msg && <p className="text-sm text-zinc-600" role="status">{msg}</p>}
        </div>
      </div>
    </Card>
  );
}

export function ColorsCard({ colors }: { colors: string }) {
  const router = useRouter();
  const [p, setP] = useState(() => (colors && parsePalette(colors)) || DEFAULT_PALETTE);
  const [msg, setMsg] = useState('');
  const keys = Object.keys(DEFAULT_PALETTE) as (keyof typeof DEFAULT_PALETTE)[];
  const save = async (v: Record<string, string> | null) => {
    const r = await saveBarColors(v);
    setMsg(r.ok ? (v ? 'Colores guardados. Ya se ven en la carta.' : 'Colores originales restaurados.') : r.error);
    router.refresh();
  };
  return (
    <Card title="Colores de la carta">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-3">
          {keys.map((k) => (
            <label key={k} className="flex items-center gap-3 text-sm font-medium">
              <input
                type="color"
                aria-label={PALETTE_LABELS[k]}
                className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
                value={p[k]}
                onChange={(e) => setP({ ...p, [k]: e.target.value })}
              />
              {PALETTE_LABELS[k]}
            </label>
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-zinc-200" style={{ background: p.sand }} aria-label="Vista previa">
          <div className="px-4 py-4 font-display text-xl" style={{ background: p.deep, color: p.sand }}>
            Bar La Esquina
          </div>
          <div className="p-4">
            <div className="h-1 w-16 rounded" style={{ background: p.mustard }} />
            <p className="mt-3 font-display text-lg" style={{ color: p.deep }}>Croquetas</p>
            <p className="font-bold" style={{ color: p.brand }}>6,50 €</p>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={button.primary} onClick={() => save(p)}>Guardar colores</button>
        <button
          className={button.secondary}
          onClick={() => {
            setP(DEFAULT_PALETTE);
            void save(null);
          }}
        >
          Volver a los originales
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-zinc-600" role="status">{msg}</p>}
    </Card>
  );
}

const STATUS = { visible: 'Visible', soldout: 'Agotado', hidden: 'Oculto' } as const;

export function ItemsManager({ cats, items }: { cats: Cat[]; items: Item[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<Item> | null>(null);
  const [, start] = useTransition();
  const act = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });
  return (
    <Card
      title="Platos y bebidas"
      action={
        <button className={button.primary} onClick={() => setEditing({ categoryId: cats[0]?.id, status: 'visible', allergens: '' })}>
          Añadir plato
        </button>
      }
    >
      {editing && <ItemForm key={editing.id ?? 'new'} cats={cats} initial={editing} onClose={() => setEditing(null)} />}
      {cats.map((c) => {
        const list = items.filter((i) => i.categoryId === c.id);
        return (
          <section key={c.id} className="mt-6 first:mt-0">
            <h3 className="font-display text-lg font-semibold">{c.name}</h3>
            {list.length === 0 && <p className="mt-2 text-sm text-zinc-500">Sin platos todavía.</p>}
            <ul className="mt-2 divide-y divide-zinc-100">
              {list.map((i, idx) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                  {i.photoUrl && <img src={i.photoUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                  <div className="min-w-0 flex-1" style={{ minWidth: 160 }}>
                    <p className={`font-medium ${i.status === 'hidden' ? 'text-zinc-400' : ''}`}>{i.name}</p>
                    <p className="text-sm text-zinc-600">
                      {priceLines(i.prices, i.priceCents).map((l) => (l.kind === 'precio' ? formatPrice(l.cents) : `${l.label} ${formatPrice(l.cents)}`)).join(' · ')}
                      {i.status !== 'visible' && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{STATUS[i.status as keyof typeof STATUS]}</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button aria-label="Subir" disabled={idx === 0} className={`${button.secondary} !px-2.5`} onClick={() => act(() => moveItem(i.id, 'up'))}>↑</button>
                    <button aria-label="Bajar" disabled={idx === list.length - 1} className={`${button.secondary} !px-2.5`} onClick={() => act(() => moveItem(i.id, 'down'))}>↓</button>
                    <select
                      aria-label="Estado"
                      className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm"
                      value={i.status}
                      onChange={(e) => act(() => setItemStatus(i.id, e.target.value))}
                    >
                      <option value="visible">Visible</option>
                      <option value="soldout">Agotado</option>
                      <option value="hidden">Oculto</option>
                    </select>
                    <button className={button.secondary} onClick={() => setEditing(i)}>Editar</button>
                    <button
                      className={`${button.secondary} !text-red-700`}
                      onClick={() => confirm(`¿Eliminar «${i.name}»?`) && act(() => deleteItem(i.id))}
                    >
                      Eliminar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Card>
  );
}

function ItemForm({ cats, initial, onClose }: { cats: Cat[]; initial: Partial<Item>; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    name: initial.name ?? '',
    description: initial.description ?? '',
    prices: (initial.priceCents != null
      ? Object.fromEntries(priceLines(initial.prices ?? '', initial.priceCents).map((l) => [l.kind, (l.cents / 100).toFixed(2).replace('.', ',')]))
      : { precio: '' }) as Record<string, string>,
    categoryId: initial.categoryId ?? cats[0]?.id ?? '',
    status: initial.status ?? 'visible',
    allergens: (initial.allergens ?? '').split(',').filter(Boolean),
    photoUrl: initial.photoUrl ?? null,
    photoKey: initial.photoKey ?? null,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <form
      className="grid max-h-[92dvh] w-full max-w-2xl gap-4 overflow-y-auto rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await saveItem({ id: initial.id, ...f, price: '' });
        setBusy(false);
        if (!r.ok) return setErr(r.error);
        router.refresh();
        onClose();
      }}
    >
      <h3 className="font-display text-lg font-semibold">{initial.id ? 'Editar plato' : 'Añadir plato'}</h3>
      <label className="text-sm font-medium">
        Nombre
        <input className={input} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </label>
      <label className="text-sm font-medium">
        Descripción
        <textarea className={input} rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Precios (marca los que quieras mostrar)</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {PRICE_KINDS.map((k) => {
            const on = f.prices[k.code] !== undefined;
            return (
              <div key={k.code} className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2">
                <label className="flex w-24 items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      const next = { ...f.prices };
                      if (on) delete next[k.code];
                      else next[k.code] = '';
                      setF({ ...f, prices: next });
                    }}
                  />
                  {k.label}
                </label>
                {on && (
                  <input
                    className="w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-sm"
                    aria-label={`${k.label} (€)`}
                    inputMode="decimal"
                    placeholder="6,50"
                    value={f.prices[k.code]}
                    onChange={(e) => setF({ ...f, prices: { ...f.prices, [k.code]: e.target.value } })}
                  />
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
      <label className="text-sm font-medium">
        Categoría
        <select className={input} value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Alérgenos</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const on = f.allergens.includes(a.code);
            return (
              <label key={a.code} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${on ? 'border-brand bg-brand/10 font-medium' : 'border-zinc-300 bg-white'}`}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  onChange={() => setF({ ...f, allergens: on ? f.allergens.filter((x) => x !== a.code) : [...f.allergens, a.code] })}
                />
                {a.icon} {a.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className="text-sm font-medium">
        Estado
        <select className={input} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="visible">Visible</option>
          <option value="soldout">Agotado (se muestra marcado)</option>
          <option value="hidden">Oculto (no se muestra)</option>
        </select>
      </label>
      <div className="text-sm font-medium">
        Foto del plato (opcional; se recorta cuadrada en la carta)
        <div className="mt-2 flex items-center gap-3">
          {f.photoUrl && <img src={f.photoUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              try {
                const up = await upload(file, 'photo', 800);
                setF((p) => ({ ...p, photoUrl: up.url, photoKey: up.key }));
              } catch (x) {
                setErr((x as Error).message);
              }
              setBusy(false);
            }}
          />
          {f.photoUrl && (
            <button type="button" className="text-sm text-red-700 underline" onClick={() => setF({ ...f, photoUrl: null, photoKey: null })}>
              Quitar
            </button>
          )}
        </div>
      </div>
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      <div className="flex gap-2">
        <button className={button.primary} disabled={busy}>Guardar</button>
        <button type="button" className={button.secondary} onClick={onClose}>Cancelar</button>
      </div>
    </form>
    </div>
  );
}

export function CategoriesCard({ cats }: { cats: Cat[] }) {
  const router = useRouter();
  const [newName, setNewName] = useState('');
  const [msg, setMsg] = useState('');
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    const r = await fn();
    setMsg(r.ok ? '' : (r.error ?? ''));
    router.refresh();
  };
  return (
    <Card title="Categorías">
      <ul className="grid gap-2">
        {cats.map((c, idx) => (
          <CatRow key={c.id} cat={c} first={idx === 0} last={idx === cats.length - 1} run={run} />
        ))}
      </ul>
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          await run(() => saveCategory(null, newName));
          setNewName('');
        }}
      >
        <input className={input} placeholder="Nueva categoría (Postres, Vinos…)" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button className={`${button.primary} mt-1.5`}>Crear</button>
      </form>
      {msg && <p className="mt-3 text-sm text-red-700" role="alert">{msg}</p>}
    </Card>
  );
}

function CatRow({ cat, first, last, run }: { cat: Cat; first: boolean; last: boolean; run: (fn: () => Promise<{ ok: boolean; error?: string }>) => Promise<void> }) {
  const [name, setName] = useState(cat.name);
  return (
    <li className="flex flex-wrap items-center gap-2">
      <input className={`${input} !mt-0 flex-1 ${cat.visible ? '' : 'opacity-60'}`} style={{ minWidth: 140 }} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre de la categoría" />
      <button className={button.secondary} disabled={name === cat.name} onClick={() => run(() => saveCategory(cat.id, name))}>Renombrar</button>
      <button
        className={button.secondary}
        aria-pressed={cat.visible}
        title={cat.visible ? 'Visible en la carta: toca para ocultar' : 'Oculta: toca para mostrar'}
        onClick={() => run(() => setCategoryVisible(cat.id, !cat.visible))}
      >
        {cat.visible ? '👁 Visible' : 'Oculta'}
      </button>
      <button aria-label="Subir" disabled={first} className={`${button.secondary} !px-2.5`} onClick={() => run(() => moveCategory(cat.id, 'up'))}>↑</button>
      <button aria-label="Bajar" disabled={last} className={`${button.secondary} !px-2.5`} onClick={() => run(() => moveCategory(cat.id, 'down'))}>↓</button>
      <button className={`${button.secondary} !text-red-700`} onClick={() => confirm(`¿Eliminar la categoría «${cat.name}»?`) && run(() => deleteCategory(cat.id))}>Eliminar</button>
    </li>
  );
}
