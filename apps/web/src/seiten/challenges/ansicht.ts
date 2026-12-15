/**
 * Ansichtsmodell der Challenges (Z21 T7, 03 S-33): Liste mit Aufgabe, Dauer und Status, laufender Stand und der Vergleich
 * mit der Musterlösung. Alle Zahlen kommen aus dem Kern (`challengeErgebnis`); die Musterlösung läuft mit demselben Seed.
 */
import { type Challenge, challengeSpiel, kernChallenge, spieleMusterloesung } from '@immo/content';
import {
  type BedingungStand,
  type ChallengeErgebnis,
  type ChallengeStatus,
  challengeEntscheidungen,
  challengeErgebnis,
  type RasterId,
  type RasterStufe,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import type { ChallengeFortschritt } from '../../challenge/fortschritt.ts';
import { BEFEHL_AKTION, euro, monatLang } from '../../spiel/texte.ts';
import { RASTER_TITEL, STUFE_TEXT } from '../berichte/texte.ts';
import { dauerText } from '../lernpfad/ansicht.ts';

export type ListenStatus = 'offen' | 'laeuft' | 'erreicht' | 'versucht';

export const LISTEN_STATUS_TEXT: Readonly<Record<ListenStatus, string>> = {
  offen: 'Noch nicht gespielt',
  laeuft: 'Läuft gerade',
  erreicht: 'Erreicht',
  versucht: 'Noch nicht erreicht',
};

export const STATUS_TEXT: Readonly<Record<ChallengeStatus, string>> = {
  LAEUFT: 'Die Frist läuft',
  ERREICHT: 'Aufgabe erreicht',
  VERFEHLT: 'Aufgabe nicht erreicht',
};

export interface ChallengeZeile {
  id: string;
  titel: string;
  aufgabe: string;
  dauerText: string;
  status: ListenStatus;
  versuche: number;
  /** Bestes Raster in den Kategorien der Challenge, als Worte. */
  raster: Array<{ id: RasterId; titel: string; stufe: RasterStufe; stufeText: string }>;
}

export function challengeListe(
  cs: readonly Challenge[],
  f: ChallengeFortschritt,
  laufend: string | undefined,
): ChallengeZeile[] {
  return cs.map((c) => {
    const b = f.challenges[c.id];
    const status: ListenStatus =
      laufend === c.id ? 'laeuft' : b?.erreicht ? 'erreicht' : b && b.versuche > 0 ? 'versucht' : 'offen';
    return {
      id: c.id,
      titel: c.titel,
      aufgabe: c.aufgabe,
      dauerText: dauerText(c.dauerMinuten),
      status,
      versuche: b?.versuche ?? 0,
      raster: c.raster.flatMap((id) => {
        const stufe = b?.raster?.[id];
        return stufe ? [{ id, titel: RASTER_TITEL[id], stufe, stufeText: STUFE_TEXT[stufe] }] : [];
      }),
    };
  });
}

/** Die laufende Challenge des Spielstands, falls es eine aus dem Inhalt ist. */
export function laufendeChallenge(s: Spielstand | null, cs: readonly Challenge[]): Challenge | undefined {
  const id = s?.meta.challenge?.id;
  return id ? cs.find((c) => c.id === id) : undefined;
}

export function fristText(e: ChallengeErgebnis): string {
  if (e.status !== 'LAEUFT') return STATUS_TEXT[e.status];
  return e.restMonate === 1 ? 'Noch 1 Monat Frist' : `Noch ${e.restMonate} Monate Frist`;
}

export interface BedingungZeile {
  text: string;
  erfuellt: boolean;
  verletzt: boolean;
}

export function bedingungZeilen(c: Challenge, stande: readonly BedingungStand[]): BedingungZeile[] {
  return c.abschluss.map((a, i) => ({
    text: a.text,
    erfuellt: stande[i]?.erfuellt ?? false,
    verletzt: stande[i]?.verletzt ?? false,
  }));
}

const KENNZAHL_TITEL: Readonly<Record<string, string>> = {
  'challenge.nettovermoegen': 'Nettovermögen',
  'challenge.girokonto': 'Girokonto',
  'challenge.restschuld': 'Restschuld',
  'challenge.cashflowMonat': 'Cashflow im Monat vor Steuern',
};

export interface VergleichsZeile {
  titel: string;
  du: string;
  muster: string;
  unterschied: string;
}

export interface Entscheidung {
  monat: string;
  text: string;
}

export interface Vergleich {
  status: ChallengeStatus;
  bedingungen: BedingungZeile[];
  kennzahlen: VergleichsZeile[];
  raster: Array<{
    id: RasterId;
    titel: string;
    du: RasterStufe;
    muster: RasterStufe;
    duText: string;
    musterText: string;
  }>;
  /** Je Zeile deine Entscheidung und der Schritt der Musterlösung an derselben Stelle. */
  entscheidungen: Array<{ du: Entscheidung | null; muster: Entscheidung | null }>;
  /** Satz, der den Vergleich einordnet (Beispiel, keine Note). */
  satz: string;
  /** Du bist der Musterlösung gefolgt: gleiche Zahl an Entscheidungen, gleiche Kennzahlen. */
  gleich: boolean;
}

function differenz(cent: number): string {
  if (cent === 0) return 'gleich';
  return cent > 0 ? `${euro(cent, true)} mehr` : `${euro(-cent, true)} weniger`;
}

interface MusterLauf {
  stand: Spielstand;
  schritte: Entscheidung[];
}

const lauefe = new Map<string, MusterLauf>();

/** Stand nach der Musterlösung derselben Challenge (gleicher Seed, gleicher Vorlauf); einmal je Sitzung gerechnet. */
export function musterStand(c: Challenge, welt: Welt): MusterLauf {
  const gemerkt = lauefe.get(c.id);
  if (gemerkt) return gemerkt;
  const lauf = spieleMusterloesung(challengeSpiel(c, welt, { ironman: false }), welt, c);
  const m: MusterLauf = {
    stand: lauf.stand,
    schritte: lauf.schritte
      .filter((s) => s.schritt.aktion.aktion !== 'WARTEN')
      .map((s) => ({ monat: monatLang(s.stand.uhr.monat), text: s.schritt.titel })),
  };
  lauefe.set(c.id, m);
  return m;
}

export function vergleich(c: Challenge, du: Spielstand, welt: Welt): Vergleich | null {
  const kern = kernChallenge(c);
  const e = challengeErgebnis(du, welt, kern);
  if (!e) return null;
  const m = musterStand(c, welt);
  const em = challengeErgebnis(m.stand, welt, kern);
  if (!em) return null;
  const kennzahlen = e.kennzahlen.map((k, i) => {
    const mk = em.kennzahlen[i];
    const w = mk?.wert ?? 0;
    return {
      titel: KENNZAHL_TITEL[k.schluessel] ?? k.schluessel,
      du: euro(k.wert, true),
      muster: euro(w, true),
      unterschied: differenz(k.wert - w),
    };
  });
  const raster = e.raster.map((z) => {
    const mz = em.raster.find((r) => r.id === z.id);
    const muster = mz?.stufe ?? 'OFFEN';
    return {
      id: z.id,
      titel: RASTER_TITEL[z.id],
      du: z.stufe,
      muster,
      duText: STUFE_TEXT[z.stufe],
      musterText: STUFE_TEXT[muster],
    };
  });
  const deine = challengeEntscheidungen(du).map((b) => ({
    monat: monatLang(b.monat),
    text: BEFEHL_AKTION[b.typ].tat,
  }));
  const n = Math.max(deine.length, m.schritte.length);
  const entscheidungen = Array.from({ length: n }, (_, i) => ({
    du: deine[i] ?? null,
    muster: m.schritte[i] ?? null,
  }));
  const gleich = deine.length === m.schritte.length && kennzahlen.every((k) => k.unterschied === 'gleich');
  return {
    status: e.status,
    gleich,
    bedingungen: bedingungZeilen(c, e.bedingungen),
    kennzahlen,
    raster,
    entscheidungen,
    satz: 'Die Musterlösung ist ein möglicher Weg unter den Annahmen dieser Challenge, keine Note. Ein anderer Weg kann genauso tragen, wenn er die Aufgabe erfüllt.',
  };
}

export function rasterKarte(e: ChallengeErgebnis): Partial<Record<RasterId, RasterStufe>> {
  return Object.fromEntries(e.raster.map((z) => [z.id, z.stufe]));
}

/** Für Tests: zwischengespeicherte Musterläufe vergessen. */
export function vergissMusterlaeufe() {
  lauefe.clear();
}
