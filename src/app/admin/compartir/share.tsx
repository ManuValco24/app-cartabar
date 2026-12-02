'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { button, Card } from '@/components/ui';

export function Share() {
  const [url, setUrl] = useState('');
  const [png, setPng] = useState('');
  const [pdf, setPdf] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const u = window.location.origin + '/';
    setUrl(u);
    QRCode.toDataURL(u, { width: 1024, margin: 2, color: { dark: '#3a2a1e', light: '#ffffff' } }).then(setPng);
  }, []);
  return (
    <>
      <Card title="QR para las mesas">
        <div className="flex flex-wrap items-center gap-6">
          {png ? <img id="qr" src={png} alt="Código QR de la carta" className="h-56 w-56 rounded-xl border border-zinc-200" /> : <div className="h-56 w-56" />}
          <div className="grid gap-3">
            <p className="text-sm text-zinc-600">Lleva a: <span className="break-all font-medium">{url}</span></p>
            <a className={button.primary} href={png} download="qr-carta.png">Descargar QR</a>
            <button className={button.secondary} onClick={() => window.print()}>Imprimir</button>
            <p className="text-sm text-zinc-500">Si publicas la carta en tu propio dominio, vuelve aquí desde esa dirección para generar el QR nuevo.</p>
          </div>
        </div>
      </Card>
      <Card title="Carta en PDF">
        <button
          className={button.primary}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMsg('Creando el PDF…');
            try {
              const j = await ((await (await fetch('/api/admin/pdf', { method: 'POST' })).json()) as any);
              if (j.ok) { setPdf(j.data.url); setMsg('PDF listo.'); } else setMsg(j.error);
            } catch { setMsg('No se pudo crear el PDF.'); }
            setBusy(false);
          }}
        >
          Generar PDF de la carta
        </button>
        {msg && <p className="mt-3 text-sm text-zinc-600" role="status">{msg}</p>}
        {pdf && <a className={`${button.secondary} mt-3`} href={pdf} target="_blank" rel="noreferrer">Abrir / descargar PDF</a>}
      </Card>
    </>
  );
}
