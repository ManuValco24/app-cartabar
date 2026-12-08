'use server';

import { and, asc, count, desc, eq, gt, lt, max } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { bar, categories, items, translations } from '@/db/schema';
import { PRICE_KINDS, parsePriceCents } from '@/lib/format';
import { ALLERGENS } from '@/lib/allergens';
import { upgradeMessage } from '@/lib/plans';
import { requireVenueEdit } from '@/lib/tenant';

type Result = { ok: true } | { ok: false; error: string };
/** Session + own establishment + subscription allowing edits; every query below is filtered by that venue id. */
async function guard() {
  const a = await requireVenueEdit();
  return 'error' in a ? ({ ok: false, error: a.error } as const) : ({ ok: true, a, v: a.venue.id } as const);
}
const id = () => crypto.randomUUID().slice(0, 12);
const refresh = () => {
  revalidatePath('/');
  revalidatePath('/c/[slug]', 'page');
  revalidatePath('/admin');
};

export async function saveBarName(name: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const n = name.trim().slice(0, 80);
  if (!n) return { ok: false, error: 'Escribe el nombre del bar.' };
  await db.update(bar).set({ name: n, updatedAt: Date.now() }).where(eq(bar.id, v));
  refresh();
  return { ok: true };
}

export async function saveBarPhone(phone: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const raw = phone.trim();
  let p = '';
  if (/[a-z]/i.test(raw)) {
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw new Error('bad');
      p = u.toString().slice(0, 300);
    } catch {
      return { ok: false, error: 'Escribe un teléfono o una dirección web válida.' };
    }
  } else {
    p = raw.replace(/[^\d+ ()-]/g, '').slice(0, 30);
  }
  await db.update(bar).set({ phone: p, updatedAt: Date.now() }).where(eq(bar.id, v));
  refresh();
  return { ok: true };
}

export async function saveBarColors(colors: Record<string, string> | null): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  if (g.a.level < 2) return { ok: false, error: upgradeMessage(2) };
  const v = g.v;
  let value = '';
  if (colors) {
    const clean: Record<string, string> = {};
    for (const k of ['brand', 'deep', 'mustard', 'sand']) {
      const v = String(colors[k] ?? '');
      if (!/^#[0-9a-fA-F]{6}$/.test(v)) return { ok: false, error: 'Color no válido.' };
      clean[k] = v.toLowerCase();
    }
    value = JSON.stringify(clean);
  }
  await db.update(bar).set({ colors: value, updatedAt: Date.now() }).where(eq(bar.id, v));
  refresh();
  return { ok: true };
}

export type ItemInput = {
  id?: string;
  name: string;
  description: string;
  price: string;
  /** price kind code → text typed by the owner; only the marked kinds */
  prices: Record<string, string>;
  categoryId: string;
  allergens: string[];
  status: string;
  photoUrl?: string | null;
  photoKey?: string | null;
};

