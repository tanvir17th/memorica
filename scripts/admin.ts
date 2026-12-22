/**
 * Admin accounts from the command line, for the person who runs the site:
 *
 *   npm run admin:create-owner   the first Owner (refused once an Owner exists;
 *                                everyone else is invited from the admin)
 *   npm run admin:recover        an admin who lost their authenticator and
 *                                backup codes: resets the authenticator, ends
 *                                their sessions and optionally sets a new password
 *
 * Uses DATABASE_URL (from .env.local unless set in the environment) and shows
 * which database it is about to change. A database that isn't on this
 * computer needs its host name typed as confirmation. Passwords are typed
 * hidden and never printed or logged.
 */
import { config } from "dotenv";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

config({ path: ".env.local", quiet: true });

function hiddenOutput(): Writable & { muted: boolean } {
  const out = new Writable({
    write(chunk, _enc, done) {
      if (!out.muted) process.stdout.write(chunk);
      done();
    },
  }) as Writable & { muted: boolean };
  out.muted = false;
  return out;
}

async function ask(question: string, hidden = false): Promise<string> {
  const output = hiddenOutput();
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY ?? false });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
    output.muted = hidden;
  });
}

function target(): { url: string; label: string; local: boolean } {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example).");
  const u = new URL(url);
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname);
  return { url, label: `${u.hostname}${u.port ? `:${u.port}` : ""}${u.pathname}`, local };
}

async function confirmTarget(): Promise<void> {
  const t = target();
  console.log(`Database: ${t.label}${t.local ? " (on this computer)" : ""}`);
  if (!t.local) {
    const host = new URL(t.url).hostname;
    const typed = await ask(`This is NOT a local database. Type its host name to continue: `);
    if (typed.trim() !== host) throw new Error("Not confirmed; nothing was changed.");
  }
}

async function newPassword(email: string, name: string): Promise<string> {
  const { passwordProblems } = await import("../src/server/auth/password");
  for (;;) {
    const a = await ask("Password (at least 12 characters, typed hidden): ", true);
    const problems = passwordProblems(a, { email, name });
    if (problems.length) {
      console.log(`  ${problems.join(" ")}`);
      continue;
    }
    const b = await ask("Same password again: ", true);
    if (a === b) return a;
    console.log("  The two didn't match; try again.");
  }
}

async function createOwner() {
  await confirmTarget();
  const name = (await ask("Your name: ")).trim();
  const email = (await ask("Your email (used to sign in): ")).trim();
  const password = await newPassword(email, name);
  const { db } = await import("../src/db/client");
  const { createFirstOwner } = await import("../src/server/auth/users");
  const r = await createFirstOwner(db, { name, email, password });
  console.log(`Owner created for ${r.email}. Sign in at /<ADMIN_PATH>/login (ADMIN_PATH is in .env.local) and set up your authenticator app.`);
}

async function recover() {
  await confirmTarget();
  const email = (await ask("Email of the admin to recover: ")).trim().toLowerCase();
  const { db } = await import("../src/db/client");
  const s = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const [user] = await db.select().from(s.admin_users).where(eq(s.admin_users.email, email));
  if (!user) throw new Error("No admin with this email.");
  const setPw = (await ask("Also set a new password? (y/N): ")).trim().toLowerCase() === "y";
  const password = setPw ? await newPassword(user.email, user.name) : null;
  const { setPassword } = await import("../src/server/auth/flow");
  const { revokeUserSessions } = await import("../src/server/auth/session");
  const { audit } = await import("../src/server/audit");
  const { alertOwners } = await import("../src/server/outbox");
  await db.transaction(async (tx) => {
    await tx.delete(s.admin_two_factors).where(eq(s.admin_two_factors.userId, user.id));
    await tx.update(s.admin_users).set({ twoFactorEnabled: false, updatedAt: new Date() }).where(eq(s.admin_users.id, user.id));
    if (password) await setPassword(tx, user.id, password);
    const ended = await revokeUserSessions(tx, user.id);
    await audit(tx, { actor: null, req: { ip: "cli", userAgent: "npm run admin:recover" }, action: "user.recover_cli", targetType: "admin_user", targetId: user.id, details: { email: user.email, passwordSet: !!password, sessionsEnded: ended } });
    await alertOwners(tx, "Memorica admin: account recovered from the command line", `The authenticator of ${user.email} was reset${password ? " and a new password set" : ""} with npm run admin:recover.`);
  });
  console.log(`Done. ${user.email} sets up a new authenticator at their next sign-in.`);
}

const command = process.argv[2];
(command === "create-owner" ? createOwner() : command === "recover" ? recover() : Promise.reject(new Error("Usage: admin.ts create-owner | recover")))
  .then(() => process.exit(0))
  .catch((e) => {
    console.error((e as Error).message);
    process.exit(1);
  });
