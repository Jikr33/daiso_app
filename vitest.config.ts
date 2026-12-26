import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Mirrors the app's tsconfig paths ("@/*": ["./*"]) so tests import exactly
// like production code.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    include: ['lib/**/*.test.ts'],
    environment: 'node',
  },
});
