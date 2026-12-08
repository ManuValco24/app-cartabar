'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { dailyMenu, dailyMenuItems } from '@/db/schema';
import { DAILY_SECTIONS } from '@/lib/daily-menu';
import { parsePriceCents } from '@/lib/format';
import { upgradeMessage } from '@/lib/plans';
import { requireVenueEdit } from '@/lib/tenant';

type Result = { ok: true } | { ok: false; error: string };
type DishInput = { id?: string; section: string; name: string; description: string; photoUrl?: string | null; photoKey?: string | null };
export type DailyInput = { title: string; description: string; price: string; includes: string; dishes: DishInput[] };

const refresh = () => {
  revalidatePath('/');
  revalidatePath('/c/[slug]', 'page');
  revalidatePath('/admin/menu-dia');
};

/** Saves the general data and every dish (order = array order per section). The venue comes from the session. */
export async function saveDailyMenu(input: DailyInput): Promise<Result> {
  const a = await requireVenueEdit();
  if ('error' in a) return { ok: false, error: a.error };
  if (a.level < 2) return { ok: false, error: upgradeMessage(2) };
  const v = a.venue.id;
  const title = input.title.trim().slice(0, 80) || 'Menú del día';
  let cents = 0;
  if (input.price.trim()) {
    const c = parsePriceCents(input.price);
    if (c === null) return { ok: false, error: 'El precio no es válido (por ejemplo 12,50).' };
    cents = c;
  }
  if (input.dishes.length > 120) return { ok: false, error: 'Demasiados platos (máximo 120).' };
  const now = Date.now();
  const pos: Record<string, number> = {};
  const rows = [];
  for (const d of input.dishes) {
    if (!DAILY_SECTIONS.some((s) => s.code === d.section)) continue;
    const name = d.name.trim().slice(0, 120);
    if (!name) return { ok: false, error: 'Hay un plato sin nombre. Escríbelo o elimínalo.' };
    pos[d.section] = (pos[d.section] ?? 0) + 1;
    rows.push({
      id: crypto.randomUUID().slice(0, 12),
      venueId: v,
      section: d.section,
      name,
      description: d.description.trim().slice(0, 300),
      photoUrl: d.section === 'drink' ? null : d.photoUrl ?? null,
      photoKey: d.section === 'drink' ? null : d.photoKey ?? null,
      position: pos[d.section],
    });
  }
  const values = { title, description: input.description.trim().slice(0, 500), priceCents: cents, includes: input.includes.trim().slice(0, 600), updatedAt: now };
  await db.batch([
    db.insert(dailyMenu).values({ venueId: v, ...values }).onConflictDoUpdate({ target: dailyMenu.venueId, set: values }),
    db.delete(dailyMenuItems).where(eq(dailyMenuItems.venueId, v)),
    ...rows.map((r) => db.insert(dailyMenuItems).values(r)),
  ]);
  console.log('daily menu saved', v, rows.length);
  refresh();
  return { ok: true };
}

/** Shows or hides the menu in the public carta; keeps everything saved. */
export async function setDailyMenuEnabled(enabled: boolean): Promise<Result> {
  const a = await requireVenueEdit();
  if ('error' in a) return { ok: false, error: a.error };
  if (a.level < 2) return { ok: false, error: upgradeMessage(2) };
  const v = a.venue.id;
  await db
    .insert(dailyMenu)
    .values({ venueId: v, enabled: !!enabled, updatedAt: Date.now() })
    .onConflictDoUpdate({ target: dailyMenu.venueId, set: { enabled: !!enabled, updatedAt: Date.now() } });
  console.log('daily menu enabled', v, !!enabled);
  refresh();
  return { ok: true };
}
