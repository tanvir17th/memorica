import { defineConfig } from "@playwright/test";

/**
 * Parity suite: the legacy static site (port 4401) and the Next.js production
 * build (port 4402) are loaded side by side and compared.
 * The Next.js side is a production build from a freshly seeded local test
 * database (tests/e2e/next-server.ts); only production omits the
 * framework runtime (unstable_runtimeJS: false).
 */
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"]],
  use: { browserName: "chromium", trace: "retain-on-failure" },
  webServer: [
    { command: "npx tsx tests/e2e/legacy-server.ts", url: "http://127.0.0.1:4401/", reuseExistingServer: !process.env.CI },
    { command: "npx tsx tests/e2e/next-server.ts", url: "http://127.0.0.1:4402/", timeout: 300_000, reuseExistingServer: !process.env.CI },
  ],
});