export async function saveItem(input: ItemInput): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const name = input.name.trim().slice(0, 120);
  if (!name) return { ok: false, error: 'Escribe el nombre.' };
  const parsed: Record<string, number> = {};
  for (const k of PRICE_KINDS) {
    if (input.prices?.[k.code] === undefined) continue;
    const c = parsePriceCents(input.prices[k.code]);
    if (c === null || !input.prices[k.code].trim()) return { ok: false, error: `El precio de «${k.label}» no es válido (por ejemplo 6,50).` };
    parsed[k.code] = c;
  }
  const first = Object.values(parsed)[0];
  if (first === undefined) return { ok: false, error: 'Marca al menos un precio: Precio, Tapa, Media o Plato.' };
  const cents = first;
  const codes = input.allergens.filter((a) => ALLERGENS.some((x) => x.code === a)).join(',');
  const status = ['visible', 'soldout', 'hidden'].includes(input.status) ? input.status : 'visible';
  const values = {
    name,
    description: input.description.trim().slice(0, 300),
    priceCents: cents,
    prices: JSON.stringify(parsed),
    categoryId: input.categoryId,
    allergens: codes,
    status,
    photoUrl: input.photoUrl ?? null,
    photoKey: input.photoKey ?? null,
  };
  const [cat] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.id, input.categoryId), eq(categories.venueId, v))).limit(1);
  if (!cat) return { ok: false, error: 'Categoría no válida.' };
  if (values.photoKey && !values.photoKey.includes(`/${v}/`)) values.photoKey = null;
  if (input.id) {
    await db.update(items).set(values).where(and(eq(items.id, input.id), eq(items.venueId, v)));
  } else {
    const [n] = await db.select({ n: count() }).from(items).where(eq(items.venueId, v));
    if (g.a.maxItems > 0 && (n?.n ?? 0) >= g.a.maxItems)
      return { ok: false, error: `Tu plan permite hasta ${g.a.maxItems} platos. Contacta con el administrador para ampliarlo.` };
    const [row] = await db.select({ m: max(items.position) }).from(items).where(eq(items.categoryId, input.categoryId));
    await db.insert(items).values({ id: id(), ...values, venueId: v, position: (row?.m ?? 0) + 1 });
  }
  refresh();
  return { ok: true };
}

export async function deleteItem(itemId: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  await db.batch([
    db.delete(translations).where(and(eq(translations.kind, 'item'), eq(translations.refId, itemId), eq(translations.venueId, v))),
    db.delete(items).where(and(eq(items.id, itemId), eq(items.venueId, v))),
  ]);
  refresh();
  return { ok: true };
}

export async function setItemStatus(itemId: string, status: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  if (!['visible', 'soldout', 'hidden'].includes(status)) return { ok: false, error: 'Estado no válido.' };
  await db.update(items).set({ status }).where(and(eq(items.id, itemId), eq(items.venueId, v)));
  refresh();
  return { ok: true };
}

export async function moveItem(itemId: string, dir: 'up' | 'down'): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const [it] = await db.select().from(items).where(and(eq(items.id, itemId), eq(items.venueId, v))).limit(1);
  if (!it) return { ok: false, error: 'No existe.' };
  const [other] = await db
    .select()
    .from(items)
    .where(
      and(
        eq(items.categoryId, it.categoryId),
        eq(items.venueId, v),
        dir === 'up' ? lt(items.position, it.position) : gt(items.position, it.position),
      ),
    )
    .orderBy(dir === 'up' ? desc(items.position) : asc(items.position))
    .limit(1);
  if (other)
    await db.batch([
      db.update(items).set({ position: other.position }).where(and(eq(items.id, it.id), eq(items.venueId, v))),
      db.update(items).set({ position: it.position }).where(and(eq(items.id, other.id), eq(items.venueId, v))),
    ]);
  refresh();
  return { ok: true };
}

export async function saveCategory(catId: string | null, name: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const n = name.trim().slice(0, 60);
  if (!n) return { ok: false, error: 'Escribe el nombre de la categoría.' };
  if (catId) await db.update(categories).set({ name: n }).where(and(eq(categories.id, catId), eq(categories.venueId, v)));
  else {
    const [row] = await db.select({ m: max(categories.position) }).from(categories).where(eq(categories.venueId, v));
    await db.insert(categories).values({ id: id(), name: n, venueId: v, position: (row?.m ?? 0) + 1 });
  }
  refresh();
  return { ok: true };
}

export async function deleteCategory(catId: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const [own] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.id, catId), eq(categories.venueId, v))).limit(1);
  if (!own) return { ok: false, error: 'No existe.' };
  const [c] = await db.select({ n: count() }).from(items).where(and(eq(items.categoryId, catId), eq(items.venueId, v)));
  if ((c?.n ?? 0) > 0) return { ok: false, error: 'Esta categoría tiene platos. Muévelos o elimínalos primero.' };
  await db.batch([
    db.delete(translations).where(and(eq(translations.kind, 'category'), eq(translations.refId, catId), eq(translations.venueId, v))),
    db.delete(categories).where(and(eq(categories.id, catId), eq(categories.venueId, v))),
  ]);
  refresh();
  return { ok: true };
}

