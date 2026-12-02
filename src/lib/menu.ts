import { asc, eq, ne } from 'drizzle-orm';

import { db } from '@/db';
import { bar, categories, items, translations } from '@/db/schema';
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
  barName: string;
  logoUrl: string | null;
  phone: string;
  colors: string;
  categories: MenuCategory[];
  /** languages with at least one reviewed translation, plus 'es' */
  languages: string[];
  lang: string;
};

/** The public menu: hidden items left out, sold-out ones flagged, texts in `lang` when a translation exists. */
export async function getMenu(lang = 'es'): Promise<Menu> {
  const { data } = await loadPage(() => [
    db.select().from(bar).where(eq(bar.id, 'bar')).limit(1),
    db.select().from(categories).orderBy(asc(categories.position)).limit(50),
    db.select().from(items).where(ne(items.status, 'hidden')).orderBy(asc(items.position)).limit(500),
    db.select().from(translations).where(eq(translations.reviewed, true)).limit(3000),
  ]);
  const [barRows, cats, its, trs] = data;
  const languages = ['es', ...Array.from(new Set(trs.map((t) => t.lang)))];
  const active = languages.includes(lang) ? lang : 'es';
  const tr = new Map(trs.filter((t) => t.lang === active).map((t) => [`${t.kind}:${t.refId}`, t]));
  return {
    barName: barRows[0]?.name ?? 'Carta',
    logoUrl: barRows[0]?.logoUrl ?? null,
    phone: barRows[0]?.phone ?? '',
    colors: barRows[0]?.colors ?? '',
    languages,
    lang: active,
    categories: cats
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

