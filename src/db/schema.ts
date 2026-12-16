import { tsVector } from "@/db/custom-types/ts-vector";
import type { ItemUpdateChanges } from "@/db/item-changes";
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  char,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const itemTypeEnum = pgEnum("item_type_enum", ["Generic", "Liquid"]);
export type ItemType = (typeof itemTypeEnum.enumValues)[number];

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  itemId: integer("itemid").notNull().unique(),
  shortname: varchar("shortname", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description").notNull().default(""),
  category: varchar("category", { length: 255 }).notNull(),
  stackSize: integer("stack_size").notNull().default(1),
  itemType: itemTypeEnum("item_type").notNull().default("Generic"),
  imagePath: varchar("image_path", { length: 255 }).notNull(),
  insertable: boolean("insertable").notNull().default(true),
  // The snapshot's icon fingerprint. Icon URLs carry it so a redrawn icon
  // gets past a year of immutable caching.
  iconVersion: varchar("icon_version", { length: 16 }),
});

export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;

export const itemsRelations = relations(items, ({ many }) => ({
  filterItems: many(filterItems),
}));

/**
 * One row per game build worth announcing, written by the same transaction
 * that applies the snapshot. The Discord post is what `posted_at` tracks, so
 * a post that fails goes out on the next boot instead of being lost.
 */
export const itemAnnouncements = pgTable("item_announcements", {
  manifestId: varchar("manifest_id", { length: 32 }).primaryKey(),
  changes: jsonb("changes").notNull().$type<ItemUpdateChanges>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  postedAt: timestamp("posted_at"),
});

export type ItemAnnouncement = typeof itemAnnouncements.$inferSelect;
export type NewItemAnnouncement = typeof itemAnnouncements.$inferInsert;

export const aiCategorizationStatusEnum = pgEnum(
  "ai_categorization_status_enum",
  ["idle", "pending", "processing", "ok", "failed"],
);

export const filters = pgTable(
  "filters",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: varchar("description", { length: 255 }),
    authorId: varchar("author_id", { length: 255 }).notNull(),
    imagePath: varchar("image_path", { length: 255 }).notNull(),
    isPublic: boolean("is_public").notNull().default(false),
    categoryId: integer("category_id").references(() => userCategories.id, {
      onDelete: "set null",
    }),
    subCategoryId: integer("sub_category_id").references(
      () => subCategories.id,
      { onDelete: "set null" },
    ),
    order: integer("order").default(0).notNull(),
    // Source filter this was forked from. SET NULL on delete so removing a
    // source drops its attribution and remix counts.
    forkedFromId: integer("forked_from_id").references(
      (): AnyPgColumn => filters.id,
      { onDelete: "set null" },
    ),
    // Source author's user id, kept even after the source filter is deleted.
    forkedFromAuthorId: varchar("forked_from_author_id", { length: 255 }),
    // Null means the Output container card is off.
    outputContainerId: integer("output_container_id").references(
      () => items.id,
      { onDelete: "set null" },
    ),
    viewCount: integer("view_count").default(0),
    exportCount: integer("export_count").default(0),
    popularityScore: integer("popularity_score").default(0),
    searchVector: tsVector("search_vector"),
    aiCategorizationStatus: aiCategorizationStatusEnum(
      "ai_categorization_status",
    )
      .notNull()
      .default("idle"),
    aiCategorizationContentHash: varchar("ai_categorization_content_hash", {
      length: 64,
    }),
    aiCategorizedAt: timestamp("ai_categorized_at"),
    aiCategorizationAttempts: integer("ai_categorization_attempts")
      .notNull()
      .default(0),
    aiCategorizationError: varchar("ai_categorization_error", { length: 500 }),
    createdAt: timestamp("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex("filters_id_idx").on(t.id),
    index("filters_popularity_idx").on(t.popularityScore.desc(), t.id.asc()),
    index("filters_created_at_idx").on(t.createdAt.desc(), t.id.asc()),
    index("filters_updated_at_idx").on(t.updatedAt.desc(), t.id.asc()),
    index("filters_export_count_idx").on(t.exportCount.desc(), t.id.asc()),
    index("filters_search_idx").using("gin", t.searchVector),
    index("filters_ai_status_idx").on(t.aiCategorizationStatus),
    index("filters_forked_from_idx").on(t.forkedFromId),
  ],
);

