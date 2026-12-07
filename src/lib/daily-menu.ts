import { asc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { dailyMenu, dailyMenuItems } from '@/db/schema';

export const DAILY_SECTIONS = [
  { code: 'first', label: 'Primeros platos', single: 'primer plato' },
  { code: 'second', label: 'Segundos platos', single: 'segundo plato' },
  { code: 'dessert', label: 'Postres', single: 'postre' },
  { code: 'drink', label: 'Bebidas', single: 'bebida' },
] as const;
export type DailySection = (typeof DAILY_SECTIONS)[number]['code'];

export type DailyDish = { id: string; section: string; name: string; description: string; photoUrl: string | null; photoKey: string | null };
export type DailyMenuData = { enabled: boolean; title: string; description: string; priceCents: number; includes: string; dishes: DailyDish[] };

/** Everything saved for a venue (even when hidden). Used by the admin; the public view checks `enabled`. */
export async function getDailyMenu(venueId: string): Promise<DailyMenuData> {
  const [[m], rows] = await db.batch([
    db.select().from(dailyMenu).where(eq(dailyMenu.venueId, venueId)).limit(1),
    db.select().from(dailyMenuItems).where(eq(dailyMenuItems.venueId, venueId)).orderBy(asc(dailyMenuItems.position)).limit(200),
  ]);
  return {
    enabled: m?.enabled ?? false,
    title: m?.title ?? 'Menú del día',
    description: m?.description ?? '',
    priceCents: m?.priceCents ?? 0,
    includes: m?.includes ?? '',
    dishes: rows.map((r) => ({ id: r.id, section: r.section, name: r.name, description: r.description, photoUrl: r.photoUrl, photoKey: r.photoKey })),
  };
}
