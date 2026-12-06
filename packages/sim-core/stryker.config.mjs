/**
 * Mutationstest für den Rechenkern (12 §2, Sprint Z8 T10). Läuft nur von Hand: `pnpm mutation` (nicht in `verify`, nicht in CI).
 * Ziel-Ordner sind die fachlich heiklen: Bank, Akquise, Vermietung, Kalkulation, Buchhaltung. Ein Einzelordner lässt sich
 * mit `pnpm mutation -- --mutate "src/buch/*.ts"` laufen lassen. Bericht: `.logs/mutation/index.html`.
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
  // Stryker 10 kann die tsconfig unter TypeScript 7 nicht umschreiben (`parseConfigFileTextToJson` fehlt): direkt im Arbeitsverzeichnis mutieren,
  // Stryker stellt die Dateien danach wieder her. Nur mit sauberem Arbeitsstand starten.
  inPlace: true,
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: '../../.logs/mutation/index.html' },
  thresholds: { high: 80, low: 60, break: null },
  tempDirName: '../../.logs/stryker-tmp',
  cleanTempDir: true,
  timeoutMS: 30000,
};
