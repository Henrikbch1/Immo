/**
 * Regression P4 (Z13 T7): 40 Jahre (480 Monate) mit zufälligen zulässigen Befehlen. Nach jedem Monat gelten die Invarianten
 * aller Engines, das Konto stimmt mit dem Journal, es fliegt keine Ausnahme, und derselbe Seed mit denselben Befehlen ergibt
 * denselben Hash. Im Tor laufen wenige Seeds, der volle Lauf als eigener CI-Schritt (`LANGLAUF_LAEUFE`).
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { anwenden, type Befehl, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { kontoErklaerung } from '../buch/konto.ts';
import { offeneEntscheidungen, type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, SEED, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';

const WELT = weltMit(MPB_GILT);
const MONATE = 480;
const UMGEBUNG = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const LAEUFE = Number(UMGEBUNG?.LANGLAUF_LAEUFE ?? 2);

/** Eine Wahl der Zufallsfolge wird zu einem Befehl, der im aktuellen Stand sinnvoll sein kann (sonst null). */
function waehle(s: Spielstand, art: number, w: number): BefehlDaten | null {
  switch (art % 8) {
    case 0: {
      // Offene Entscheidung: eine der Optionen.
      const offen = offeneEntscheidungen(s);
      const n = offen[w % Math.max(1, offen.length)];
      if (!n?.optionen?.length) return null;
      return {
        typ: 'ereignisEntscheiden',
        nachrichtId: n.id,
        optionId: n.optionen[w % n.optionen.length] as string,
      };
    }
    case 1:
      return {
        typ: 'delegieren',
        objektId: 'O1',
        rolle: (['HAUSVERWALTUNG', 'MIETVERWALTUNG', 'SEV'] as const)[w % 3] as 'SEV',
      };
    case 2:
      return { typ: 'delegationKuendigen', objektId: 'O1' };
    case 3: {
      const offen = Object.values(s.abrechnungen).filter((a) => a.status === 'OFFEN');
      const a = offen[w % Math.max(1, offen.length)];
      return a
        ? ({
            typ: 'nkaErstellen',
            abrechnungId: a.id,
            modus: w % 2 === 0 ? 'PRUEFEN' : 'ZUSAMMEN',
          } as BefehlDaten)
        : null;
    }
    case 4: {
      const erstellt = Object.values(s.abrechnungen).filter(
        (a) => a.status === 'ERSTELLT' && a.versandMonat === undefined,
      );
      const a = erstellt[w % Math.max(1, erstellt.length)];
      return a ? { typ: 'nkaVersenden', abrechnungId: a.id } : null;
    }
    case 5: {
      const jahre = Object.values(s.steuer.jahre).filter((j) => j.status === 'ERKLAERUNG_OFFEN');
      const j = jahre[w % Math.max(1, jahre.length)];
      return j ? { typ: 'steuererklaerungAbgeben', jahr: j.jahr } : null;
    }
    case 6:
      return { typ: 'lebenshaltungAnpassen', neuCent: 100_000 + (w % 200) * 1_000 };
    default:
      return null;
  }
}

/** Spielt 480 Monate; gibt den Endstand zurück. Jeder Befehl wird nur angewendet, wenn `validieren` ihn zulässt. */
function langlauf(folge: readonly number[]): { s: Spielstand; angewendet: number } {
  let s = startMitObjekt(WELT, SEED);
  let angewendet = 0;
  for (let m = 0; m < MONATE; m++) {
    for (let k = 0; k < 2; k++) {
      const i = (m * 2 + k) * 2;
      const daten = waehle(s, folge[i] ?? 0, folge[i + 1] ?? 0);
      if (!daten) continue;
      const b: Befehl = befehl(s, daten);
      if (validieren(s, b, WELT) === null) {
        s = anwenden(s, b, WELT);
        angewendet++;
      }
    }
    s = monatsSchritt(s, WELT);
    const verletzt = pruefeInvarianten(s);
    if (verletzt.length > 0) throw new Error(`Monat ${s.uhr.monat}: ${verletzt.join('; ')}`);
    if (s.zeit.apFrei < 0) throw new Error(`Monat ${s.uhr.monat}: AP negativ`);
    if (kontoErklaerung(s).wert !== s.konten.giroCent)
      throw new Error(`Monat ${s.uhr.monat}: Konto weicht vom Journal ab`);
  }
  return { s, angewendet };
}

describe('Regression P4: 40-Jahre-Property-Lauf', () => {
  it('zufällige zulässige Befehle: Invarianten halten, Hauptbuch ausgeglichen, gleicher Lauf gleicher Hash', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1_000 }), { minLength: MONATE * 4, maxLength: MONATE * 4 }),
        (folge) => {
          const a = langlauf(folge);
          expect(a.s.uhr.monat).toBe(startMitObjekt(WELT, SEED).uhr.monat + MONATE);
          // Der Lauf übt wirklich etwas: viele Befehle wurden zugelassen.
          expect(a.angewendet).toBeGreaterThan(100);
          expect(spielstandHash(a.s)).toBe(spielstandHash(langlauf(folge).s));
        },
      ),
      { numRuns: LAEUFE },
    );
  }, 600_000);
});
