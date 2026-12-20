/**
 * Challenge-Logik (01 §4, 02 §3.2, Z21 T5): Start (Frist, Ironman), Ergebnis aus Hauptbuch und Zustand (INV-04) und die
 * Sperren des Ironman-Modus (kein Rückgängig, keine Checkpoints, 04 §4). Online-Ranglisten gibt es nicht.
 */

import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { lernzielStand } from '../wertung/lernziele.ts';
import { cashflowFenster, jeMonat, nettovermoegenBand, restschuldSumme } from '../wertung/nettovermoegen.ts';
import { type RasterZeile, szenarioRaster } from '../wertung/raster.ts';
import {
  type AbschlussBedingung,
  type ChallengeKern,
  type ChallengeLauf,
  HALTEBEDINGUNGEN,
} from './typen.ts';

export class ChallengeFehler extends Error {
  readonly code: 'SEED_FEHLT' | 'IRONMAN_NICHT_ERLAUBT';
  constructor(code: ChallengeFehler['code'], text: string) {
    super(text);
    this.name = 'ChallengeFehler';
    this.code = code;
  }
}

/** Ironman läuft: Rückgängig und Checkpoints sind gesperrt. */
export function istIronman(s: Pick<Spielstand, 'meta'>): boolean {
  return s.meta.challenge?.ironman === true;
}

/**
 * Übernimmt den Stand nach dem Vorlauf als Start der Challenge. Der Seed kommt aus dem Szenario (`seedFix` ist Pflicht);
 * ohne ihn wäre das Ergebnis vom Zufall des Spielers abhängig (Seed-Mining).
 */
export function challengeStarten(
  s: Spielstand,
  c: ChallengeKern,
  optionen: { ironman: boolean; seedFix: string | undefined },
): Spielstand {
  if (!optionen.seedFix)
    throw new ChallengeFehler('SEED_FEHLT', `Challenge ${c.id}: Szenario ohne festen Seed`);
  if (optionen.ironman && !c.ironmanErlaubt)
    throw new ChallengeFehler('IRONMAN_NICHT_ERLAUBT', `Challenge ${c.id}: Ironman nicht erlaubt`);
  const lauf: ChallengeLauf = {
    id: c.id,
    start: s.uhr.monat,
    // Der Startmonat zählt mit: eine Frist von 12 Monaten endet mit dem elften Monat danach.
    ende: plusMonate(s.uhr.monat, c.fristMonate - 1),
    befehleAb: s.befehlslog.length,
    objekte: Object.keys(s.objekte).sort(),
    ironman: optionen.ironman,
    abschluss: c.abschluss,
  };
  return { ...s, meta: { ...s.meta, challenge: lauf } };
}

export interface BedingungStand {
  typ: AbschlussBedingung['typ'];
  erfuellt: boolean;
  /** Haltebedingung verletzt: die Challenge ist verfehlt. */
  verletzt: boolean;
}

/**
 * Monatsenden seit dem Start aus der Historie; dazu am Monatsende (Schritt A16) der Kontostand des laufenden Monats. Mitten
 * im Monat zählt der aktuelle Stand nicht: eine Abbuchung zu Monatsbeginn kann bis zum Monatsende wieder gedeckt sein.
 */
function kontoNieNegativ(s: Spielstand, lauf: ChallengeLauf, amMonatsende: boolean): boolean {
  return (
    s.historie.every((h) => h.monat < lauf.start || h.kontostandCent >= 0) &&
    (!amMonatsende || s.konten.giroCent >= 0)
  );
}

function bedingung(
  s: Spielstand,
  lauf: ChallengeLauf,
  b: AbschlussBedingung,
  fristErreicht: boolean,
  amMonatsende: boolean,
): BedingungStand {
  switch (b.typ) {
    case 'ANSCHLUSS_VEREINBART': {
      const ok =
        Object.values(s.darlehen).some(
          (d) => d.anschluss !== undefined || (d.anschlussHistorie?.length ?? 0) > 0,
        ) || Object.values(s.posteingang).some((n) => n.code === 'ANSCHLUSS_WIRKT');
      return { typ: b.typ, erfuellt: ok, verletzt: false };
    }
    case 'ZUSAGE_NACH_ABSAGE': {
      const absage = Object.values(s.bank.antraege).some((x) => x.entscheidung?.typ === 'ABSAGE');
      const angenommen = Object.keys(s.darlehen).length > 0;
      return { typ: b.typ, erfuellt: absage && angenommen, verletzt: false };
    }
    case 'GUTACHTEN_VORHANDEN': {
      const ok = Object.values(s.verkauf.gutachten).some((g) => g.fertig <= s.uhr.monat);
      return { typ: b.typ, erfuellt: ok, verletzt: false };
    }
    case 'KONTO_NIE_NEGATIV': {
      const ok = kontoNieNegativ(s, lauf, amMonatsende);
      return { typ: b.typ, erfuellt: ok && fristErreicht, verletzt: !ok };
    }
    case 'OBJEKT_GEHALTEN': {
      const ok = lauf.objekte.every((id) => Object.hasOwn(s.objekte, id));
      return { typ: b.typ, erfuellt: ok && fristErreicht, verletzt: !ok };
    }
    default: {
      const [z] = lernzielStand(s, [
        { id: b.typ, bedingung: b, sorgfalt: b.typ === 'PRUEFSCHRITTE_VOR_KAUF' },
      ]);
      return { typ: b.typ, erfuellt: z?.erreicht ?? false, verletzt: false };
    }
  }
}