export type Filter = typeof filters.$inferSelect;
export type NewFilter = typeof filters.$inferInsert;

export const filtersRelations = relations(filters, ({ many, one }) => ({
  filterItems: many(filterItems),
  userCategory: one(userCategories, {
    fields: [filters.categoryId],
    references: [userCategories.id],
  }),
  subCategory: one(subCategories, {
    fields: [filters.subCategoryId],
    references: [subCategories.id],
  }),
  tagAssignments: many(filterTagAssignments),
  outputContainer: one(items, {
    fields: [filters.outputContainerId],
    references: [items.id],
  }),
}));

export const filterItems = pgTable(
  "filter_items",
  {
    id: serial("id").primaryKey(),
    filterId: integer("filter_id")
      .notNull()
      .references(() => filters.id, { onDelete: "cascade" }),
    itemId: integer("item_id").references(() => items.id, {
      onDelete: "cascade",
    }),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "no action",
    }),
    max: integer("max").notNull().default(0),
    buffer: integer("buffer").notNull().default(0),
    min: integer("min").notNull().default(0),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => ({
    uniqueIndex: uniqueIndex("unique_idx").on(t.itemId, t.filterId),
  }),
);

export type FilterItem = typeof filterItems.$inferSelect;
export type NewFilterItem = typeof filterItems.$inferInsert;

export const filterItemRelations = relations(filterItems, ({ one }) => ({
  filter: one(filters, {
    fields: [filterItems.filterId],
    references: [filters.id],
  }),
  item: one(items, {
    fields: [filterItems.itemId],
    references: [items.id],
  }),
  category: one(categories, {
    fields: [filterItems.categoryId],
    references: [categories.id],
  }),
}));

export const filterEventEnum = pgEnum("filter_event_enum", ["view", "export"]);

export const filterEvents = pgTable("filter_events", {
  id: serial("id").primaryKey(),
  filterId: integer("filter_id")
    .notNull()
    .references(() => filters.id, {
      onDelete: "cascade",
    }),
  eventType: filterEventEnum("event_type").notNull(),
  userId: varchar("user_id", { length: 255 }),
  ip: varchar("ip", { length: 255 }),
  timestamp: timestamp("created_at")
    .notNull()
    .default(sql`now()`),
});

export type FilterEvent = typeof filterEvents.$inferSelect;
export type NewFilterEvent = typeof filterEvents.$inferInsert;

export const categories = pgTable("categories", {
  id: integer("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
});

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export const feedbackTypeEnum = pgEnum("feedback_type_enum", [
  "bug",
  "feature",
  "general",
]);
export const ratingEnum = pgEnum("rating_enum", ["1", "2", "3", "4", "5"]);

export const feedback = pgTable("feedback", {
  id: serial("id").primaryKey(),
  authorId: varchar("author_id", { length: 255 }).notNull(),
  feedbackType: feedbackTypeEnum("feedback_type").notNull(),
  feedback: varchar("feedback", { length: 255 }).notNull(),
  rating: ratingEnum("rating").notNull(),
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`now()`),
});

export type Feedback = typeof feedback.$inferSelect;
export type NewFeedback = typeof feedback.$inferInsert;

export const bookmarks = pgTable("bookmarks", {
  id: serial("id").primaryKey(),
  authorId: varchar("author_id", { length: 255 }).notNull(),
  filterId: integer("filter_id")
    .notNull()
    .references(() => filters.id, { onDelete: "cascade" }),
});

export const bookmarkRelations = relations(bookmarks, ({ one }) => ({
  filter: one(filters, {
    fields: [bookmarks.filterId],
    references: [filters.id],
  }),
}));

export const userCategories = pgTable("user_categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  userId: varchar("user_id", { length: 255 }).notNull(),
  order: integer("order").notNull().default(0),
});

export const subCategories = pgTable("user_sub_categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  userId: varchar("user_id", { length: 255 }).notNull(),
  parentId: integer("parent_id")
    .notNull()
    .references(() => userCategories.id, { onDelete: "cascade" }),
  order: integer("order").notNull().default(0),
});

export const uncategorizedPositionEnum = pgEnum("uncategorized_position_enum", [
  "top",
  "bottom",
]);

