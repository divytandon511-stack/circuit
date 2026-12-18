import { defineConfig } from "@playwright/test";
const local = "http://127.0.0.1:5191";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  timeout: 40000,
  expect: {timeout: 12000},
  workers: 2,
  use: { baseURL: process.env.CIRCUIT_URL || local },
  projects: [
    {
      name: "Chrome",
      use: {
        browserName: "chromium",
        channel: process.env.CI ? undefined : "chrome",
      },
    },
    {
      name: "Firefox",
      use: {
        browserName: "firefox",
        launchOptions: { executablePath: process.env.FF_BIN },
      },
    },
    {
      name: "WebKit",
      use: {
        browserName: "webkit",
        launchOptions: { executablePath: process.env.WK_BIN },
      },
    },
  ],
  webServer: process.env.CIRCUIT_URL
    ? undefined
    : {
        command: "npm run dev -- --port 5191 --host 127.0.0.1 --strictPort",
        url: local,
        reuseExistingServer: true,
      },
});
