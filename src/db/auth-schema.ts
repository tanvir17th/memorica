/**
 * Admin auth tables (first generated in Sprint 1 with the Better Auth CLI; since
 * Sprint 5 the admin's own code in src/server/auth uses them, see
 * docs/DECISIONS.md). Secrets at rest:
 * - admin_accounts.password: argon2id PHC string;
 * - admin_sessions.token: SHA-256 of the cookie value, never the value itself;
 * - admin_two_factors.secret: AES-256-GCM encrypted TOTP secret;
 *   backup_codes: JSON list of SHA-256 hashes of the unused codes;
 * - admin_verifications.identifier: "<purpose>:" + SHA-256 of the token.
 */
import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  bigint,
  timestamp,
  boolean,
  integer,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const admin_users = pgTable("admin_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  role: text("role").default("editor").notNull(),
  /** invited: has an open invitation and no password yet. */
  status: text("status").default("active").notNull(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
}, (table) => [
  check("admin_users_role_check", sql`${table.role} in ('owner', 'editor')`),
  check("admin_users_status_check", sql`${table.status} in ('active', 'disabled', 'invited')`),
]);

export const admin_sessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => admin_users.id, { onDelete: "cascade" }),
  },
  (table) => [index("admin_sessions_userId_idx").on(table.userId)],
);

export const admin_accounts = pgTable(
  "admin_accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => admin_users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("admin_accounts_userId_idx").on(table.userId)],
);

export const admin_verifications = pgTable(
  "admin_verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("admin_verifications_identifier_idx").on(table.identifier)],
);

export const admin_two_factors = pgTable(
  "admin_two_factors",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => admin_users.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until"),
    /** Last accepted TOTP time step: a code is never accepted twice (replay). */
    lastUsedStep: bigint("last_used_step", { mode: "number" }),
  },
  (table) => [
    index("admin_two_factors_secret_idx").on(table.secret),
    index("admin_two_factors_userId_idx").on(table.userId),
  ],
);

export const admin_rate_limits = pgTable("admin_rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const admin_usersRelations = relations(admin_users, ({ many }) => ({
  admin_sessionss: many(admin_sessions),
  admin_accountss: many(admin_accounts),
  admin_two_factorss: many(admin_two_factors),
}));

export const admin_sessionsRelations = relations(admin_sessions, ({ one }) => ({
  admin_users: one(admin_users, {
    fields: [admin_sessions.userId],
    references: [admin_users.id],
  }),
}));

export const admin_accountsRelations = relations(admin_accounts, ({ one }) => ({
  admin_users: one(admin_users, {
    fields: [admin_accounts.userId],
    references: [admin_users.id],
  }),
}));

export const admin_two_factorsRelations = relations(
  admin_two_factors,
  ({ one }) => ({
    admin_users: one(admin_users, {
      fields: [admin_two_factors.userId],
      references: [admin_users.id],
    }),
  }),
);
