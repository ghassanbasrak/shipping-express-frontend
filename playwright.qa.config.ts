import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.QA_PORT || 4179);
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./qa",
  workers: 1,
  expect: { timeout: 12000 },
  timeout: 45000,
  reporter: process.argv.includes("--list")
    ? "list"
    : [
        ["list"],
        ["html", { open: "never", outputFolder: "playwright-report/qa" }],
      ],
  outputDir: "test-results/qa",
  webServer: {
    command:
      "node_modules/.bin/vite preview --outDir node_modules/.cache/qa-demo --host 127.0.0.1 --port " +
      port +
      " --strictPort",
    url: baseURL,
    timeout: 120000,
  },
  use: { baseURL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: ["ar", "en"].flatMap((language) => [
    {
      name: "desktop-" + language,
      use: {
        channel: "chrome",
        viewport: { width: 1440, height: 900 },
        locale: language,
      },
    },
    {
      name: "android-" + language,
      use: {
        ...devices["Pixel 5"],
        channel: "chrome",
        viewport: { width: 360, height: 800 },
        locale: language,
      },
    },
    {
      name: "iphone-" + language,
      use: { ...devices["iPhone 13"], locale: language },
    },
  ]),
});
