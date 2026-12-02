'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { button, Card, input } from '@/components/ui';
import { LANGS } from '@/lib/format';

import { approveLang, removeLang, saveTranslation } from '../actions';

type Row = { id: string; kind: string; refId: string; lang: string; name: string; description: string; reviewed: boolean };

export function Languages({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  async function translate(code: string) {
    setBusy(code);
    setMsg('Traduciendo… puede tardar unos segundos.');
    try {
      const res = await fetch('/api/admin/translate', { method: 'POST', body: JSON.stringify({ lang: code }) });
      const j = (await res.json()) as any;
      setMsg(j.ok ? 'Traducción lista. Revísala y pulsa «Aprobar y publicar».' : j.error);
    } catch {
      setMsg('No se pudo traducir ahora.');
    }
    setBusy('');
    router.refresh();
  }
  return (
    <>
      <Card title="Traducir a…">
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l.code} className={button.secondary} disabled={!!busy} onClick={() => translate(l.code)}>
              {busy === l.code ? 'Traduciendo…' : rows.some((r) => r.lang === l.code) ? `Volver a traducir ${l.label}` : l.label}
            </button>
          ))}
        </div>
        {msg && <p className="mt-3 text-sm text-zinc-600" role="status">{msg}</p>}
        <p className="mt-3 text-sm text-zinc-500">Volver a traducir sustituye los textos de ese idioma y los deja pendientes de revisión.</p>
      </Card>
      {LANGS.filter((l) => rows.some((r) => r.lang === l.code)).map((l) => {
        const list = rows.filter((r) => r.lang === l.code);
        const pending = list.filter((r) => !r.reviewed).length;
        return (
          <Card
            key={l.code}
            title={`${l.label} ${pending ? `· ${pending} sin revisar` : '· publicado'}`}
            action={
              <div className="flex gap-2">
                {pending > 0 && (
                  <button className={button.primary} onClick={async () => { await approveLang(l.code); router.refresh(); }}>
                    Aprobar y publicar
                  </button>
                )}
                <button className={`${button.secondary} !text-red-700`} onClick={async () => confirm(`¿Quitar el idioma ${l.label}?`) && (await removeLang(l.code), router.refresh())}>
                  Quitar
                </button>
              </div>
            }
          >
            <ul className="grid gap-3">
              {list.map((r) => (
                <Row key={r.id + r.name} r={r} />
              ))}
            </ul>
          </Card>
        );
      })}
    </>
  );
}

function Row({ r }: { r: Row }) {
  const router = useRouter();
  const [name, setName] = useState(r.name);
  const [desc, setDesc] = useState(r.description);
  const dirty = name !== r.name || desc !== r.description;
  return (
    <li className="grid gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-center">
      <input className={`${input} !mt-0`} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre traducido" />
      {r.kind === 'item' ? (
        <input className={`${input} !mt-0`} value={desc} onChange={(e) => setDesc(e.target.value)} aria-label="Descripción traducida" />
      ) : (
        <span className="text-sm text-zinc-500">Categoría</span>
      )}
      <button
        className={button.secondary}
        disabled={!dirty && r.reviewed}
        onClick={async () => { await saveTranslation(r.id, name, desc); router.refresh(); }}
      >
        {r.reviewed ? 'Guardar' : 'Aprobar'}
      </button>
    </li>
  );
}
