import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  timeout: 16000,
  use: { baseURL: "http://127.0.0.1:5191", channel: "chrome" },
  webServer: {
    command: "npm run dev -- --port 5191 --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:5191",
    reuseExistingServer: true,
  },
});
