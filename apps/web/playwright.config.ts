import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/** Lokal darf ein vorinstallierter Chromium genutzt werden; in CI installiert der Job den Browser. */
const LOKALER_CHROMIUM = '/opt/pw-browsers/chromium';
const executablePath = !process.env.CI && existsSync(LOKALER_CHROMIUM) ? LOKALER_CHROMIUM : undefined;
const launchOptions = executablePath ? { executablePath } : {};

/** Eigener Port je Arbeitskopie (`E2E_PORT=4175 pnpm e2e`), damit parallele Läufe nicht denselben Server teilen. */
const PORT = Number(process.env.E2E_PORT ?? 4174);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/Immo/`,
    trace: 'off',
    locale: 'de-DE',
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions },
    },
    {
      name: 'handy',
      use: {
        ...devices['Pixel 7'],
        launchOptions,
      },
    },
  ],
  // Port 4174, nicht 4173: sonst übernimmt `reuseExistingServer` ein laufendes `vite preview` ohne Test-Hook.
  // Eigener Build im Modus `e2e` (Test-Hook für den Seed, siehe `src/spiel/app.ts`); der Prod-Build in `dist` hat ihn nicht.
  webServer: {
    command: `pnpm exec vite build --mode e2e --outDir dist-e2e --emptyOutDir && pnpm exec vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/Immo/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
