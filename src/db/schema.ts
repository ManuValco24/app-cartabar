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
  /** self-service sign-up: person in charge and billing data (never card data) */
  ownerName: text('owner_name').notNull().default(''),
  ownerEmail: text('owner_email').notNull().default(''),
  ownerPhone: text('owner_phone').notNull().default(''),
  billingName: text('billing_name').notNull().default(''),
  billingTaxId: text('billing_tax_id').notNull().default(''),
  billingAddress: text('billing_address').notNull().default(''),
  /** when the terms, privacy policy and contracting conditions were accepted (ms) */
  termsAcceptedAt: integer('terms_accepted_at'),
  /** public info shown on the menu */
  about: text().notNull().default(''),
  address: text().notNull().default(''),
  mapsUrl: text('maps_url').notNull().default(''),
  hours: text().notNull().default(''),
  instagram: text().notNull().default(''),
  website: text().notNull().default(''),
  wifi: text().notNull().default(''),
  allergyNote: text('allergy_note').notNull().default(''),
}, (t) => [uniqueIndex('bar_slug_key').on(t.slug), index('bar_status_idx').on(t.status), index('bar_created_idx').on(t.createdAt), index('bar_plan_idx').on(t.planId), index('bar_name_idx').on(t.name)]);

export const categories = sqliteTable(
  'categories',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    position: integer().notNull().default(0),
    venueId: text('venue_id').notNull().default('bar'),
    visible: integer({ mode: 'boolean' }).notNull().default(true),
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
  description: text().notNull().default(''),
  /** price of the yearly billing, in cents; 0 = no yearly option. priceCents is the monthly price. */
  priceYearCents: integer('price_year_cents').notNull().default(0),
  /** one feature per line */
  features: text().notNull().default(''),
  trialEnabled: integer('trial_enabled', { mode: 'boolean' }).notNull().default(true),
  /** null = the platform's default trial length */
  trialDays: integer('trial_days'),
  sortOrder: integer('sort_order').notNull().default(0),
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
  (t) => [index('subscription_events_venue_idx').on(t.venueId, t.createdAt), index('subscription_events_created_idx').on(t.createdAt)],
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

/** One subscription per establishment. Prices are copied here at checkout: a later price change never touches it. */
export const subscriptions = sqliteTable(
  'subscriptions',
  {
    venueId: text('venue_id').primaryKey().references(() => bar.id),
    planId: text('plan_id'),
    /** 'month' | 'year' */
    interval: text().notNull().default('month'),
    /** commercial status from the payment provider: incomplete | trialing | active | past_due | canceling | cancelled */
    status: text().notNull().default('incomplete'),
    stripeCustomerId: text('stripe_customer_id'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    trialStart: integer('trial_start'),
    trialEnd: integer('trial_end'),
    currentPeriodEnd: integer('current_period_end'),
    cancelAtPeriodEnd: integer('cancel_at_period_end', { mode: 'boolean' }).notNull().default(false),
    /** price locked at checkout (cents, per interval) */
    amountCents: integer('amount_cents').notNull().default(0),
    lastPaymentAt: integer('last_payment_at'),
    lastPaymentCents: integer('last_payment_cents'),
    /** extra access granted by the superadmin (ms) */
    courtesyUntil: integer('courtesy_until'),
    createdAt: integer('created_at').notNull().default(0),
    updatedAt: integer('updated_at').notNull().default(0),
  },
  (t) => [
    uniqueIndex('subscriptions_stripe_sub_key').on(t.stripeSubscriptionId),
    index('subscriptions_customer_idx').on(t.stripeCustomerId),
    index('subscriptions_status_end_idx').on(t.status, t.trialEnd),
    index('subscriptions_status_period_idx').on(t.status, t.currentPeriodEnd),
    index('subscriptions_plan_idx').on(t.planId),
  ],
);

/** Payments and failed charges of each establishment, from verified provider events. */
export const payments = sqliteTable(
  'payments',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull(),
    /** invoice id, or 'sub:<id>:<periodEnd>' when only the subscription was seen */
    ref: text().notNull(),
    /** 'paid' | 'failed' */
    status: text().notNull(),
    amountCents: integer('amount_cents').notNull().default(0),
    invoiceNumber: text('invoice_number').notNull().default(''),
    hostedUrl: text('hosted_url').notNull().default(''),
    pdfUrl: text('pdf_url').notNull().default(''),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('payments_ref_key').on(t.ref), index('payments_venue_idx').on(t.venueId, t.createdAt), index('payments_status_idx').on(t.status, t.createdAt)],
);

/** Provider events already processed (an event id is handled once). */
export const stripeEvents = sqliteTable('stripe_events', {
  id: text().primaryKey(),
  type: text().notNull(),
  createdAt: integer('created_at').notNull(),
});

/** Everything the superadmin changes about an establishment, plus internal notes (action 'note'). */
export const activityLog = sqliteTable(
  'activity_log',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull(),
    actorUserId: text('actor_user_id').notNull().default(''),
    action: text().notNull(),
    detail: text().notNull().default(''),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('activity_log_venue_idx').on(t.venueId, t.createdAt)],
);

/** Every automatic e-mail: sent or failed. (venue, kind, ref) is unique, so a notice is never sent twice. */
export const emailLog = sqliteTable(
  'email_log',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull(),
    toEmail: text('to_email').notNull(),
    kind: text().notNull(),
    ref: text().notNull().default(''),
    /** 'sent' | 'error' */
    status: text().notNull(),
    error: text().notNull().default(''),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('email_log_once_key').on(t.venueId, t.kind, t.ref), index('email_log_created_idx').on(t.createdAt), index('email_log_status_idx').on(t.status, t.createdAt)],
);

/** Daily menu of an establishment (one row per venue). `enabled` shows/hides it publicly; nothing is deleted when hidden. */
export const dailyMenu = sqliteTable('daily_menu', {
  venueId: text('venue_id').primaryKey().references(() => bar.id),
  enabled: integer({ mode: 'boolean' }).notNull().default(false),
  title: text().notNull().default('Menú del día'),
  description: text().notNull().default(''),
  priceCents: integer('price_cents').notNull().default(0),
  includes: text().notNull().default(''),
  updatedAt: integer('updated_at').notNull().default(0),
});

/** Dishes of the daily menu. section: 'first' | 'second' | 'dessert' | 'drink'. */
export const dailyMenuItems = sqliteTable(
  'daily_menu_items',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull().references(() => bar.id),
    section: text().notNull(),
    name: text().notNull(),
    description: text().notNull().default(''),
    photoUrl: text('photo_url'),
    photoKey: text('photo_key'),
    position: integer().notNull().default(0),
  },
  (t) => [index('daily_menu_items_venue_idx').on(t.venueId, t.section, t.position)],
);

/** Promotions and news shown on the public menu (Professional plan and above). */
export const promotions = sqliteTable(
  'promotions',
  {
    id: text().primaryKey(),
    venueId: text('venue_id').notNull().references(() => bar.id),
    /** 'promo' | 'novedad' */
    kind: text().notNull().default('promo'),
    title: text().notNull(),
    body: text().notNull().default(''),
    visible: integer({ mode: 'boolean' }).notNull().default(true),
    position: integer().notNull().default(0),
    createdAt: integer('created_at').notNull().default(0),
  },
  (t) => [index('promotions_venue_idx').on(t.venueId, t.position)],
);