export type ChallengeStatus = 'LAEUFT' | 'ERREICHT' | 'VERFEHLT';

export interface ChallengeErgebnis {
  status: ChallengeStatus;
  erreicht: boolean;
  bedingungen: BedingungStand[];
  raster: RasterZeile[];
  /** Kennzahlen für den Vergleich mit der Musterlösung (Nettovermögen, Konto, Restschuld, Cashflow je Monat). */
  kennzahlen: Kennzahl[];
  /** Monate der Frist, die noch bleiben (0, wenn vorbei). */
  restMonate: number;
}

function kennzahl(schluessel: string, wert: number, zeitbezug: Kennzahl['zeitbezug'] = 'EINMALIG'): Kennzahl {
  return abgeleitet({
    schluessel: `challenge.${schluessel}`,
    einheit: 'EUR',
    zeitbezug,
    rechenart: 'summe',
    herleitung: [eingabe(schluessel, wert, 'EUR')],
  });
}

/** Kennzahlen eines Stands für den Vergleich (gleiche Reihenfolge für dich und die Musterlösung). */
export function challengeKennzahlen(s: Spielstand, welt: Welt | null): Kennzahl[] {
  const lauf = s.meta.challenge;
  const fenster = pw('wertung.fenster.monate');
  const monate = lauf ? Math.max(1, Math.min(fenster, s.uhr.monat - lauf.start)) : fenster;
  const cf = cashflowFenster(s, monate);
  return [
    kennzahl('nettovermoegen', nettovermoegenBand(s, welt).nominal.mitteCent),
    kennzahl('girokonto', s.konten.giroCent),
    kennzahl('restschuld', restschuldSumme(s)),
    kennzahl('cashflowMonat', jeMonat(cf.vorSteuernCent, monate), 'MONAT'),
  ];
}

/**
 * Status aus den Bedingungen des Laufs. Ohne Haltebedingung ist die Aufgabe erledigt, sobald alles erfüllt ist; mit ihr
 * erst nach dem Ende der Frist. Steht der Ausgang fest (`ausgang`), gilt er, auch wenn sich der Stand danach ändert.
 * `monatsende`: Auswertung in A16 dieses Monats (nach allen Buchungen); mit dem letzten Monat der Frist ist sie vorbei,
 * sonst bliebe nach dem Ende noch ein Monat, in dem Befehle den Ausgang ändern.
 */
export function challengeStatus(
  s: Spielstand,
  lauf: ChallengeLauf,
  monatsende?: MonthIndex,
): { status: ChallengeStatus; bedingungen: BedingungStand[] } {
  const vorbei = s.uhr.monat > lauf.ende || (monatsende !== undefined && monatsende >= lauf.ende);
  const bedingungen = lauf.abschluss.map((b) => bedingung(s, lauf, b, vorbei, monatsende !== undefined));
  if (lauf.ausgang) return { status: lauf.ausgang.status, bedingungen };
  const verletzt = bedingungen.some((b) => b.verletzt);
  const alle = bedingungen.every((b) => b.erfuellt);
  const status: ChallengeStatus = !verletzt && alle ? 'ERREICHT' : verletzt || vorbei ? 'VERFEHLT' : 'LAEUFT';
  return { status, bedingungen };
}

/** Ergebnis der laufenden Challenge; `null`, wenn der Stand keine Challenge ist oder eine andere. */
export function challengeErgebnis(
  s: Spielstand,
  welt: Welt | null,
  c: ChallengeKern,
): ChallengeErgebnis | null {
  const lauf = s.meta.challenge;
  if (!lauf || lauf.id !== c.id) return null;
  const { status, bedingungen } = challengeStatus(s, lauf);
  return {
    status,
    erreicht: status === 'ERREICHT',
    bedingungen,
    raster: szenarioRaster(s, welt, c.raster, lauf.start),
    kennzahlen: challengeKennzahlen(s, welt),
    restMonate: Math.max(0, lauf.ende - s.uhr.monat + 1),
  };
}

/** Hat die Challenge Haltebedingungen (dann endet sie erst mit der Frist)? */
export function mitHaltebedingung(c: ChallengeKern): boolean {
  return c.abschluss.some((b) => HALTEBEDINGUNGEN.has(b.typ));
}
