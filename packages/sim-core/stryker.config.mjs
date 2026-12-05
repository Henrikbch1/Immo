/**
 * Mutationstest für den Rechenkern (12 §2, Sprint Z8 T10). Läuft nur von Hand: `pnpm mutation` (nicht in `verify`, nicht in CI).
 * Ziel-Ordner sind die fachlich heiklen: Bank, Akquise, Vermietung, Kalkulation, Buchhaltung. Ein Einzelordner lässt sich
 * mit `pnpm mutation -- --mutate "src/buch/**/*.ts"` laufen lassen. Bericht: `.logs/mutation/index.html`.
 * @type {import('@stryker-mutator/api/core').PartialStrykerOptions}
 */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest.config.ts' },
  mutate: [
    'src/bank/**/*.ts',
    'src/akquise/**/*.ts',
    'src/vermietung/**/*.ts',
    'src/kalkulation/**/*.ts',
    'src/buch/**/*.ts',
    '!src/**/*.test.ts',
    '!src/**/testhelfer/**',
  ],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: '../../.logs/mutation/index.html' },
  thresholds: { high: 80, low: 60, break: null },
  tempDirName: '../../.logs/stryker-tmp',
  cleanTempDir: true,
  timeoutMS: 30000,
};
