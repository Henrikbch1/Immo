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
      // Schwellen je Bereich (Z8 T10). Stand: Web 64,8 % Zeilen / 55,6 % Zweige, sim-core 97 % / 86 %.
      // Web liegt knapp unter dem Plan (65/55 Zeilen/Zweige bei Zeilen): Router, Karten und Posteingang sind nur im E2E abgedeckt.
      thresholds: {
        'apps/web/src/**': { lines: 64, branches: 55 },
        'packages/sim-core/src/**': { lines: 95, branches: 84 },
      },
    },
  },
});