export async function setCategoryVisible(catId: string, visible: boolean): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  await db.update(categories).set({ visible: !!visible }).where(and(eq(categories.id, catId), eq(categories.venueId, g.v)));
  refresh();
  return { ok: true };
}

export async function moveCategory(catId: string, dir: 'up' | 'down'): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const [c] = await db.select().from(categories).where(and(eq(categories.id, catId), eq(categories.venueId, v))).limit(1);
  if (!c) return { ok: false, error: 'No existe.' };
  const [other] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.venueId, v), dir === 'up' ? lt(categories.position, c.position) : gt(categories.position, c.position)))
    .orderBy(dir === 'up' ? desc(categories.position) : asc(categories.position))
    .limit(1);
  if (other)
    await db.batch([
      db.update(categories).set({ position: other.position }).where(and(eq(categories.id, c.id), eq(categories.venueId, v))),
      db.update(categories).set({ position: c.position }).where(and(eq(categories.id, other.id), eq(categories.venueId, v))),
    ]);
  refresh();
  return { ok: true };
}

export async function saveTranslation(trId: string, name: string, description: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  if (!name.trim()) return { ok: false, error: 'El nombre no puede estar vacío.' };
  await db
    .update(translations)
    .set({ name: name.trim().slice(0, 120), description: description.trim().slice(0, 300), reviewed: true })
    .where(and(eq(translations.id, trId), eq(translations.venueId, v)));
  refresh();
  revalidatePath('/admin/idiomas');
  return { ok: true };
}

export async function approveLang(lang: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  await db.update(translations).set({ reviewed: true }).where(and(eq(translations.lang, lang), eq(translations.venueId, v)));
  refresh();
  revalidatePath('/admin/idiomas');
  return { ok: true };
}

export async function removeLang(lang: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  await db.delete(translations).where(and(eq(translations.lang, lang), eq(translations.venueId, v)));
  refresh();
  revalidatePath('/admin/idiomas');
  return { ok: true };
}

export type ImportRow = { name: string; description: string; price: string; category: string };

export async function importItems(rows: ImportRow[]): Promise<Result & { added?: number }> {
  const g = await guard();
  if (!g.ok) return g;
  const v = g.v;
  const cats = await db.select().from(categories).where(eq(categories.venueId, v)).orderBy(asc(categories.position));
  const byName = new Map(cats.map((c) => [c.name.toLowerCase(), c]));
  let catPos = Math.max(0, ...cats.map((c) => c.position));
  const posByCat = new Map<string, number>();
  const [have] = await db.select({ n: count() }).from(items).where(eq(items.venueId, v));
  const room = g.a.maxItems - (have?.n ?? 0);
  let added = 0;
  for (const r of rows.slice(0, 200)) {
    if (g.a.maxItems > 0 && added >= room) break;
    const cents = parsePriceCents(r.price);
    const name = r.name.trim();
    if (!name || cents === null) continue;
    const catName = r.category.trim().slice(0, 60) || 'Platos';
    let cat = byName.get(catName.toLowerCase());
    if (!cat) {
      cat = { id: id(), name: catName, venueId: v, position: ++catPos, visible: true };
      await db.insert(categories).values(cat);
      byName.set(catName.toLowerCase(), cat);
    }
    if (!posByCat.has(cat.id)) {
      const [m] = await db.select({ m: max(items.position) }).from(items).where(eq(items.categoryId, cat.id));
      posByCat.set(cat.id, m?.m ?? 0);
    }
    const position = posByCat.get(cat.id)! + 1;
    posByCat.set(cat.id, position);
    await db.insert(items).values({
      id: id(),
      venueId: v,
      categoryId: cat.id,
      name: name.slice(0, 120),
      description: r.description.trim().slice(0, 300),
      priceCents: cents,
      position,
    });
    added++;
  }
  refresh();
  return { ok: true, added };
}
