import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    coverage: {
      provider: 'v8',
      include: ['apps/web/src/**/*.{ts,tsx}', 'packages/*/src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/testhelfer/**', '**/testHilfe.ts', '**/*.d.ts', '**/main.tsx'],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: '.logs/coverage',
    },
  },
});
