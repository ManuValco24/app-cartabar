// The project's Drizzle schema — the source of truth for `npm run db:generate` (A3.5). Add the app's tables
// below. Event logs, telemetry and analytics streams do not belong in this database (A3.18).
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
export * from './schema.auth';


/** The bar: one row (id 'bar'). */
export const bar = sqliteTable('bar', {
  id: text().primaryKey(),
  name: text().notNull(),
  logoUrl: text('logo_url'),
  logoKey: text('logo_key'),
  phone: text().notNull().default(''),
  /** JSON {brand, deep, mustard, sand} as #rrggbb; empty = default palette */
  colors: text().notNull().default(''),
  updatedAt: integer('updated_at').notNull().default(0),
});

export const categories = sqliteTable(
  'categories',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [index('categories_position_idx').on(t.position)],
);

export const items = sqliteTable(
  'items',
  {
    id: text().primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    name: text().notNull(),
    description: text().notNull().default(''),
    priceCents: integer('price_cents').notNull().default(0),
    position: integer().notNull().default(0),
    /** comma-separated allergen codes (src/lib/allergens.ts) */
    allergens: text().notNull().default(''),
    /** 'visible' | 'soldout' | 'hidden' */
    status: text().notNull().default('visible'),
    photoUrl: text('photo_url'),
    photoKey: text('photo_key'),
    /** JSON {"precio":650,"tapa":300,"media":600,"plato":900}; empty = just price_cents */
    prices: text().notNull().default(''),
  },
  (t) => [index('items_category_position_idx').on(t.categoryId, t.position)],
);

/** AI/owner translations of an item (kind 'item') or a category (kind 'category'). */
export const translations = sqliteTable(
  'translations',
  {
    id: text().primaryKey(),
    kind: text().notNull(),
    refId: text('ref_id').notNull(),
    lang: text().notNull(),
    name: text().notNull(),
    description: text().notNull().default(''),
    reviewed: integer({ mode: 'boolean' }).notNull().default(false),
  },
  (t) => [uniqueIndex('translations_ref_lang_key').on(t.kind, t.refId, t.lang), index('translations_lang_idx').on(t.lang)],
);

/** Daily counters: kind 'view' (ref '') or 'section' (ref = category id). */
export const visitStats = sqliteTable(
  'visit_stats',
  {
    id: text().primaryKey(),
    day: text().notNull(),
    kind: text().notNull(),
    refId: text('ref_id').notNull().default(''),
    count: integer().notNull().default(0),
  },
  (t) => [index('visit_stats_day_idx').on(t.day)],
);
