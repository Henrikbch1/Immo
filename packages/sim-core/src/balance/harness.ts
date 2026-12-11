/**
 * Monte-Carlo-Harness (02 §4.1, Z16): lässt Strategie-Bots über viele Seeds laufen und fasst die Ergebnisse zusammen. Gleiche
 * Seeds ergeben gleiche Aggregate (kein Zufall außerhalb der Seeds, keine Uhr im Kern). Die Messgröße ist der Mehrwert gegenüber
 * „Nichtstun“ mit demselben Seed (gepaart): so fällt Gehalt und Marktbewegung heraus, übrig bleibt, was die Strategie bewirkt.
 * Bots sehen nur `SimApi` (Sicht und Befehle). Die Laufzeitmessung liegt im CLI (`tools/balance`), nicht hier.
 */
import { erzeugeSimApi } from '../api/simApi.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bucheSofort } from '../buch/konto.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type Welt } from '../welt/typen.ts';
import { erzeugeBot, type StrategieId } from './strategien.ts';

/** Referenzwelt des Harness (DESIGN): eine Großstadt, damit Läufe schnell und vergleichbar bleiben. */
export function harnessWelt(): Welt {
  return baueWelt([
    {
      id: 'R01',
      ars: '04011',
      name: 'Stadt Bremen',
      land: 'HB',
      lageklasse: 'A',
      etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Harness (DESIGN)' },
      mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Harness (DESIGN)' },
    },
  ]);
}

export interface LaufErgebnis {
  seed: number;
  strategie: StrategieId;
  /** Nettovermögen am Ende minus am Anfang (Cent). */
  nettoDeltaCent: number;
  eigenkapitalCent: number;
  kaeufe: number;
  verkaeufe: number;
  maxObjekte: number;
  maxSchuldenCent: number;
  minGiroCent: number;
  notverkaeufe: number;
  invariantenVerletzt: number;
  pruefsumme: string;
}

/** Seed `i` als 128-Bit-Hexwert (Seeds `0 … N-1` ⇒ deterministisch). */
export function seedHex(i: number): string {
  return i.toString(16).padStart(32, '0');
}

const EIGENKAPITAL_CENT = 150_000_00;

function startStand(seed: number, welt: Welt): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed: seedHex(seed), welt });
  const reich = { ...s, spieler: { ...s.spieler, nettoMonatCent: 800_000 } };
  return bucheSofort(reich, { art: 'START', betragCent: EIGENKAPITAL_CENT });
}

/** Ein Lauf: `jahre` Jahre mit einem Bot. */
export function lauf(
  seed: number,
  strategie: StrategieId,
  jahre: number,
  welt: Welt = harnessWelt(),
): LaufErgebnis {
  const api = erzeugeSimApi(startStand(seed, welt), welt);
  const bot = erzeugeBot(strategie);
  const netto0 = api.nettoCent();
  const gesehen = new Set<string>();
  let verkaeufe = 0;
  let maxObjekte = 0;
  let maxSchulden = 0;
  let minGiro = api.sicht().giroCent;
  let verletzt = 0;
  for (let m = 0; m < jahre * 12; m++) {
    bot(api);
    api.weiter();
    const sicht = api.sicht();
    const ids = new Set(sicht.objekte.map((o) => o.id));
    for (const id of gesehen) if (!ids.has(id)) verkaeufe += 1;
    for (const id of ids) gesehen.add(id);
    for (const id of [...gesehen]) if (!ids.has(id)) gesehen.delete(id);
    maxObjekte = Math.max(maxObjekte, sicht.objekte.length);
    maxSchulden = Math.max(
      maxSchulden,
      sicht.objekte.reduce((a, o) => a + o.restschuldCent, 0),
    );
    minGiro = Math.min(minGiro, sicht.giroCent);
    if (m % 6 === 5 && api.invarianten().length > 0) verletzt += 1;
  }
  return {
    seed,
    strategie,
    nettoDeltaCent: api.nettoCent() - netto0,
    eigenkapitalCent: EIGENKAPITAL_CENT,
    kaeufe: maxObjekte === 0 ? 0 : gesehen.size + verkaeufe,
    verkaeufe,
    maxObjekte,
    maxSchuldenCent: maxSchulden,
    minGiroCent: minGiro,
    notverkaeufe: 0,
    invariantenVerletzt: verletzt,
    pruefsumme: api.pruefsumme(),
  };
}

export interface Quantile {
  p10: number;
  p50: number;
  p90: number;
}

export function quantile(werte: readonly number[]): Quantile {
  const s = [...werte].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
  return { p10: q(0.1), p50: q(0.5), p90: q(0.9) };
}

export interface Aggregat {
  strategie: StrategieId;
  seeds: number;
  jahre: number;
  /** Mehrwert gegenüber Nichtstun je Seed, in Basispunkten des Eigenkapitals. */
  mehrwertBp: Quantile;
  objekte: Quantile;
  schuldenCent: Quantile;
  kaeufe: Quantile;
  verkaeufe: Quantile;
  invariantenVerletzt: number;
  /** Prüfsumme über alle Läufe (Determinismus von Seed zu Seed). */
  pruefsumme: string;
}

const BASIS_CACHE = new Map<string, number>();

/** Nettovermögensänderung von „Nichtstun“ je Seed und Dauer (gleiche Welt vorausgesetzt), damit sie nur einmal läuft. */
function basisDelta(seed: number, jahre: number, welt: Welt): number {
  const k = `${welt.hash}|${seed}|${jahre}`;
  const bekannt = BASIS_CACHE.get(k);
  if (bekannt !== undefined) return bekannt;
  const d = lauf(seed, 'nichtstun', jahre, welt).nettoDeltaCent;
  BASIS_CACHE.set(k, d);
  return d;
}

/** Läufe über die Seeds `0 … seeds-1`, gepaart mit „Nichtstun“. */
export function aggregiere(
  strategie: StrategieId,
  seeds: number,
  jahre: number,
  welt: Welt = harnessWelt(),
): Aggregat {
  const laeufe: LaufErgebnis[] = [];
  const mehrwert: number[] = [];
  for (let seed = 0; seed < seeds; seed++) {
    const l = lauf(seed, strategie, jahre, welt);
    const basis = strategie === 'nichtstun' ? l.nettoDeltaCent : basisDelta(seed, jahre, welt);
    laeufe.push(l);
    mehrwert.push(Math.round(((l.nettoDeltaCent - basis) * 10_000) / l.eigenkapitalCent));
  }
  return {
    strategie,
    seeds,
    jahre,
    mehrwertBp: quantile(mehrwert),
    objekte: quantile(laeufe.map((l) => l.maxObjekte)),
    schuldenCent: quantile(laeufe.map((l) => l.maxSchuldenCent)),
    kaeufe: quantile(laeufe.map((l) => l.kaeufe)),
    verkaeufe: quantile(laeufe.map((l) => l.verkaeufe)),
    invariantenVerletzt: laeufe.reduce((a, l) => a + l.invariantenVerletzt, 0),
    pruefsumme: laeufe.map((l) => l.pruefsumme).join('|'),
  };
}
