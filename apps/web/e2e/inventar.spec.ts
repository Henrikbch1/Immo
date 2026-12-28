/**
 * Design-Inventar für den Design-Durchgang ZD (Z21 T9): Screenshots aller Routen hell und dunkel nach `.logs/inventar/<desktop|handy>/`.
 * Läuft nur auf Wunsch: `INVENTAR=1 pnpm --filter @immo/web exec playwright test e2e/inventar.spec.ts --project desktop`.
 */
import { expect, test } from '@playwright/test';
import { standVorJahreswechsel } from './bestandStand.ts';
import { legeStandAb, naechsterMonat, setzeThema } from './hilfen.ts';
import { challengeFertig } from './lernpfadStand.ts';

test.skip(!process.env.INVENTAR, 'nur mit INVENTAR=1');

const OHNE_SPIEL = [
  '#/',
  '#/neu',
  '#/einstellungen',
  '#/quellen',
  '#/daten',
  '#/regionen',
  '#/rechner/darlehen',
  '#/rechner/rechtsform',
  '#/rechner/neubau-afa',
  '#/rechner/kalkulator',
  '#/spielstaende',
  '#/lernpfad',
  '#/lernpfad/K1',
  '#/lernpfad/K2/loesung',
  '#/szenarien',
  '#/szenarien/h4-zinswende',
  '#/challenges',
  '#/challenges/C2',
  '#/akademie',
  '#/glossar',
  '#/glossar/cashflow',
  '#/lektion/l01',
  '#/lektion/l24',
  '#/uebung/schnitt',
  '#/uebung/energieausweis',
  '#/uebung/nebenkosten',
  '#/rechner/nebenkosten',
  '#/uebung/angebote',
  '#/uebung/mieterhoehung',
];
const MIT_SPIEL = [
  'cockpit',
  'post',
  'markt',
  'markt/merkliste',
  'markt/analyse',
  'markt/suchauftraege',
  'markt/vergleich',
  'markt/kaeufe',
  'finanzen',
  'finanzen?reiter=kredite',
  'finanzen/anfrage',
  'bank',
  'bestand',
  'bestand/einheiten',
  'portfolio',
  'kalender',
  'chronik',
  'jahresabschluss',
  'steuern',
  'jahresbericht',
  'debrief',
  'debrief/archiv',
  'ziele',
  'kontakte',
  'krise',
  'labor',
  'bericht',
];

function datei(geraet: string, thema: string, route: string): string {
  const name =
    route
      .replace(/^#\//, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '') || 'start';
  return `../../.logs/inventar/${geraet}/${thema}/${name}.png`;
}

for (const thema of ['hell', 'dunkel'] as const) {
  test(`Inventar ${thema}`, async ({ page }, info) => {
    test.setTimeout(600_000);
    const geraet = info.project.name;
    await setzeThema(page, thema);
    for (const route of OHNE_SPIEL) {
      await page.goto(`./${route}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.screenshot({ path: datei(geraet, thema, route), fullPage: true });
    }
    await legeStandAb(page, challengeFertig('C1'));
    await page.goto('./#/challenges/C1/ergebnis');
    await expect(page.getByRole('table').first()).toBeVisible();
    await page.screenshot({ path: datei(geraet, thema, 'challenges/C1/ergebnis'), fullPage: true });
    const { envelope } = standVorJahreswechsel();
    await legeStandAb(page, envelope);
    await naechsterMonat(page);
    for (const r of MIT_SPIEL) {
      await page.goto(`./#/spiel/aktuell/${r}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.screenshot({ path: datei(geraet, thema, `spiel/${r}`), fullPage: true });
    }
  });
}
