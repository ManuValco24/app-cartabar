import { and, asc, eq, ne } from 'drizzle-orm';

import { db } from '@/db';
import { planLevel } from '@/lib/plans';
import { bar, categories, dailyMenu, dailyMenuItems, items, promotions, translations } from '@/db/schema';
import { loadPage } from '@/lib/load-page';

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  prices: string;
  allergens: string;
  soldOut: boolean;
  photoUrl: string | null;
};
export type MenuCategory = { id: string; name: string; items: MenuItem[] };
export type Menu = {
  /** false: no such establishment, or its subscription is cancelled */
  available: boolean;
  venueId: string;
  slug: string | null;
  barName: string;
  logoUrl: string | null;
  phone: string;
  info: { about: string; address: string; mapsUrl: string; hours: string; instagram: string; website: string; wifi: string; allergyNote: string };
  colors: string;
  categories: MenuCategory[];
  /** languages with at least one reviewed translation, plus 'es' */
  languages: string[];
  lang: string;
  promotions: { id: string; kind: string; title: string; body: string }[];
  /** the daily menu, only when the owner turned it on and it has dishes */
  daily: { title: string; description: string; priceCents: number; includes: string; sections: { code: string; dishes: { id: string; name: string; description: string; photoUrl: string | null }[] }[] } | null;
};

/** The public menu: hidden items left out, sold-out ones flagged, texts in `lang` when a translation exists. */
export async function getMenu(lang = 'es', venue = 'bar'): Promise<Menu> {
  const { data } = await loadPage(() => [
    db.select().from(bar).where(eq(bar.id, venue)).limit(1),
    db.select().from(categories).where(eq(categories.venueId, venue)).orderBy(asc(categories.position)).limit(50),
    db.select().from(items).where(and(eq(items.venueId, venue), ne(items.status, 'hidden'))).orderBy(asc(items.position)).limit(500),
    db.select().from(translations).where(and(eq(translations.venueId, venue), eq(translations.reviewed, true))).limit(3000),
    db.select().from(dailyMenu).where(and(eq(dailyMenu.venueId, venue), eq(dailyMenu.enabled, true))).limit(1),
    db.select().from(dailyMenuItems).where(eq(dailyMenuItems.venueId, venue)).orderBy(asc(dailyMenuItems.position)).limit(200),
    db.select().from(promotions).where(and(eq(promotions.venueId, venue), eq(promotions.visible, true))).orderBy(asc(promotions.position)).limit(20),
  ]);
  const [barRows, cats, its, trs, dm, dmItems, promos] = data;
  const sections = ['first', 'second', 'dessert', 'drink']
    .map((code) => ({ code, dishes: dmItems.filter((d) => d.section === code).map((d) => ({ id: d.id, name: d.name, description: d.description, photoUrl: d.photoUrl })) }))
    .filter((s) => s.dishes.length > 0);
  const languages = ['es', ...Array.from(new Set(trs.map((t) => t.lang)))];
  const active = languages.includes(lang) ? lang : 'es';
  const tr = new Map(trs.filter((t) => t.lang === active).map((t) => [`${t.kind}:${t.refId}`, t]));
  return {
    available: !!barRows[0] && barRows[0].status !== 'cancelled',
    venueId: venue,
    slug: barRows[0]?.slug ?? null,
    barName: barRows[0]?.name ?? 'Carta',
    logoUrl: barRows[0]?.logoUrl ?? null,
    phone: barRows[0]?.phone ?? '',
    info: { about: barRows[0]?.about ?? '', address: barRows[0]?.address ?? '', mapsUrl: barRows[0]?.mapsUrl ?? '', hours: barRows[0]?.hours ?? '', instagram: barRows[0]?.instagram ?? '', website: barRows[0]?.website ?? '', wifi: barRows[0]?.wifi ?? '', allergyNote: barRows[0]?.allergyNote ?? '' },
    colors: barRows[0]?.colors ?? '',
    languages,
    lang: active,
    promotions: planLevel(barRows[0]?.planId) >= 2 ? promos.map((p) => ({ id: p.id, kind: p.kind, title: p.title, body: p.body })) : [],
    daily: dm[0] && sections.length > 0 && planLevel(barRows[0]?.planId) >= 2 ? { title: dm[0].title, description: dm[0].description, priceCents: dm[0].priceCents, includes: dm[0].includes, sections } : null,
    categories: cats
      .filter((c) => c.visible)
      .map((c) => ({
        id: c.id,
        name: tr.get(`category:${c.id}`)?.name ?? c.name,
        items: its
          .filter((i) => i.categoryId === c.id)
          .map((i) => {
            const t = tr.get(`item:${i.id}`);
            return {
              id: i.id,
              name: t?.name ?? i.name,
              description: t ? t.description : i.description,
              priceCents: i.priceCents,
              prices: i.prices,
              allergens: i.allergens,
              soldOut: i.status === 'soldout',
              photoUrl: i.photoUrl,
            };
          }),
      }))
      .filter((c) => c.items.length > 0),
  };
}

