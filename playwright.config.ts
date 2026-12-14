import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
// PW_BASE_URL=http://localhost:3000 runs against an already-running server (e.g. `next dev`)
// and skips the build + production webServer below.
const EXTERNAL_URL = process.env.PW_BASE_URL;
const BASE_URL = EXTERNAL_URL ?? `http://127.0.0.1:${PORT}`;

/**
 * Headless Chromium has no GPU here, so WebGL runs on SwiftShader (software).
 * These flags make sure a WebGL context is actually created instead of the
 * scene falling back to the "can't show the 3D scene" message.
 */
const webglArgs = [
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
  "--enable-webgl",
];

const chromium = { browserName: "chromium" as const, launchOptions: { args: webglArgs } };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.results",
  // Software WebGL is CPU heavy; too many parallel pages starve the frame loop.
  workers: process.env.CI ? 1 : 3,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { outputFolder: "./e2e/.report", open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop-chrome",
      use: { ...devices["Desktop Chrome"], ...chromium },
    },
    {
      name: "pixel-7",
      use: { ...devices["Pixel 7"], ...chromium },
    },
    {
      // iPhone 13/14-sized viewport, but rendered by Chromium (no WebKit here).
      name: "iphone-chromium",
      use: {
        ...chromium,
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        userAgent: devices["iPhone 14"].userAgent,
      },
    },
    {
      name: "phone-landscape",
      use: {
        ...chromium,
        viewport: { width: 844, height: 390 },
        screen: { width: 844, height: 390 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        userAgent: devices["iPhone 14 landscape"].userAgent,
      },
    },
  ],
  webServer: EXTERNAL_URL
    ? undefined
    : {
      command: `npm run build && npm start -- -p ${PORT} -H 127.0.0.1`,
    url: BASE_URL,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    stdout: "ignore",
    stderr: "pipe",
  },
});
