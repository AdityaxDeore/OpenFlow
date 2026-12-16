import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:3200";

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  use: {
    baseURL: url,
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      args: ["--no-zygote", "--no-proxy-server"],
    } : undefined,
  },
  webServer: {
    reuseExistingServer: !process.env.CI,
    command: process.env.CI ? "npm run start -- --hostname 127.0.0.1 --port 3200" : "npm run dev -- --hostname 127.0.0.1 --port 3200",
    url,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    },
  },
});
