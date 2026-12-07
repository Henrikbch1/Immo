import { expect, test } from '@playwright/test';
import { standMitMieter } from './bestandStand.ts';
import { legeStandAb } from './hilfen.ts';

/**
 * Messung „Weiter“ im Browser (Z11 T9, ADR 0013): Zeit vom Klick bis zum Ende des Monatsabschlusses, im Seitenkontext mit
 * `performance.now()`. Ein Bestandsspiel mit Ereigniskatalog, zwölf Monate. Das Ergebnis steht im Testprotokoll und im
 * Sprintbericht; geprüft wird nur eine grobe Obergrenze (Mittelklasse-Handy-Budget aus 04 §8 hat Reserve für CI-Läufer).
 */
test('Weiter: zwölf Monate im Browser messen', async ({ page }, info) => {
  test.setTimeout(120_000);
  await legeStandAb(page, standMitMieter().envelope);
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  const dauern: number[] = [];
  for (let i = 0; i < 12; i++) {
    if (!(await weiter.isEnabled())) break;
    const ms = await weiter.evaluate(async (el) => {
      const t0 = performance.now();
      (el as HTMLButtonElement).click();
      await new Promise<void>((fertig) => {
        const pruefe = () =>
          el.getAttribute('aria-busy') === 'true' ? requestAnimationFrame(pruefe) : fertig();
        requestAnimationFrame(pruefe);
      });
      return performance.now() - t0;
    });
    dauern.push(ms);
    // Offene Entscheidungen halten „Weiter“ an; die Messung braucht den Rechenschritt, nicht die Antwort.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  }
  expect(dauern.length).toBeGreaterThan(0);
  const summe = dauern.reduce((a, b) => a + b, 0);
  const sortiert = [...dauern].sort((a, b) => a - b);
  const median = sortiert[Math.floor(sortiert.length / 2)] as number;
  console.log(
    `MESSUNG Weiter (${info.project.name}): ${dauern.length} Monate, Summe ${summe.toFixed(0)} ms, Median je Monat ${median.toFixed(1)} ms, größter ${sortiert.at(-1)?.toFixed(1)} ms`,
  );
  expect(summe).toBeLessThan(2_000);
});
