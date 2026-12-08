import Link from 'next/link';

import { DailyMenuSection } from './daily-menu-section';
import { CategoryTabs } from './category-tabs';
import { VisitTracker } from './visit-tracker';

import { allergenList } from '@/lib/allergens';
import { formatPrice, LANGS, priceLines } from '@/lib/format';
import { paletteCss } from '@/lib/palette';
import { getMenu, type MenuItem } from '@/lib/menu';

const TILES = 'https://images.unsplash.com/photo-1786648675435-545a0c02adf2?auto=format&fit=crop&w=1200&q=70';
const COUNTER = 'https://images.unsplash.com/photo-1776191707227-109f5f3f09d3?auto=format&fit=crop&w=900&q=75';

const ALL_LANGS = [{ code: 'es', label: 'Español', name: 'Spanish' }, ...LANGS];

// The few interface words that follow the chosen language; the dishes come translated from the database.
const UI: Record<string, { book: string; bookBtn: string; kinds: Record<string, string>; soldOut: string; allergens: string; menu: string; empty: string; emptyText: string; lead: string; photo: string }> = {
  es: { book: 'Reserva', bookBtn: 'Reservar', kinds: { tapa: 'Tapa', media: 'Media', plato: 'Plato' }, soldOut: 'Agotado', allergens: 'Alérgenos', menu: 'Categorías de la carta', empty: 'La carta se está preparando', emptyText: 'Aún no hay platos publicados. Vuelve en un rato o pregunta en la barra.', lead: 'Toca una categoría y elige. Los alérgenos van marcados en cada plato.', photo: 'Foto de' },
  en: { book: 'Booking', bookBtn: 'Book now', kinds: { tapa: 'Tapa', media: 'Half', plato: 'Plate' }, soldOut: 'Sold out', allergens: 'Allergens', menu: 'Menu categories', empty: 'The menu is being prepared', emptyText: 'No dishes are published yet. Come back in a moment or ask at the bar.', lead: 'Tap a category and choose. Allergens are marked on every dish.', photo: 'Photo of' },
  fr: { book: 'Réservation', bookBtn: 'Réserver', kinds: { tapa: 'Tapa', media: 'Demi', plato: 'Assiette' }, soldOut: 'Épuisé', allergens: 'Allergènes', menu: 'Catégories de la carte', empty: 'La carte est en préparation', emptyText: 'Aucun plat publié pour le moment. Revenez dans un instant ou demandez au bar.', lead: 'Touchez une catégorie et choisissez. Les allergènes sont indiqués sur chaque plat.', photo: 'Photo de' },
  de: { book: 'Reservierung', bookBtn: 'Reservieren', kinds: { tapa: 'Tapa', media: 'Halbe', plato: 'Teller' }, soldOut: 'Ausverkauft', allergens: 'Allergene', menu: 'Kategorien der Karte', empty: 'Die Karte wird vorbereitet', emptyText: 'Noch keine Gerichte veröffentlicht. Schauen Sie gleich wieder vorbei oder fragen Sie an der Bar.', lead: 'Kategorie antippen und auswählen. Allergene sind bei jedem Gericht markiert.', photo: 'Foto von' },
  it: { book: 'Prenotazioni', bookBtn: 'Prenota', kinds: { tapa: 'Tapa', media: 'Mezza', plato: 'Piatto' }, soldOut: 'Esaurito', allergens: 'Allergeni', menu: 'Categorie del menu', empty: 'Il menu è in preparazione', emptyText: 'Nessun piatto pubblicato per ora. Torna tra poco o chiedi al bancone.', lead: 'Tocca una categoria e scegli. Gli allergeni sono indicati su ogni piatto.', photo: 'Foto di' },
  pt: { book: 'Reservas', bookBtn: 'Reservar', kinds: { tapa: 'Tapa', media: 'Meia', plato: 'Prato' }, soldOut: 'Esgotado', allergens: 'Alergénios', menu: 'Categorias da carta', empty: 'A carta está a ser preparada', emptyText: 'Ainda não há pratos publicados. Volte daqui a pouco ou pergunte ao balcão.', lead: 'Toque numa categoria e escolha. Os alergénios estão marcados em cada prato.', photo: 'Foto de' },
};

