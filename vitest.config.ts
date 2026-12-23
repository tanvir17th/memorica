import { config } from "dotenv";
import path from "node:path";
import { defineConfig } from "vitest/config";

config({ path: ".env.local", quiet: true });
// Tests use local databases only (TEST_DATABASE_URL, see tests/db/helpers.ts) and never send email:
// the real database address and the email settings in .env.local are not passed on to them.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
delete process.env.DATABASE_URL_UNPOOLED;
for (const k of ["RESEND_API_KEY", "RESEND_API_URL", "EMAIL_FROM", "CONTACT_TO_EMAIL"]) delete process.env[k];
// The canonical address the pages are built for (Sprint 7); the admin tests set their own (tests/admin/harness.ts).
process.env.SITE_URL = "https://www.memorica.events";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
