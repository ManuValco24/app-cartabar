// Decorative product visuals for the landing: a phone showing a carta and a QR table card. Pure markup, no images.
const QR = [
  '1111111010101111111',
  '1000001011001000001',
  '1011101001101011101',
  '1011101110001011101',
  '1011101011101011101',
  '1000001000101000001',
  '1111111010101111111',
  '0000000011000000000',
  '1101011101110101101',
  '0110100010011010010',
  '1011111100101111001',
  '0010010110010001110',
  '1101101011101101011',
  '0000000011010110010',
  '1111111001011101100',
  '1000001010110011011',
  '1011101110011110100',
  '1011101001000101110',
  '1000001011101011001',
];

export function QrCard({ className = '' }: { className?: string }) {
  return (
    <div className={`rounded-2xl bg-white p-4 shadow-xl ring-1 ring-sand-line ${className}`}>
      <svg aria-label="Código QR de ejemplo" className="size-28 sm:size-32" role="img" viewBox="0 0 19 19">
        <rect fill="#fff" height="19" width="19" />
        {QR.flatMap((row, y) =>
          [...row].map((c, x) => (c === '1' ? <rect fill="#3a2418" height="1" key={`${x}-${y}`} width="1" x={x} y={y} /> : null)),
        )}
      </svg>
      <p className="mt-3 font-display text-base leading-5 text-brand-deep">Mira la carta</p>
      <p className="text-xs text-ink/60">Escanea con la cámara</p>
    </div>
  );
}

const ITEMS = [
  { name: 'Patatas bravas', desc: 'Salsa de la casa, alioli suave', price: '5,50 €', tags: ['Huevo'] },
  { name: 'Tortilla de patata', desc: 'Jugosa, hecha cada mañana', price: '4,80 €', tags: ['Huevo'] },
  { name: 'Croquetas de jamón', desc: 'Ración de seis', price: '7,20 €', tags: ['Gluten', 'Lácteos'] },
];

export function PhoneMockup({ className = '' }: { className?: string }) {
  return (
    <div className={`w-64 rounded-[2.5rem] bg-ink p-2.5 shadow-2xl shadow-brand-deep/30 sm:w-72 ${className}`}>
      <div className="overflow-hidden rounded-[2rem] bg-sand">
        <div className="bg-brand-deep px-5 pb-5 pt-6 text-sand">
          <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-sand/25" />
          <p className="text-xs text-sand/70">Carta de ejemplo</p>
          <p className="font-display text-2xl leading-7">Bar La Esquina</p>
          <div className="mt-3 flex gap-1.5 text-xs font-semibold">
            <span className="rounded-full bg-mustard px-2.5 py-1 text-ink">ES</span>
            <span className="rounded-full bg-sand/15 px-2.5 py-1">EN</span>
            <span className="rounded-full bg-sand/15 px-2.5 py-1">FR</span>
          </div>
        </div>
        <div className="flex gap-2 overflow-hidden px-4 pt-4 text-xs font-semibold">
          <span className="rounded-full bg-brand px-3 py-1.5 text-white">Tapas</span>
          <span className="rounded-full bg-sand-deep px-3 py-1.5 text-ink/70">Bocadillos</span>
          <span className="rounded-full bg-sand-deep px-3 py-1.5 text-ink/70">Postres</span>
        </div>
        <ul className="divide-y divide-sand-line px-4 pb-5 pt-2">
          {ITEMS.map((i) => (
            <li className="py-3" key={i.name}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-display text-base leading-5">{i.name}</p>
                <p className="text-sm font-bold tabular-nums text-brand">{i.price}</p>
              </div>
              <p className="mt-0.5 text-xs text-ink/65">{i.desc}</p>
              <p className="mt-1.5 flex gap-1.5">
                {i.tags.map((t) => (
                  <span className="rounded-full bg-mustard/30 px-2 py-0.5 text-[10px] font-semibold text-ink/80" key={t}>
                    {t}
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