export const userPreferences = pgTable("user_preferences", {
  userId: varchar("user_id", { length: 255 }).primaryKey(),
  uncategorizedPosition: uncategorizedPositionEnum("uncategorized_position")
    .notNull()
    .default("top"),
});

export type UserPreferences = typeof userPreferences.$inferSelect;
export type NewUserPreferences = typeof userPreferences.$inferInsert;

export type UserCategory = typeof userCategories.$inferSelect;
export type NewUserCategory = typeof userCategories.$inferInsert;
export type SubCategory = typeof subCategories.$inferSelect;
export type NewSubCategory = typeof subCategories.$inferInsert;

export const userCategoriesRelations = relations(
  userCategories,
  ({ many }) => ({
    filters: many(filters),
    subCategories: many(subCategories),
  }),
);

export const subCategoriesRelations = relations(
  subCategories,
  ({ one, many }) => ({
    parent: one(userCategories, {
      fields: [subCategories.parentId],
      references: [userCategories.id],
    }),
    filters: many(filters),
  }),
);

export const donationPlatformEnum = pgEnum("donation_platform_enum", [
  "kofi",
  "buyMeACoffee",
]);

export const donationTypeEnum = pgEnum("donation_type_enum", [
  "Donation",
  "Subscription",
]);

export const donations = pgTable(
  "donations",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 255 }),
    email: varchar("email", { length: 255 }),
    platform: donationPlatformEnum("platform").notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    type: donationTypeEnum("type").notNull(),
    transactionId: varchar("transaction_id", { length: 255 })
      .unique()
      .notNull(),
    createdAt: timestamp("timestamp").defaultNow().notNull(),
  },
  (t) => [
    index("donations_user_idx").on(t.userId),
    index("donations_email_idx").on(t.email),
  ],
);

export type Donation = typeof donations.$inferSelect;
export type NewDonation = typeof donations.$inferInsert;

