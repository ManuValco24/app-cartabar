// The project's Drizzle schema — the source of truth for `npm run db:generate` (A3.5). Add the app's tables
// below. Event logs, telemetry and analytics streams do not belong in this database (A3.18).
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from './schema.auth';
export * from './schema.auth';


/** An establishment (tenant). Row 'bar' is the original one. Status/plan/grace are changed only by the superadmin. */
export const bar = sqliteTable('bar', {
  id: text().primaryKey(),
  name: text().notNull(),
  logoUrl: text('logo_url'),
  logoKey: text('logo_key'),
  phone: text().notNull().default(''),
  /** JSON {brand, deep, mustard, sand} as #rrggbb; empty = default palette */
  colors: text().notNull().default(''),
  updatedAt: integer('updated_at').notNull().default(0),
  /** public address /c/<slug> */
  slug: text(),
  /** 'active' | 'past_due' | 'suspended' | 'cancelled' */
  status: text().notNull().default('active'),
  planId: text('plan_id'),
  /** grace days after 'past_due' before editing stops; null = platform default */
  graceDays: integer('grace_days'),
  /** ms timestamp of the last status change */
  statusSince: integer('status_since').notNull().default(0),
  createdAt: integer('created_at').notNull().default(0),
}, (t) => [uniqueIndex('bar_slug_key').on(t.slug), index('bar_status_idx').on(t.status)]);

export const categories = sqliteTable(
  'categories',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    position: integer().notNull().default(0),
    venueId: text('venue_id').notNull().default('bar'),
  },
  (t) => [index('categories_position_idx').on(t.position), index('categories_venue_idx').on(t.venueId, t.position)],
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
    venueId: text('venue_id').notNull().default('bar'),
  },
  (t) => [index('items_category_position_idx').on(t.categoryId, t.position), index('items_venue_idx').on(t.venueId)],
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
    venueId: text('venue_id').notNull().default('bar'),
  },
  (t) => [uniqueIndex('translations_ref_lang_key').on(t.kind, t.refId, t.lang), index('translations_lang_idx').on(t.lang), index('translations_venue_idx').on(t.venueId, t.lang)],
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
    venueId: text('venue_id').notNull().default('bar'),
  },
  (t) => [index('visit_stats_day_idx').on(t.day), index('visit_stats_venue_idx').on(t.venueId, t.day)],
);

/** Subscription plans, created and edited only by the superadmin. maxItems 0 = unlimited. */
export const plans = sqliteTable('plans', {
  id: text().primaryKey(),
  name: text().notNull(),
  priceCents: integer('price_cents').notNull().default(0),
  /** 'month' | 'year' */
  period: text().notNull().default('month'),
  maxItems: integer('max_items').notNull().default(0),
  active: integer({ mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull().default(0),
});

/** Who may manage which establishment. One establishment per user. Written only by the superadmin / an invitation. */
export const venueMembers = sqliteTable(
  'venue_members',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull().references(() => bar.id),
    userId: text('user_id').notNull().references(() => users.id),
    role: text().notNull().default('owner'),
    createdAt: integer('created_at').notNull().default(0),
  },
  (t) => [uniqueIndex('venue_members_user_key').on(t.userId), index('venue_members_venue_idx').on(t.venueId)],
);

/** Invitations: the only way to open an account (the database refuses any other new user). Token stored hashed. */
export const invitations = sqliteTable(
  'invitations',
  {
    id: text().primaryKey(),
    email: text().notNull(),
    tokenHash: text('token_hash').notNull(),
    venueId: text('venue_id').notNull().references(() => bar.id),
    expiresAt: integer('expires_at').notNull(),
    usedAt: integer('used_at'),
    revokedAt: integer('revoked_at'),
    createdBy: text('created_by').notNull().default(''),
    createdAt: integer('created_at').notNull().default(0),
  },
  (t) => [uniqueIndex('invitations_token_key').on(t.tokenHash), index('invitations_email_idx').on(t.email), index('invitations_venue_idx').on(t.venueId)],
);

/** Log of every subscription status change. */
export const subscriptionEvents = sqliteTable(
  'subscription_events',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull(),
    fromStatus: text('from_status').notNull().default(''),
    toStatus: text('to_status').notNull(),
    reason: text().notNull().default(''),
    actorUserId: text('actor_user_id').notNull().default(''),
    createdAt: integer('created_at').notNull().default(0),
  },
  (t) => [index('subscription_events_venue_idx').on(t.venueId, t.createdAt)],
);

/** Platform settings (e.g. default_grace_days, superadmin_email). */
export const platformSettings = sqliteTable('platform_settings', {
  key: text().primaryKey(),
  value: text().notNull().default(''),
});

/** Legal texts shown at /legal/<slug>, edited by the superadmin. */
export const legalDocs = sqliteTable('legal_docs', {
  slug: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull().default(''),
  position: integer().notNull().default(0),
  updatedAt: integer('updated_at').notNull().default(0),
});
