/**
 * Creates the single owner account from OWNER_EMAIL / OWNER_NAME / OWNER_PASSWORD.
 *
 *   npm run admin:create-owner             create (fails if the email exists)
 *   npm run admin:create-owner -- --reset  replace that account's password and sign out its sessions
 *
 * Remove OWNER_PASSWORD from the environment afterwards.
 */
import { eq, sql } from "drizzle-orm";
import { adminSessions, admins } from "@/db/schema";
import { ownerEnv } from "@/lib/env";
import { hashPassword } from "@/lib/password";
import { connect, run } from "./lib/db";

run(async () => {
  const env = ownerEnv();
  const email = env.OWNER_EMAIL.trim().toLowerCase();
  const reset = process.argv.includes("--reset");
  const passwordHash = await hashPassword(env.OWNER_PASSWORD);

  const { db, close } = connect();
  try {
    const [existing] = await db
      .select({ id: admins.id })
      .from(admins)
      .where(eq(sql`lower(${admins.email})`, email));

    if (existing && !reset) {
      throw new Error(`An admin with ${email} already exists. Re-run with --reset to change its password.`);
    }

    if (existing) {
      await db.transaction(async (tx) => {
        await tx.update(admins).set({ passwordHash, name: env.OWNER_NAME, role: "owner" }).where(eq(admins.id, existing.id));
        await tx.delete(adminSessions).where(eq(adminSessions.adminId, existing.id));
      });
      console.log(`✔ password reset for ${email}; existing sessions revoked`);
    } else {
      await db.insert(admins).values({ email, name: env.OWNER_NAME, passwordHash, role: "owner" });
      console.log(`✔ owner account created for ${email}`);
    }
    console.log("  Now remove OWNER_PASSWORD from your environment.");
  } finally {
    await close();
  }
});
