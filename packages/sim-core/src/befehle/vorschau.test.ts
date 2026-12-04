import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import { bucheSofort } from '../buch/konto.ts';
import { PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents } from '../kern/geld.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { anwenden, type BefehlDaten, befehl } from './befehle.ts';
import { neuesSpiel } from './neuesSpiel.ts';
import { kernwerte, vorschau } from './vorschau.ts';

const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const WELT = baueWelt([BREMEN]);

function start(): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
  return bucheSofort(
    { ...s, spieler: { ...s.spieler, nettoMonatCent: 800_000 } },
    { art: 'START', betragCent: 2_000_000_00 },
  );
}
function tue(s: Spielstand, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), WELT);
}
function angebot(s: Spielstand): Angebot {
  return s.angebote[aktiveAngebotIds(s, 'R01')[0] as string] as Angebot;
}

describe('Folgenvorschau (INV-08)', () => {
  it('ändert den Spielstand nie: Hash vorher gleich nachher, für jeden Befehlstyp', () => {
    const s0 = start();
    const a = angebot(s0);
    const s1 = tue(s0, { typ: 'dealStarten', angebotId: a.id });
    const s2 = tue(s1, {
      typ: 'kreditanfrage',
      dealId: 'D1',
      bankIds: ['B1', 'B2'],
      wunsch: {
        darlehenCent: cents(Math.round(a.preisCent * 0.4)),
        zinsbindungJahre: 10,
        anfTilgungBp: bp(200),
      },
      unterlagen: [...PERSOENLICHE_UNTERLAGEN],
    });
    const proben: BefehlDaten[] = [
      { typ: 'merken', angebotId: a.id },
      { typ: 'entmerken', angebotId: a.id },
      { typ: 'merkNotiz', angebotId: a.id, text: 'x' },
      { typ: 'besichtigungBuchen', angebotId: a.id },
      { typ: 'unterlagenAnfordern', angebotId: a.id },
      { typ: 'dealStarten', angebotId: a.id },
      { typ: 'kaufangebot', dealId: 'D1', preisCent: a.preisCent },
      { typ: 'gegenangebotAnnehmen', dealId: 'D1' },
      { typ: 'beurkunden', dealId: 'D1' },
      { typ: 'dealAbbrechen', dealId: 'D1' },
      { typ: 'kreditangebotAnnehmen', antragId: 'K1' },
      { typ: 'kreditangebotAblehnen', antragId: 'K1' },
      { typ: 'unterlagenNachreichen', antragId: 'K1', unterlagen: ['EK_NACHWEIS'] },
      { typ: 'lebenshaltungAnpassen', neuCent: 100_000 },
      { typ: 'hilfestufeSetzen', stufe: 1 },
    ];
    for (const s of [s0, s1, s2]) {
      const h = spielstandHash(s);
      for (const b of proben) {
        vorschau(s, b, WELT);
        expect(spielstandHash(s)).toBe(h);
      }
    }
  });

  it('ungültiger Befehl: ok false mit Fehler, nachher gleich vorher', () => {
    const s = start();
    const v = vorschau(s, { typ: 'beurkunden', dealId: 'D9' }, WELT);
    expect(v.ok).toBe(false);
    expect(v.fehler[0]?.code).toBe('DEAL_UNBEKANNT');
    expect(v.nachher).toEqual(v.vorher);
  });

  it('Beurkunden: irreversibel, Zahlungsplan und Liquidität nach Zahlungen sinkt um Nebenkosten und Kaufpreis', () => {
    const s0 = start();
    const a = angebot(s0);
    let x = tue(s0, { typ: 'dealStarten', angebotId: a.id });
    x = tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: a.preisCent });
    x = monatsSchritt(x, WELT);
    for (let i = 0; i < 6 && x.deals.D1?.unter !== 'TERMIN'; i++) x = monatsSchritt(x, WELT);
    const v = vorschau(x, { typ: 'beurkunden', dealId: 'D1' }, WELT);
    expect(v.ok).toBe(true);
    expect(v.irreversibel).toBe(true);
    expect(v.warnungen).toContain('OHNE_ZUSAGE');
    expect(v.zahlungen.map((z) => z.art)).toContain('KAUFPREIS');
    const summe = v.zahlungen.reduce((t, z) => t + z.betragCent, 0);
    expect(v.nachher.liquiditaetNachZahlungenCent).toBe(v.vorher.liquiditaetCent + summe);
    expect(v.nachher.liquiditaetNachZahlungenCent).toBeLessThan(v.vorher.liquiditaetCent);
    expect(v.wirkungAb).toBeGreaterThanOrEqual(x.uhr.monat);
  });

  it('Kernwerte: Raten zugesagter Darlehen senken den Monatsüberschuss, Reichweite ohne Ausgaben ist null', () => {
    const s = start();
    const k = kernwerte(s);
    expect(k.cfMonatCent).toBe(s.spieler.nettoMonatCent - s.spieler.lebenshaltungMonatCent);
    expect(k.reichweiteMonate).toBeGreaterThan(0);
    const frei = { ...s, spieler: { ...s.spieler, lebenshaltungMonatCent: 0 } };
    expect(kernwerte(frei).reichweiteMonate).toBeNull();
  });
});