export const shareTokens = pgTable("share_token", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull(),
  token: char("token", { length: 21 }).notNull(),
  revoked: boolean("revoked").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const shareTokenRelations = relations(shareTokens, ({ many }) => ({
  sharedFilters: many(sharedFilters),
}));

export type ShareToken = typeof shareTokens.$inferSelect;
export type NewShareToken = typeof shareTokens.$inferInsert;

export const sharedFilters = pgTable("shared_filters", {
  id: serial("id").primaryKey(),
  filterId: integer("filter_id").references(() => filters.id, {
    onDelete: "cascade",
  }),
  shareTokenId: integer("share_token_id").references(() => shareTokens.id, {
    onDelete: "cascade",
  }),
  senderId: varchar("sender_id", { length: 255 }).notNull(),
});

export const sharedFiltersRelations = relations(sharedFilters, ({ one }) => ({
  filter: one(filters, {
    fields: [sharedFilters.filterId],
    references: [filters.id],
  }),
  shareToken: one(shareTokens, {
    fields: [sharedFilters.shareTokenId],
    references: [shareTokens.id],
  }),
}));

export type SharedFilter = typeof sharedFilters.$inferSelect;
export type NewSharedFilter = typeof sharedFilters.$inferInsert;

export const paynowCustomers = pgTable("paynow_customers", {
  userId: varchar("user_id", { length: 255 }).primaryKey(),
  paynowCustomerId: varchar("paynow_customer_id", { length: 255 })
    .notNull()
    .unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type PaynowCustomer = typeof paynowCustomers.$inferSelect;
export type NewPaynowCustomer = typeof paynowCustomers.$inferInsert;

export const subscriptionIntervalEnum = pgEnum("subscription_interval_enum", [
  "monthly",
  "yearly",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status_enum", [
  "active",
  "canceled",
  "refunded",
  "chargeback",
]);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    paynowSubscriptionId: varchar("paynow_subscription_id", { length: 255 })
      .notNull()
      .unique(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    paynowCustomerId: varchar("paynow_customer_id", { length: 255 }).notNull(),
    productId: varchar("product_id", { length: 255 }).notNull(),
    interval: subscriptionIntervalEnum("interval").notNull(),
    status: subscriptionStatusEnum("status").notNull(),
    currentPeriodStart: timestamp("current_period_start"),
    currentPeriodEnd: timestamp("current_period_end"),
    canceledAt: timestamp("canceled_at"),
    benefitsRevoked: boolean("benefits_revoked").notNull().default(false),
    pendingSwitch: subscriptionIntervalEnum("pending_switch"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("subscriptions_user_idx").on(t.userId),
    index("subscriptions_status_idx").on(t.status),
  ],
);

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;

export const tagStatusEnum = pgEnum("tag_status_enum", ["active", "archived"]);

export const tagProposalStatusEnum = pgEnum("tag_proposal_status_enum", [
  "pending",
  "approved",
  "rejected",
  "merged",
]);

export const filterTags = pgTable(
  "filter_tags",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 64 }).notNull().unique(),
    label: varchar("label", { length: 64 }).notNull(),
    description: varchar("description", { length: 255 }),
    status: tagStatusEnum("status").notNull().default("active"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("filter_tags_status_idx").on(t.status)],
);

export type FilterTag = typeof filterTags.$inferSelect;
export type NewFilterTag = typeof filterTags.$inferInsert;

export const filterTagAssignments = pgTable(
  "filter_tag_assignments",
  {
    id: serial("id").primaryKey(),
    filterId: integer("filter_id")
      .notNull()
      .references(() => filters.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => filterTags.id, { onDelete: "cascade" }),
    rank: integer("rank").notNull(),
    confidence: numeric("confidence", { precision: 3, scale: 2 }),
    modelVersion: varchar("model_version", { length: 64 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("filter_tag_unique").on(t.filterId, t.tagId),
    index("filter_tag_filter_idx").on(t.filterId, t.rank),
    index("filter_tag_tag_idx").on(t.tagId),
  ],
);

export type FilterTagAssignment = typeof filterTagAssignments.$inferSelect;
export type NewFilterTagAssignment = typeof filterTagAssignments.$inferInsert;

export const filterTagAssignmentsRelations = relations(
  filterTagAssignments,
  ({ one }) => ({
    filter: one(filters, {
      fields: [filterTagAssignments.filterId],
      references: [filters.id],
    }),
    tag: one(filterTags, {
      fields: [filterTagAssignments.tagId],
      references: [filterTags.id],
    }),
  }),
);

export const filterTagsRelations = relations(filterTags, ({ many }) => ({
  assignments: many(filterTagAssignments),
}));

export const filterTagProposals = pgTable(
  "filter_tag_proposals",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 64 }).notNull(),
    label: varchar("label", { length: 64 }).notNull(),
    rationale: varchar("rationale", { length: 500 }),
    exampleFilterId: integer("example_filter_id").references(() => filters.id, {
      onDelete: "set null",
    }),
    occurrenceCount: integer("occurrence_count").notNull().default(1),
    status: tagProposalStatusEnum("status").notNull().default("pending"),
    mergedIntoTagId: integer("merged_into_tag_id").references(
      () => filterTags.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at"),
  },
  (t) => [
    index("filter_tag_proposal_slug_idx").on(t.slug),
    index("filter_tag_proposal_status_idx").on(t.status),
  ],
);

export type FilterTagProposal = typeof filterTagProposals.$inferSelect;
export type NewFilterTagProposal = typeof filterTagProposals.$inferInsert;

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  username: text("username").unique(),
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  steamId: text("steam_id").unique(),
  isSubscriber: boolean("is_subscriber").notNull().default(false),
  isDonator: boolean("is_donator").notNull().default(false),
  isLegacyDonator: boolean("is_legacy_donator").notNull().default(false),
  isServerBooster: boolean("is_server_booster").notNull().default(false),
  isAdFree: boolean("is_ad_free").notNull().default(false),
  verifiedType: text("verified_type"),
  seenTours: text("seen_tours").array().notNull().default([]),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    /** The account's name on its own service, such as the Discord display name. */
    name: text("name"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("account_user_id_idx").on(t.userId),
    uniqueIndex("account_provider_account_idx").on(t.providerId, t.accountId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const adminAudit = pgTable(
  "admin_audit",
  {
    id: serial("id").primaryKey(),
    adminUserId: text("admin_user_id").notNull(),
    action: text("action").notNull(),
    targetUserId: text("target_user_id").notNull(),
    before: jsonb("before").$type<Record<string, unknown>>().notNull(),
    after: jsonb("after").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("admin_audit_target_idx").on(t.targetUserId, t.createdAt)],
);

export type AdminAuditRow = typeof adminAudit.$inferSelect;
