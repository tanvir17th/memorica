import { defineConfig } from "@playwright/test";
import { ORIGIN } from "./tests/e2e-admin/fixtures";

/**
 * Admin end-to-end suite (Sprint 5): a production build on port 4403 from a
 * fresh local test database with test-only settings (tests/e2e-admin/server.ts).
 * The tests run in order in one browser, as one admin's working session.
 * Run it on its own, not together with the parity suite (both build into .next).
 */
export default defineConfig({
  testDir: "tests/e2e-admin",
  outputDir: "test-results/admin",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { browserName: "chromium", baseURL: ORIGIN, trace: "retain-on-failure" },
  webServer: { command: "npx tsx tests/e2e-admin/server.ts", url: `${ORIGIN}/`, timeout: 300_000, reuseExistingServer: false },
});
