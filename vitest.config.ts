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
      // Z13 (M-C): Web 72,0 % / 61,2 %, sim-core 96,6 % / 85,3 %; Schwellen um etwa 5 Punkte (Web) angehoben.
      // Web lag bei M-B knapp unter dem Plan (65/55 Zeilen/Zweige bei Zeilen): Router, Karten und Posteingang sind nur im E2E abgedeckt.
      // Z17 (M-D): Web 73,0 % / 61,8 %, sim-core 96,7 % / 85,6 %; Schwellen nachgezogen (das Ziel +5 Punkte gegenüber M-C ist nicht erreicht).
      // Z21 (M-E): Web 73,5 % / 61,5 %, sim-core 97,1 % / 86,2 %; Schwellen bleiben (Obergrenze Web 75 %, T0 Z21).
      thresholds: {
        'apps/web/src/**': { lines: 72, branches: 61 },
        'packages/sim-core/src/**': { lines: 96, branches: 85 },
      },
    },
  },
});
