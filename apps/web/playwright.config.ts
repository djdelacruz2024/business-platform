import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests: the real frontend and backend against a fake Supabase (e2e/fake-supabase.mts).
 * No real database, emails, AI or keys. Ports differ from the dev servers', so both can run at once.
 */
const WEB_URL = "http://localhost:3100";
const API_URL = "http://127.0.0.1:8100";
const SUPABASE_URL = "http://127.0.0.1:9100";
const PUBLISHABLE_KEY = "sb_publishable_test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: WEB_URL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  // These values override any local .env files.
  webServer: [
    {
      command: "node e2e/fake-supabase.mts",
      url: `${SUPABASE_URL}/health`,
      env: { PORT: "9100", PUBLISHABLE_KEY },
    },
    {
      command: "uv run --locked uvicorn app.main:app --port 8100",
      cwd: "../api",
      url: `${API_URL}/health`,
      // The fake AI writer: fixed text, no API key, no cost.
      env: { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY, AI_PROVIDER: "fake" },
    },
    {
      // A production build, as deployed. NEXT_PUBLIC_ values are baked in when building.
      command: "pnpm build && pnpm start --port 3100",
      url: WEB_URL,
      timeout: 180_000,
      env: {
        API_URL,
        NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      },
    },
  ],
});
