import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { anwenden, BefehlFehler, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { weiter } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { apBudgetGrundlage, apKosten, apPruefen, naechstesBudget, objektZeitbedarf } from './zeitbudget.ts';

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
const SEED = '00112233445566778899aabbccddeeff';

function start(): Spielstand {
  return neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
}

function angebotIds(s: Spielstand): string[] {
  return aktiveAngebotIds(s, 'R01');
}

describe('Zeitbudget (INV-31)', () => {
  it('Neues Spiel startet mit dem vollen Budget laut Beschäftigung', () => {
    const s = start();
    expect(s.zeit.apFrei).toBe(apBudgetGrundlage(s));
    expect(s.zeit.apFrei).toBe(pw('player.ap.budget.ANGESTELLT'));
    expect(s.zeit.delegiert).toEqual({});
  });

  it('ein Befehl mit AP-Kosten zieht sie ab, ein Befehl ohne Eintrag kostet nichts', () => {
    const s0 = start();
    const a = angebotIds(s0)[0] as string;
    const s1 = anwenden(s0, befehl(s0, { typ: 'besichtigungBuchen', angebotId: a }));
    expect(s1.zeit.apFrei).toBe(s0.zeit.apFrei - pw('player.ap.kosten.besichtigungBuchen'));
    const s2 = anwenden(s1, befehl(s1, { typ: 'hilfestufeSetzen', stufe: 3 }));
    expect(s2.zeit.apFrei).toBe(s1.zeit.apFrei);
  });

  it('über dem Budget wird verweigert, der Stand bleibt unverändert (nie gekappt)', () => {
    let s = start();
    s = { ...s, zeit: { ...s.zeit, apFrei: 0 } };
    const a = angebotIds(s)[0] as string;
    const b = befehl(s, { typ: 'besichtigungBuchen', angebotId: a });
    expect(validieren(s, b)).toMatchObject({ code: 'AP_REICHT_NICHT', params: { kosten: 1, frei: 0 } });
    expect(() => anwenden(s, b)).toThrow(BefehlFehler);
    expect(apPruefen(s, 0)).toBeNull();
  });

  it('fachliche Fehler haben Vorrang vor dem AP-Mangel', () => {
    let s = start();
    s = { ...s, zeit: { ...s.zeit, apFrei: 0 } };
    const b = befehl(s, { typ: 'besichtigungBuchen', angebotId: 'gibt-es-nicht' });
    expect(validieren(s, b)?.code).toBe('ANGEBOT_UNBEKANNT');
  });

  it('AP einer Ereignis-Entscheidung entsprechen dem Folgebefehl', () => {
    const s = start();
    const b = befehl(s, { typ: 'ereignisEntscheiden', nachrichtId: 'x', optionId: 'y' });
    expect(apKosten(b)).toBe(0);
    const folge = befehl(s, { typ: 'mahnen', mvId: 'MV1' });
    expect(apKosten(b, folge)).toBe(pw('player.ap.kosten.mahnen'));
  });

  it('der Monatswechsel frischt auf, Übertrag höchstens laut Registry', () => {
    const s0 = start();
    const max = pw('player.ap.uebertrag.max');
    const s1 = weiter(s0, { typ: 'MONAT' }).stand;
    expect(s1.zeit.apFrei).toBe(apBudgetGrundlage(s0) + max);
    expect(s1.zeit.apFrei).toBe(naechstesBudget(s0));
    const a = angebotIds(s1)[0] as string;
    const s2 = anwenden(s1, befehl(s1, { typ: 'besichtigungBuchen', angebotId: a }));
    const s3 = weiter(s2, { typ: 'MONAT' }).stand;
    expect(s3.zeit.apFrei).toBe(apBudgetGrundlage(s0) + max);
  });

  it('ein großer Bestand drückt das Budget nie unter das Mindestbudget (kein Festsitzen bei 0 AP)', () => {
    const s0 = start();
    const objekte = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`O${i}`, { id: `O${i}` }]),
    ) as unknown as Spielstand['objekte'];
    const einheiten = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`E${i}`, { id: `E${i}`, objektId: `O${i}` }]),
    ) as unknown as Spielstand['einheiten'];
    const s = { ...s0, objekte, einheiten, zeit: { ...s0.zeit, apFrei: 0 } };
    expect(naechstesBudget(s)).toBe(pw('player.ap.mindest'));
    expect(pw('player.ap.mindest')).toBeGreaterThanOrEqual(pw('player.ap.kosten.delegieren'));
    expect(pw('player.ap.mindest')).toBeGreaterThanOrEqual(pw('player.ap.kosten.steuererklaerungAbgeben'));
  });

  it('Property: nach jeder zufälligen Befehls- und Monatsfolge sind die AP nie negativ, Verweigerung ändert nichts', () => {
    const s0 = start();
    fc.assert(
      fc.property(
        fc.array(fc.oneof(fc.constant(-1), fc.integer({ min: 0, max: 30 })), { minLength: 1, maxLength: 40 }),
        (folge) => {
          let s = s0;
          for (const op of folge) {
            if (op < 0) {
              s = weiter(s, { typ: 'MONAT' }).stand;
            } else {
              const ids = angebotIds(s);
              const a = ids[op % ids.length] as string;
              const b = befehl(s, { typ: 'besichtigungBuchen', angebotId: a });
              const fehler = validieren(s, b);
              if (fehler === null) s = anwenden(s, b);
              else expect(() => anwenden(s, b)).toThrow(BefehlFehler);
            }
            if (s.zeit.apFrei < 0) return false;
            if (pruefeInvarianten(s).length > 0) return false;
          }
          return true;
        },
      ),
      { numRuns: 25 },
    );
  });

  it('Zeitbedarf je Objekt wächst mit den Einheiten, Delegation mindert ihn', () => {
    const s = start();
    const mitEinheiten = (n: number): Pick<Spielstand, 'einheiten'> => ({
      einheiten: Object.fromEntries(
        Array.from({ length: n }, (_, i) => [`E${i}`, { id: `E${i}`, objektId: 'O1' }]),
      ) as unknown as Spielstand['einheiten'],
    });
    void s;
    const eins = objektZeitbedarf(mitEinheiten(1), 'O1', undefined);
    const vier = objektZeitbedarf(mitEinheiten(4), 'O1', undefined);
    expect(eins).toBe(pw('player.ap.objekt.basis') + pw('player.ap.objekt.jeEinheit'));
    expect(vier).toBeGreaterThan(eins);
    const delegiert = objektZeitbedarf(mitEinheiten(4), 'O1', {
      rolle: 'HAUSVERWALTUNG',
      qualitaetBp: 8_000,
      beginn: 0 as never,
    });
    expect(delegiert).toBeLessThan(vier);
    expect(delegiert).toBeGreaterThanOrEqual(0);
  });
});
