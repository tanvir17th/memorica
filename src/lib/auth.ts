/**
 * Better Auth configuration (admin only — there is no public sign-up).
 * Sprint 1 defines only what shapes the database schema; Sprint 5 adds
 * argon2id hashing, session lifetimes, rate limits and audit hooks.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins";
import { db } from "@/db/client";

export const auth = betterAuth({
  appName: "Memorica Studio",
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
  user: {
    modelName: "admin_users",
    additionalFields: {
      role: { type: "string", required: true, defaultValue: "editor", input: false },
      status: { type: "string", required: true, defaultValue: "active", input: false },
    },
  },
  session: { modelName: "admin_sessions" },
  account: { modelName: "admin_accounts" },
  verification: { modelName: "admin_verifications" },
  rateLimit: { storage: "database", modelName: "admin_rate_limits" },
  plugins: [twoFactor({ schema: { twoFactor: { modelName: "admin_two_factors" } } })],
});
