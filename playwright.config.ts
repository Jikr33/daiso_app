import { defineConfig } from '@playwright/test';

// Category pages proof runs against the real Expo dev server (live Supabase data).
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180_000,
  expect: { timeout: 90_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:8093',
    viewport: { width: 420, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npx expo start --port 8093',
    url: 'http://localhost:8093/status',
    timeout: 240_000,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
  },
  // Minimal mobile device-emulation project (uncommitted, DAISO-REWRITE-01).
  // Runs the same spec set with mobile viewport + touch emulation.
  // Shares the same Expo dev server and test spec; only the "use" profile differs.
  projects: [
    {
      name: 'mobile',
      use: {
        // Approximate Nexus 5 profile (width ~360px, height ~640px).
        viewport: { width: 360, height: 640 },
        deviceScaleFactor: 2.0,
        isMobile: true,
        hasTouch: true,
        // NOTE: full Android emulator requires Playwright Android build +
        // expo-go on the emulator; this config is a best-effort mobile profile.
      },
    },
  ],
});
