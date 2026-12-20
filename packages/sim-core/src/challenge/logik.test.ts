import { describe, expect, it } from 'vitest';
import { rueckgaengig } from '../befehle/undo.ts';
import { cents } from '../kern/geld.ts';
import { checkpointsAktiv } from '../speichern/keyframes.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, reichesSpiel, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import {
  ChallengeFehler,
  challengeErgebnis,
  challengeStarten,
  challengeStatus,
  istIronman,
  mitHaltebedingung,
} from './logik.ts';
import { challengeEntscheidungen } from './select.ts';
import type { ChallengeKern } from './typen.ts';

const WELT = weltMit(MPB_GILT);
const SEED = 'feste-saat';

const HALTEN: ChallengeKern = {
  id: 'CT',
  szenario: 'x',
  fristMonate: 3,
  abschluss: [{ typ: 'KONTO_NIE_NEGATIV' }, { typ: 'OBJEKT_GEHALTEN' }],
  ironmanErlaubt: true,
};
const AUFGABE: ChallengeKern = { ...HALTEN, id: 'CA', abschluss: [{ typ: 'LEBENSHALTUNG_GESETZT' }] };

function start(c: ChallengeKern, s: Spielstand = startMitObjekt(WELT), ironman = false): Spielstand {
  return challengeStarten(s, c, { ironman, seedFix: SEED });
}

describe('Challenge-Format (Z21 T5)', () => {
  it('ohne festen Seed oder mit unerlaubtem Ironman startet keine Challenge', () => {
    expect(() =>
      challengeStarten(reichesSpiel(WELT), HALTEN, { ironman: false, seedFix: undefined }),
    ).toThrow(ChallengeFehler);
    expect(() =>
      challengeStarten(
        reichesSpiel(WELT),
        { ...HALTEN, ironmanErlaubt: false },
        { ironman: true, seedFix: SEED },
      ),
    ).toThrow(/Ironman/);
  });

  it('Haltebedingungen sind erst nach der Frist erfüllt; der Ausgang bleibt danach stehen', () => {
    const s = start(HALTEN);
    expect(mitHaltebedingung(HALTEN)).toBe(true);
    expect(challengeErgebnis(s, WELT, HALTEN)?.status).toBe('LAEUFT');
    expect(challengeErgebnis(s, WELT, AUFGABE)).toBeNull();
    const nach = monate(s, WELT, HALTEN.fristMonate + 2);
    const e = challengeErgebnis(nach, WELT, HALTEN);
    expect(e?.status).toBe('ERREICHT');
    expect(e?.restMonate).toBe(0);
    expect(nach.meta.challenge?.ausgang?.status).toBe('ERREICHT');
    expect(e?.kennzahlen.map((k) => k.schluessel)).toEqual([
      'challenge.nettovermoegen',
      'challenge.girokonto',
      'challenge.restschuld',
      'challenge.cashflowMonat',
    ]);
  });

  it('ein Minus am Monatsende verletzt die Haltebedingung, mitten im Monat noch nicht', () => {
    const s = start(HALTEN);
    const minus: Spielstand = {
      ...s,
      konten: { ...s.konten, giroCent: cents(-1) },
    };
    // Mitten im Monat (etwa nach einer Abbuchung zu Monatsbeginn) läuft die Challenge weiter.
    expect(challengeErgebnis(minus, WELT, HALTEN)?.status).toBe('LAEUFT');
    // Am Monatsende (A16) zählt der Kontostand.
    const lauf = minus.meta.challenge;
    if (!lauf) throw new Error('kein Lauf');
    const amEnde = challengeStatus(minus, lauf, minus.uhr.monat);
    expect(amEnde.status).toBe('VERFEHLT');
    expect(amEnde.bedingungen.find((b) => b.typ === 'KONTO_NIE_NEGATIV')?.verletzt).toBe(true);
    // Steht das Minus in der Historie (abgeschlossener Monat), ist die Bedingung auch danach verletzt.
    const spaeter: Spielstand = {
      ...minus,
      historie: [
        ...minus.historie,
        { monat: minus.uhr.monat, einnahmenCent: 0, ausgabenCent: 0, saldoCent: 0, kontostandCent: -1 },
      ],
    };
    expect(challengeErgebnis(spaeter, WELT, HALTEN)?.status).toBe('VERFEHLT');
  });

  it('eine Aufgabe ohne Haltebedingung ist erreicht, sobald sie erfüllt ist, und verfehlt nach der Frist', () => {
    const s = start(AUFGABE, reichesSpiel(WELT));
    expect(challengeErgebnis(s, WELT, AUFGABE)?.status).toBe('LAEUFT');
    const gesetzt = tue(s, WELT, { typ: 'lebenshaltungAnpassen', neuCent: 150_000 });
    expect(challengeErgebnis(gesetzt, WELT, AUFGABE)?.status).toBe('ERREICHT');
    const zuSpaet = monate(start({ ...AUFGABE, abschluss: [{ typ: 'NKA_ZUGEGANGEN' }] }), WELT, 5);
    expect(
      challengeErgebnis(zuSpaet, WELT, { ...AUFGABE, abschluss: [{ typ: 'NKA_ZUGEGANGEN' }] })?.status,
    ).toBe('VERFEHLT');
    expect(zuSpaet.meta.challenge?.ausgang?.status).toBe('VERFEHLT');
  });

  it('der Ausgang steht mit dem letzten Monat der Frist fest; danach ändert kein Befehl mehr etwas', () => {
    const c: ChallengeKern = { ...AUFGABE, id: 'CF' };
    const s = start(c, reichesSpiel(WELT));
    const lauf = s.meta.challenge;
    if (!lauf) throw new Error('Lauf');
    expect(challengeErgebnis(s, WELT, c)?.restMonate).toBe(c.fristMonate);
    const nachFrist = monate(s, WELT, c.fristMonate);
    expect(nachFrist.meta.challenge?.ausgang).toEqual({ status: 'VERFEHLT', monat: lauf.ende });
    const spaet = tue(nachFrist, WELT, { typ: 'lebenshaltungAnpassen', neuCent: 150_000 });
    expect(challengeErgebnis(spaet, WELT, c)?.status).toBe('VERFEHLT');
  });

  it('Entscheidungen zählen erst ab dem Start; gleiche Befehle ergeben denselben Hash', () => {
    const s = start(HALTEN);
    expect(challengeEntscheidungen(s)).toEqual([]);
    const befehl = { typ: 'lebenshaltungAnpassen', neuCent: 150_000 } as const;
    const a = monate(tue(s, WELT, befehl), WELT, 2);
    const b = monate(tue(start(HALTEN), WELT, befehl), WELT, 2);
    expect(challengeEntscheidungen(a)).toHaveLength(1);
    expect(spielstandHash(a)).toBe(spielstandHash(b));
  });

  it('Ironman: kein Rückgängig, keine Checkpoints', () => {
    const s = start(HALTEN, startMitObjekt(WELT), true);
    expect(istIronman(s)).toBe(true);
    expect(checkpointsAktiv(s)).toBe(false);
    expect(rueckgaengig(s, s, WELT)).toEqual({ fehler: 'IRONMAN' });
  });
});
