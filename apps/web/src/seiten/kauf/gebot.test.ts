import type { AngebotsWissen, Spielstand } from '@immo/sim-core';
import { anwenden, befehl, cents } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { bestaetigungKurz, bestaetigungSatz } from '../bank/pruefer.ts';
import { mitAntworten, WELT } from '../finanzierung/testHilfe.ts';
import { gebotAnsicht } from './gebot.ts';

const t = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

function mitWissen(aendere: (w: AngebotsWissen) => AngebotsWissen): Spielstand {
  const s = mitAntworten();
  const id = s.deals.D1?.angebotId as string;
  const w = s.wissen[id] as AngebotsWissen;
  return { ...s, wissen: { ...s.wissen, [id]: aendere(w) } };
}

describe('gebotAnsicht: belegte Mängel (ZF)', () => {
  it('ohne Beleg kein Abzug und kein Satz über Mängel', () => {
    const a = gebotAnsicht(
      mitWissen((w) => ({ ...w, befunde: {} })),
      'D1',
      WELT,
    );
    expect(a?.maengelCent).toBe(0);
    expect(a?.hebel.join(' ')).not.toContain('belegt');
  });

  it('belegte Mängel: Summe steht als Argument da, ohne den Anteil des Verkäufers zu verraten', () => {
    const a = gebotAnsicht(
      mitWissen((w) => ({ ...w, befunde: { GEWERK: cents(900_000), FEUCHTE: cents(300_000) } })),
      'D1',
      WELT,
    );
    expect(a?.maengelCent).toBe(1_200_000);
    expect(t(a?.hebel[0] ?? '')).toContain('12.000 €');
    expect(a?.hebel.join(' ')).not.toMatch(/80|%/);
  });

  it('ein Verdacht auf Feuchte ist kein Argument', () => {
    const a = gebotAnsicht(
      mitWissen((w) => ({
        ...w,
        befunde: {},
        merkmale: {
          ...w.merkmale,
          FEUCHTE: { stufe: 'SCHAETZUNG', spanne: [200_000, 900_000], basis: 'BESICHTIGUNG' },
        },
      })),
      'D1',
      WELT,
    );
    expect(a?.hebel.join(' ')).toContain('zählt nicht als Argument');
  });
});

describe('gebotAnsicht: Finanzierungsbestätigung (Z24)', () => {
  const ohneAntraege = () => {
    const s = mitAntworten();
    const deal = s.deals.D1 as NonNullable<typeof s.deals.D1>;
    return { ...s, bank: { ...s.bank, antraege: {} }, deals: { ...s.deals, D1: { ...deal, antragIds: [] } } };
  };

  it('ohne Bestätigung: kein Abstand, die Warnung nennt das Risiko', () => {
    const a = gebotAnsicht(ohneAntraege(), 'D1', WELT);
    expect(a?.bestaetigung).toBeNull();
    expect(a?.warnung).toBeTruthy();
  });

  it('mit Bestätigung: Abstand je Preis, darüber wird gewarnt, aber der Betrag bleibt wählbar', () => {
    const s = ohneAntraege();
    const daten = { typ: 'bestaetigungAnfragen', bankId: 'B1', ekEinsatzCent: s.konten.giroCent } as const;
    const mit = anwenden(s, befehl(s, daten), WELT);
    const e = mit.bank.bestaetigungen?.B1?.ergebnis;
    if (e?.typ !== 'BESTAETIGT') throw new Error('nicht bestätigt');
    const a = gebotAnsicht(mit, 'D1', WELT);
    const darunter = a?.bestaetigung?.(e.kaufpreisBisCent / 2);
    const darueber = a?.bestaetigung?.(e.kaufpreisBisCent * 2);
    expect(darunter?.passt).toBe(true);
    expect(darueber?.passt).toBe(false);
    if (!darunter || !darueber) throw new Error('kein Abstand');
    expect(bestaetigungKurz(darunter)).toMatch(/^Passt zu deiner Finanzierungsbestätigung/);
    expect(t(bestaetigungKurz(darueber))).toMatch(
      /^Liegt über .* fehlen [\d.]+ €\. Bieten kannst du trotzdem/,
    );
    expect(t(bestaetigungSatz('Der Angebotspreis', darueber))).toMatch(
      /Mit den Kaufnebenkosten fehlen [\d.]+ €/,
    );
    expect(a?.warnung).toContain('keine Zusage');
  });
});
