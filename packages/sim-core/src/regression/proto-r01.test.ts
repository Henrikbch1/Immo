/**
 * R-01 (02 §3.1): „Gutachten-Bonus“. Im Prototyp brachte ein Fix and Flip (umfassende Renovierung plus Gutachten für 500 bis
 * 1.000 €) im Schnitt +45.800 € in 7,3 Monaten, weil das Gutachten den Zustand „aufwertete“. Hier: Kauf zum Marktpreis,
 * Modernisierung im Wert von 20 % des Kaufpreises, Gutachten, Verkauf nach 7 Monaten. Das Gutachten ändert die Wahrheit nicht
 * (INV-16), der Wertzuwachs bleibt unter den Kosten (INV-20), der Netto-Effekt ist negativ (INV-15). Die Monte-Carlo-Prüfung
 * über 1.000 Seeds mit der Strategie „Flip“ liegt in `tools/balance` (Z16 T7).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { gueltigesGutachten } from '../bewertung/gutachten.ts';
import { sichtWahr } from '../bewertung/sichten.ts';
import { wertzuwachsCent } from '../gebaeude/massnahmen.ts';
import type { Bauprojekt } from '../gebaeude/typen.ts';
import { cents } from '../kern/geld.ts';
import { monthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { erwartetesGebot } from '../verkauf/logik.ts';
import { erloesWasserfall } from '../verkauf/wasserfall.ts';
import { regionStatisch } from '../welt/typen.ts';

const welt = weltMit(MPB_GILT);
const statisch = regionStatisch(welt, 'R01');
let start: Spielstand;
beforeAll(() => {
  start = startMitObjekt(welt);
});

describe('R-01: kein Gutachten-Bonus beim Fix and Flip', () => {
  it('Gutachten und Renovierung bringen keinen Gewinn, die Wahrheit bleibt unberührt', () => {
    const o = start.objekte.O1;
    if (!o) throw new Error('Fixture');
    const wertVorher = sichtWahr(start, statisch, 'O1');
    const kosten = Math.round(o.kaufpreisCent * 0.2);
    const reno = {
      id: 'P1',
      objektId: 'O1',
      bauteil: 'BAD',
      umfang: 'MODERNISIERUNG',
      status: 'ABGENOMMEN',
      angebote: [],
      kostenCent: cents(kosten),
      mehrkostenCent: cents(0),
      foerderungCent: cents(0),
      dauerMonate: 3,
      bezahltCent: cents(kosten),
      erstelltMonat: monthIndex(2026, 1),
      erhaltungsanteilBp: 0,
      abnahmeMonat: monthIndex(2027, 1),
    } as Bauprojekt;
    const mitGutachten = tue(start, welt, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
    expect(gueltigesGutachten(mitGutachten, 'O1')).toBeDefined();
    expect(mitGutachten.angebote).toEqual(start.angebote);
    const s: Spielstand = { ...mitGutachten, projekte: { P1: reno } };

    const zuwachs = wertzuwachsCent(reno);
    expect(zuwachs).toBeLessThan(kosten);
    const wertNachher = sichtWahr(s, statisch, 'O1');
    expect(wertNachher - wertVorher).toBe(zuwachs);

    const bid = erwartetesGebot(wertNachher, cents(wertNachher));
    const w = erloesWasserfall(s, 'O1', bid, plusMonate(s.uhr.monat, 7), 'MAKLER');
    const effekt =
      (w?.wasserfall.nettoCent ?? 0) - o.kaufpreisCent - o.knkCent - kosten - pw('val.gutachter.honorar');
    expect(effekt).toBeLessThan(0);
  });
});
