import { formatPrice } from '@/lib/format';
import type { Menu } from '@/lib/menu';

const LABELS: Record<string, string> = { first: 'Primeros platos', second: 'Segundos platos', dessert: 'Postres', drink: 'Bebidas' };

export function DailyMenuSection({ d }: { d: NonNullable<Menu['daily']> }) {
  return (
    <section aria-labelledby="menu-del-dia" className="scroll-mt-16 bg-brand-deep text-sand" id="menu-del-dia">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-[2rem] border border-mustard/40 bg-white/5 p-5 shadow-xl sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4 text-center sm:text-left">
            <div className="mx-auto min-w-0 sm:mx-0">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-mustard">Hoy en la casa</p>
              <h2 className="mt-1 font-display text-4xl sm:text-5xl" id="menu-del-dia">{d.title}</h2>
              {d.description ? <p className="mt-3 max-w-2xl whitespace-pre-line text-base leading-7 text-sand/85">{d.description}</p> : null}
            </div>
            {d.priceCents > 0 ? (
              <div className="mx-auto shrink-0 rounded-2xl bg-mustard px-6 py-3 text-center text-brand-deep sm:mx-0">
                <p className="text-xs font-bold uppercase tracking-widest">Menú completo</p>
                <p className="font-display text-4xl leading-tight">{formatPrice(d.priceCents)}</p>
              </div>
            ) : null}
          </div>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {d.sections.map((s) => (
              <div key={s.code} className={s.dishes.length > 3 && s.code !== 'drink' ? 'md:col-span-2' : ''}>
                <h3 className="border-b border-mustard/40 pb-2 font-display text-2xl text-mustard">{LABELS[s.code]}</h3>
                <ul className="mt-4 space-y-4">
                  {s.dishes.map((x) => (
                    <li key={x.id} className="flex gap-3">
                      {x.photoUrl ? <img alt={`Foto de ${x.name}`} className="size-20 shrink-0 rounded-xl object-cover" loading="lazy" src={x.photoUrl} /> : null}
                      <div className="min-w-0">
                        <p className="break-words font-display text-lg leading-snug">{x.name}</p>
                        {x.description ? <p className="mt-0.5 text-sm leading-6 text-sand/75">{x.description}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {d.includes ? (
            <p className="mt-8 rounded-xl bg-white/10 px-4 py-3 text-sm leading-6">
              <strong className="text-mustard">El menú incluye: </strong>
              {d.includes}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
