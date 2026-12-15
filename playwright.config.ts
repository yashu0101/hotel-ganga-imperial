import { defineConfig, devices } from "@playwright/test";
import { E2E_ADMIN, E2E_JWT_SECRET } from "./e2e/env";
import { e2eRun } from "./e2e/run";

// End-to-end tests run against their own `next dev`, so they can run beside `npm run dev` and beside each other.
// Each run takes the first free port from 3100 (e2e/run.ts) and keeps everything apart by that port:
// - NEXT_DIST_DIR puts its build output in .next-e2e/<port> (Next.js locks a dev server's build folder).
// - NEXT_TSCONFIG_PATH points it at tsconfig.e2e.json, which Next.js never edits, so its build folder isn't added
//   to tsconfig.json.
// - HOTEL_DB_FILE points the JSON store at a throwaway copy (made by e2e/global-setup.ts), so requests
//   sent by the tests never reach the committed data/db.json.
// - DATABASE_URL="" forces the JSON store; empty webhook and cron settings keep notifications queued.
const run = e2eRun();

export default defineConfig({
  testDir: "e2e",
  outputDir: run.outputDir,
  globalSetup: "./e2e/global-setup.ts",
  // One worker: the tests share one dev server and its per-process rate limits.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The first visit to each page compiles it in the dev server.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${run.port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next dev --port ${run.port}`,
    url: `http://localhost:${run.port}/privacy`,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      NEXT_DIST_DIR: run.distDir,
      NEXT_TSCONFIG_PATH: "tsconfig.e2e.json",
      HOTEL_DB_FILE: run.dbFile,
      DATABASE_URL: "",
      ADMIN_EMAIL: E2E_ADMIN.email,
      ADMIN_PASSWORD: E2E_ADMIN.password,
      JWT_SECRET: E2E_JWT_SECRET,
      NOTIFICATION_WEBHOOK_URL: "",
      CRON_SECRET: "",
    },
  },
});
