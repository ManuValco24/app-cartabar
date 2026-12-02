'use server';

import { and, asc, count, eq, gt, lt, max, desc } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { bar, categories, items, translations } from '@/db/schema';
import { PRICE_KINDS, parsePriceCents } from '@/lib/format';
import { ALLERGENS } from '@/lib/allergens';
import { requireAdmin } from '@/lib/require-admin';

type Result = { ok: true } | { ok: false; error: string };
const NO: Result = { ok: false, error: 'No tienes permiso.' };
const id = () => crypto.randomUUID().slice(0, 12);
const refresh = () => {
  revalidatePath('/');
  revalidatePath('/admin');
};

export async function saveBarName(name: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  const n = name.trim().slice(0, 80);
  if (!n) return { ok: false, error: 'Escribe el nombre del bar.' };
  await db.update(bar).set({ name: n, updatedAt: Date.now() }).where(eq(bar.id, 'bar'));
  refresh();
  return { ok: true };
}

export async function saveBarPhone(phone: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  const p = phone.trim().replace(/[^\d+ ()-]/g, '').slice(0, 30);
  await db.update(bar).set({ phone: p, updatedAt: Date.now() }).where(eq(bar.id, 'bar'));
  refresh();
  return { ok: true };
}

export async function saveBarColors(colors: Record<string, string> | null): Promise<Result> {
  if (!(await requireAdmin())) return NO;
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
  await db.update(bar).set({ colors: value, updatedAt: Date.now() }).where(eq(bar.id, 'bar'));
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
  if (!(await requireAdmin())) return NO;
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
  if (input.id) {
    await db.update(items).set(values).where(eq(items.id, input.id));
  } else {
    const [row] = await db.select({ m: max(items.position) }).from(items).where(eq(items.categoryId, input.categoryId));
    await db.insert(items).values({ id: id(), ...values, position: (row?.m ?? 0) + 1 });
  }
  refresh();
  return { ok: true };
}

export async function deleteItem(itemId: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  await db.batch([
    db.delete(translations).where(and(eq(translations.kind, 'item'), eq(translations.refId, itemId))),
    db.delete(items).where(eq(items.id, itemId)),
  ]);
  refresh();
  return { ok: true };
}

export async function setItemStatus(itemId: string, status: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  if (!['visible', 'soldout', 'hidden'].includes(status)) return { ok: false, error: 'Estado no válido.' };
  await db.update(items).set({ status }).where(eq(items.id, itemId));
  refresh();
  return { ok: true };
}

export async function moveItem(itemId: string, dir: 'up' | 'down'): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  const [it] = await db.select().from(items).where(eq(items.id, itemId)).limit(1);
  if (!it) return { ok: false, error: 'No existe.' };
  const [other] = await db
    .select()
    .from(items)
    .where(
      and(
        eq(items.categoryId, it.categoryId),
        dir === 'up' ? lt(items.position, it.position) : gt(items.position, it.position),
      ),
    )
    .orderBy(dir === 'up' ? desc(items.position) : asc(items.position))
    .limit(1);
  if (other)
    await db.batch([
      db.update(items).set({ position: other.position }).where(eq(items.id, it.id)),
      db.update(items).set({ position: it.position }).where(eq(items.id, other.id)),
    ]);
  refresh();
  return { ok: true };
}

export async function saveCategory(catId: string | null, name: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  const n = name.trim().slice(0, 60);
  if (!n) return { ok: false, error: 'Escribe el nombre de la categoría.' };
  if (catId) await db.update(categories).set({ name: n }).where(eq(categories.id, catId));
  else {
    const [row] = await db.select({ m: max(categories.position) }).from(categories);
    await db.insert(categories).values({ id: id(), name: n, position: (row?.m ?? 0) + 1 });
  }
  refresh();
  return { ok: true };
}

export async function deleteCategory(catId: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  const [c] = await db.select({ n: count() }).from(items).where(eq(items.categoryId, catId));
  if ((c?.n ?? 0) > 0) return { ok: false, error: 'Esta categoría tiene platos. Muévelos o elimínalos primero.' };
  await db.batch([
    db.delete(translations).where(and(eq(translations.kind, 'category'), eq(translations.refId, catId))),
    db.delete(categories).where(eq(categories.id, catId)),
  ]);
  refresh();
  return { ok: true };
}

export async function moveCategory(catId: string, dir: 'up' | 'down'): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  const [c] = await db.select().from(categories).where(eq(categories.id, catId)).limit(1);
  if (!c) return { ok: false, error: 'No existe.' };
  const [other] = await db
    .select()
    .from(categories)
    .where(dir === 'up' ? lt(categories.position, c.position) : gt(categories.position, c.position))
    .orderBy(dir === 'up' ? desc(categories.position) : asc(categories.position))
    .limit(1);
  if (other)
    await db.batch([
      db.update(categories).set({ position: other.position }).where(eq(categories.id, c.id)),
      db.update(categories).set({ position: c.position }).where(eq(categories.id, other.id)),
    ]);
  refresh();
  return { ok: true };
}

export async function saveTranslation(trId: string, name: string, description: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  if (!name.trim()) return { ok: false, error: 'El nombre no puede estar vacío.' };
  await db
    .update(translations)
    .set({ name: name.trim().slice(0, 120), description: description.trim().slice(0, 300), reviewed: true })
    .where(eq(translations.id, trId));
  refresh();
  revalidatePath('/admin/idiomas');
  return { ok: true };
}

export async function approveLang(lang: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  await db.update(translations).set({ reviewed: true }).where(eq(translations.lang, lang));
  refresh();
  revalidatePath('/admin/idiomas');
  return { ok: true };
}

export async function removeLang(lang: string): Promise<Result> {
  if (!(await requireAdmin())) return NO;
  await db.delete(translations).where(eq(translations.lang, lang));
  refresh();
  revalidatePath('/admin/idiomas');
  return { ok: true };
}

export type ImportRow = { name: string; description: string; price: string; category: string };

export async function importItems(rows: ImportRow[]): Promise<Result & { added?: number }> {
  if (!(await requireAdmin())) return NO;
  const cats = await db.select().from(categories).orderBy(asc(categories.position));
  const byName = new Map(cats.map((c) => [c.name.toLowerCase(), c]));
  let catPos = Math.max(0, ...cats.map((c) => c.position));
  const posByCat = new Map<string, number>();
  for (const r of rows.slice(0, 200)) {
    const cents = parsePriceCents(r.price);
    const name = r.name.trim();
    if (!name || cents === null) continue;
    const catName = r.category.trim().slice(0, 60) || 'Platos';
    let cat = byName.get(catName.toLowerCase());
    if (!cat) {
      cat = { id: id(), name: catName, position: ++catPos };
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
      categoryId: cat.id,
      name: name.slice(0, 120),
      description: r.description.trim().slice(0, 300),
      priceCents: cents,
      position,
    });
  }
  refresh();
  return { ok: true, added: rows.length };
}