const VAT: Record<string, string> = {
  es: '* IVA incluido en los precios.',
  en: '* VAT included in all prices.',
  fr: '* TVA incluse dans les prix.',
  de: '* Preise inkl. MwSt.',
  it: '* IVA inclusa nei prezzi.',
  pt: '* IVA incluído nos preços.',
};

function Dish({ item, t }: { item: MenuItem; t: (typeof UI)['es'] }) {
  const allergens = allergenList(item.allergens);
  const dim = item.soldOut ? 'opacity-55' : '';
  return (
    <li className="flex gap-3 rounded-3xl border border-sand-line bg-white/80 p-4 shadow-[0_1px_0_oklch(0.8_0.04_75/0.6)] sm:gap-4">
      {item.photoUrl ? (
        <img
          alt={`${t.photo} ${item.name}`}
          className={`size-20 shrink-0 rounded-2xl object-cover sm:size-24 ${item.soldOut ? 'opacity-55 grayscale' : ''}`}
          decoding="async"
          height={96}
          loading="lazy"
          src={item.photoUrl}
          width={96}
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className={`min-w-0 break-words font-display text-lg leading-snug text-brand-deep ${dim}`}>{item.name}</h3>
          <div
            className={`shrink-0 text-right text-xl font-bold tabular-nums leading-snug ${
              item.soldOut ? 'text-ink/50 line-through' : 'text-brand'
            }`}
          >
            {priceLines(item.prices, item.priceCents).map((l) => (
              <p className="whitespace-nowrap" key={l.kind}>
                {l.kind !== 'precio' ? <span className="mr-2 text-sm font-semibold text-ink/65">{(t.kinds as Record<string, string>)[l.kind] ?? l.label}</span> : null}
                {formatPrice(l.cents)}
              </p>
            ))}
          </div>
        </div>
        {item.soldOut ? (
          <p className="mt-1">
            <span className="inline-flex items-center rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-sand">
              {t.soldOut}
            </span>
          </p>
        ) : null}
        {item.description ? (
          <p className={`mt-1 break-words text-base leading-6 text-ink/75 ${dim}`}>{item.description}</p>
        ) : null}
        {allergens.length > 0 ? (
          <ul aria-label={t.allergens} className={`mt-2.5 flex flex-wrap gap-1.5 ${dim}`}>
            {allergens.map((a) => (
              <li
                className="inline-flex items-center gap-1 rounded-full bg-accent/12 px-2 py-0.5 text-xs font-semibold text-olive"
                key={a.code}
              >
                <span aria-hidden>{a.icon}</span>
                {a.label}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

export async function MenuView({ searchParams, venue = 'bar', base = '/' }: { searchParams: Promise<{ lang?: string | string[] }>; venue?: string; base?: string }) {
  const sp = await searchParams;
  const asked = Array.isArray(sp.lang) ? sp.lang[0] : sp.lang;
  const menu = await getMenu(asked ?? 'es', venue);
  if (!menu.available)
    return (
      <main className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl">Carta no disponible</h1>
        <p className="mt-2 text-zinc-600">Esta carta no está disponible en este momento.</p>
      </main>
    );
  const t = UI[menu.lang] ?? UI.es;
  const logo = menu.logoUrl || '/logo-default.svg';
  const langs = ALL_LANGS.filter((l) => menu.languages.includes(l.code));
  const tabs = menu.categories.map((c) => ({ id: c.id, name: c.name }));

  const css = paletteCss(menu.colors);

  return (
    <>
      <VisitTracker venue={venue} />
      {css ? <style>{css}</style> : null}

      <header className="relative isolate overflow-hidden rounded-b-[2rem] bg-brand-deep text-sand md:rounded-b-[3rem]">
        <img
          alt=""
          aria-hidden
          className="absolute inset-0 -z-20 size-full object-cover"
          decoding="async"
          height={800}
          src={TILES}
          width={1200}
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-br from-brand-deep/90 via-brand-deep/80 to-brand/60" />
        <div className="grid md:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col justify-center gap-4 px-4 pb-6 pt-4 sm:px-6 md:gap-6 md:py-14 lg:pl-[max(2rem,calc((100vw-64rem)/2))] lg:pr-10">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold uppercase tracking-wider text-mustard">Carta</p>
              {langs.length > 1 ? (
                <nav aria-label="Idioma / Language" className="flex flex-wrap justify-end gap-1.5">
                  {langs.map((l) => (
                    <Link
                      aria-current={l.code === menu.lang ? 'true' : undefined}
                      className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-mustard ${
                        l.code === menu.lang ? 'bg-sand text-brand-deep' : 'bg-white/10 text-sand hover:bg-white/20'
                      }`}
                      hrefLang={l.code}
                      href={`${base}?lang=${l.code}`}
                      key={l.code}
                      lang={l.code}
                    >
                      {l.label}
                    </Link>
                  ))}
                </nav>
              ) : null}
            </div>
            <div className="flex items-center gap-4 md:gap-6">
              <span className="flex shrink-0 items-center justify-center rounded-3xl bg-sand p-1.5 shadow-lg shadow-black/25 md:p-2">
                <img
                  alt={`Logo de ${menu.barName}`}
                  className="h-20 w-auto max-w-40 rounded-2xl object-contain md:h-28 md:max-w-56"
                  decoding="async"
                  fetchPriority="high"
                  height={112}
                  loading="eager"
                  src={logo}
                  width={112}
                />
              </span>
              <h1 className="min-w-0 break-words font-display text-4xl leading-[1.05] tracking-tight md:text-6xl">
                {menu.barName}
              </h1>
            </div>
            <p className="hidden max-w-md text-lg leading-7 text-sand/85 md:block">{t.lead}</p>
          </div>
          <div className="relative hidden overflow-hidden rounded-l-[6rem] md:block">
            <img
              alt="Barra de tapas con pinchos, aceitunas y una copa de vino blanco"
              className="absolute inset-0 size-full object-cover"
              decoding="async"
              height={720}
              loading="lazy"
              src={COUNTER}
              width={480}
            />
            <div className="absolute inset-0 bg-linear-to-r from-brand-deep/35 to-transparent" />
          </div>
        </div>
      </header>

      {tabs.length > 0 ? <CategoryTabs label={t.menu} tabs={tabs} venue={venue} /> : null}

      <main>
        {menu.daily ? <DailyMenuSection d={menu.daily} /> : null}
        {menu.promotions.length > 0 ? (
          <section aria-label="Promociones y novedades" className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
            <ul className="grid gap-3 sm:grid-cols-2">
              {menu.promotions.map((p) => (
                <li className="rounded-2xl border border-mustard/50 bg-white p-4 shadow-sm" key={p.id}>
                  <p className="text-xs font-bold uppercase tracking-widest text-brand">{p.kind === 'novedad' ? 'Novedad' : 'Promoción'}</p>
                  <p className="mt-1 font-display text-xl text-brand-deep">{p.title}</p>
                  {p.body ? <p className="mt-1 whitespace-pre-line text-base text-ink/80">{p.body}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {menu.categories.length === 0 && !menu.daily ? (
          <section className="mx-auto max-w-xl px-4 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand/10 text-brand">
              <svg aria-hidden className="size-8" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
                <path d="M4 18h16M6 18a6 6 0 0 1 12 0M12 8v4M9 9.5l1.5 1.5M15 9.5 13.5 11" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h2 className="mt-5 font-display text-2xl text-brand-deep">{t.empty}</h2>
            <p className="mt-2 text-base leading-7 text-ink/75">{t.emptyText}</p>
          </section>
        ) : (
          menu.categories.map((c, i) => (
            <section
              aria-labelledby={`h-${c.id}`}
              className={`scroll-mt-16 ${i % 2 === 1 ? 'bg-sand-deep/55' : ''}`}
              id={`cat-${c.id}`}
              key={c.id}
            >
              <div className="mx-auto max-w-5xl px-4 py-9 sm:px-6 sm:py-12">
                <div className="flex items-center gap-4">
                  <h2 className="font-display text-3xl text-brand-deep sm:text-4xl" id={`h-${c.id}`}>
                    {c.name}
                  </h2>
                  <svg aria-hidden className="h-3 min-w-12 flex-1 text-mustard" fill="none" preserveAspectRatio="none" viewBox="0 0 120 12">
                    <path d="M0 6c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 30 0" stroke="currentColor" strokeLinecap="round" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
                  </svg>
                </div>
                <ul className="mt-6 grid gap-3 md:grid-cols-2 md:gap-4">
                  {c.items.map((item) => (
                    <Dish item={item} key={item.id} t={t} />
                  ))}
                </ul>
              </div>
            </section>
          ))
        )}
      </main>

      <p className="bg-sand px-4 pb-6 pt-2 text-center text-sm text-brand-deep/75">{VAT[menu.lang] ?? VAT.es}</p>

      {Object.values(menu.info).some(Boolean) ? (
        <section className="bg-sand px-4 py-8" id="info">
          <div className="mx-auto max-w-2xl space-y-3 text-brand-deep">
            {menu.info.about ? <p className="whitespace-pre-line text-base">{menu.info.about}</p> : null}
            {menu.info.address ? (
              <p>
                📍 {menu.info.mapsUrl ? <a className="font-semibold text-brand underline" href={menu.info.mapsUrl} target="_blank" rel="noopener noreferrer">{menu.info.address}</a> : menu.info.address}
              </p>
            ) : null}
            {menu.info.hours ? <p className="whitespace-pre-line">🕒 {menu.info.hours}</p> : null}
            {menu.info.wifi ? <p>📶 Wifi: {menu.info.wifi}</p> : null}
            {menu.info.instagram ? (
              <p>
                📷 <a className="font-semibold text-brand underline" href={`https://instagram.com/${menu.info.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer">@{menu.info.instagram.replace(/^@/, '')}</a>
              </p>
            ) : null}
            {menu.info.website ? (
              <p>
                🌐 <a className="font-semibold text-brand underline" href={menu.info.website} target="_blank" rel="noopener noreferrer">{menu.info.website.replace(/^https?:\/\//, '')}</a>
              </p>
            ) : null}
            {menu.info.allergyNote ? <p className="rounded-lg bg-white/70 p-3 text-sm">⚠️ {menu.info.allergyNote}</p> : null}
          </div>
        </section>
      ) : null}

      {menu.phone ? (
        <section className="bg-sand-deep/55 px-4 py-8 text-center" id="reserva">
          <h2 className="font-display text-3xl text-brand-deep">{t.book}</h2>
          <a className="mt-2 inline-flex min-h-11 items-center text-2xl font-bold text-brand underline-offset-4 hover:underline" href={/^https?:\/\//i.test(menu.phone) ? menu.phone : `tel:${menu.phone.replace(/[^\d+]/g, '')}`} {...(/^https?:\/\//i.test(menu.phone) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            {/^https?:\/\//i.test(menu.phone) ? t.bookBtn : menu.phone}
          </a>
        </section>
      ) : null}

      <footer className="bg-brand-deep px-4 py-6 text-sm text-sand/75">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p>{menu.barName}</p>
          <Link
            className="inline-flex min-h-9 items-center rounded-md px-1 underline-offset-4 transition-colors hover:text-sand hover:underline focus-visible:ring-2 focus-visible:ring-mustard"
            href="/legal"
          >
            Información legal
          </Link>
          <Link
            className="inline-flex min-h-9 items-center rounded-md px-1 underline-offset-4 transition-colors hover:text-sand hover:underline focus-visible:ring-2 focus-visible:ring-mustard"
            href="/admin"
          >
            Acceso del bar
          </Link>
        </div>
      </footer>
    </>
  );
}
