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
});
