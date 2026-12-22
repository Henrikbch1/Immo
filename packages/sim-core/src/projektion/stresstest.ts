/**
 * Stresstest (03 S-32, 02 §2.18): rechnet den Bestand unter Annahmen über mehrere Marktpfade vorwärts. Die Funktion liest nur
 * und gibt einen neuen Wert zurück; der Spielstand bleibt bitgleich (AK-S32-1, INV-08), und es wird kein Zufallsstrom des
 * Spiels verbraucht: jeder Pfad hat einen eigenen abgeleiteten Seed (`<seed>~stress<n>`), die Würfe sind reine Funktionen
 * davon. Das Ergebnis kennt keine Zukunft des echten Spiels (INV-37).
 */

import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { schockOverrides } from '../makro/schocks.ts';
import type { MakroOverride } from '../makro/typen.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';

export interface StressAnnahme {
  id: string;
  titel: string;
  overrides: readonly MakroOverride[];
  /** Anteil der Mieteinnahmen, der ausfällt (bp), für `mietausfallMonate` Monate ab dem ersten Monat. */
  mietausfallBp?: number;
  mietausfallMonate?: number;
  /** Einmalige Sonderlast im zweiten Monat (Sonderumlage, Heizungspflicht) in Cent, positiv. */
  sonderlastCent?: number;
  /** Wertschock als Faktor auf den Preisindex (bp, −1500 = −15 %); wirkt über den Marktpfad auf Wertansätze. */
  wertSchockBp?: number;
}

export interface StressBand {
  p10: number;
  p50: number;
  p90: number;
}

export interface BetroffenesObjekt {
  objektId: string;
  /** `ZINSBINDUNG`: Anschluss im Horizont; `NEGATIV`: Monatscashflow nach der Annahme unter null; beides möglich. */
  gruende: Array<'ZINSBINDUNG' | 'NEGATIV'>;
  cashflowMonatCent: number;
}

export interface Treiber {
  id: string;
  titel: string;
  /** Veränderung des Kontos am Ende des Horizonts gegenüber der Basis (Median), negativ = schlechter. */
  wirkungCent: number;
}

export interface StressErgebnis {
  /** Monate des Horizonts (Monatsende des Spielmonats `start + i + 1`). */
  monate: MonthIndex[];
  /** Girokonto je Monat als StressBand über die Pfade. */
  konto: StressBand[];
  /** Monate, die das Geld reicht (bis zum ersten Minus), als StressBand; Obergrenze ist der Horizont. */
  reichweite: StressBand;
  /** Erster Monat, in dem das pessimistische StressBand unter null fällt. */
  unterschreitungAb?: MonthIndex;
  /** Erster Monat, in dem das pessimistische StressBand unter die Reserve fällt. */
  reserveUnterschrittenAb?: MonthIndex;
  betroffen: BetroffenesObjekt[];
  treiber: Treiber[];
  pfade: number;
  horizontMonate: number;
}

const BP = 10_000;

function perzentil(sortiert: readonly number[], p: number): number {
  if (sortiert.length === 0) return 0;
  const i = Math.min(sortiert.length - 1, Math.max(0, Math.floor((sortiert.length - 1) * p)));
  return sortiert[i] as number;
}

function band(werte: readonly number[]): StressBand {
  const s = [...werte].sort((a, b) => a - b);
  return { p10: perzentil(s, 0.1), p50: perzentil(s, 0.5), p90: perzentil(s, 0.9) };
}

/** Durchschnittliche Kaltmiete der letzten drei Monate laut Journal (Cent je Monat). */
function mieteProMonat(s: Spielstand): number {
  const ab = s.uhr.monat - 3;
  const summe = s.journal
    .filter((b) => b.art === 'MIETE_KALT' && b.monat >= ab)
    .reduce((a, b) => a + b.betragCent, 0);
  return Math.round(summe / 3);
}

/** Takt einer Rechnung in Abschnitten. Der Kern kennt keine Uhr: ob eine Pause nötig ist, entscheidet der Aufrufer. */
export interface Rechentakt {
  /** Nach jedem Monatsschritt aufgerufen. Ein Versprechen gibt den Hauptthread ab, ohne Rückgabe geht es direkt weiter. */
  pause: () => Promise<void> | undefined;
  /** Abbruch, z. B. ein `AbortSignal`: sobald `aborted` gilt, endet die Rechnung mit `null`. */
  abbruch?: { readonly aborted: boolean };
  /** Meldet nach jedem Pfad die Zahl fertiger Läufe von `stressLaeufe`. */
  fortschritt?: (fertig: number, gesamt: number) => void;
}

/** Was gerade fertig wurde: ein Monat im Pfad oder der ganze Pfad. */
type Abschnitt = 'MONAT' | 'PFAD';

/** Ein Marktpfad: Girokonto am Ende jedes Monats nach Annahmen (Bank, Anschluss, Standardfolge laufen im Kern mit). */
export function stresspfad(
  s: Spielstand,
  welt: Welt | null,
  annahmen: readonly StressAnnahme[],
  pfad: number,
  monate: number,
): number[] {
  return zuEnde(stresspfadGen(s, welt, annahmen, pfad, monate));
}

function zuEnde<T>(g: Generator<Abschnitt, T>): T {
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

function* stresspfadGen(
  s: Spielstand,
  welt: Welt | null,
  annahmen: readonly StressAnnahme[],
  pfad: number,
  monate: number,
): Generator<Abschnitt, number[]> {
  const makro = s.makro ?? makroStart(makroParameter());
  const overrides = annahmen.flatMap((a) => a.overrides);
  const wert = annahmen.reduce((x, a) => x + (a.wertSchockBp ?? 0), 0);
  const ab = plusMonate(s.uhr.monat, 1);
  const extra: MakroOverride[] =
    wert === 0 ? [] : [{ var: 'preisIdx', op: 'MUL', wert: BP + wert, ab, dauer: 1, abklingBp: 0 }];
  let x: Spielstand = {
    ...s,
    meta: { ...s.meta, seed: `${s.meta.seed}~stress${pfad}` },
    makro: { ...makro, overrides: [...(makro.overrides ?? []), ...overrides, ...extra] },
  };
  const miete = Math.max(0, mieteProMonat(s));
  const reihe: number[] = [];
  let verlust = 0;
  const einmal = annahmen.reduce((a, b) => a + (b.sonderlastCent ?? 0), 0);
  for (let i = 0; i < monate; i++) {
    x = monatsSchritt(x, welt);
    let monatsverlust = 0;
    for (const a of annahmen) {
      if (a.mietausfallBp && i < (a.mietausfallMonate ?? monate))
        monatsverlust += Math.round((miete * a.mietausfallBp) / BP);
    }
    verlust += monatsverlust + (i === 1 ? einmal : 0);
    reihe.push(x.konten.giroCent - verlust);
    if (i < monate - 1) yield 'MONAT';
  }
  return reihe;
}

/** Cashflow je Objekt und Monat laut Journal der letzten drei Monate, danach mit der Mietausfallannahme. */
function objektCashflow(s: Spielstand, annahmen: readonly StressAnnahme[]): Map<string, number> {
  const ab = s.uhr.monat - 3;
  const aus = new Map<string, number>();
  for (const b of s.journal) {
    if (b.monat < ab || !b.objektId) continue;
    aus.set(b.objektId, (aus.get(b.objektId) ?? 0) + b.betragCent);
  }
  const ausfall = annahmen.reduce((a, x) => a + (x.mietausfallBp ?? 0), 0);
  return new Map(
    [...aus.entries()].map(([id, v]) => {
      const miete = s.journal
        .filter((b) => b.objektId === id && b.art === 'MIETE_KALT' && b.monat >= ab)
        .reduce((a, b) => a + b.betragCent, 0);
      return [id, Math.round((v - (miete * ausfall) / BP) / 3)];
    }),
  );
}

/** Zahl der Pfadläufe (Fortschrittsanzeige): Hauptlauf, Basis und je Annahme ein Lauf. */
export function stressLaeufe(annahmen: readonly StressAnnahme[], pfade: number): number {
  return pfade * (annahmen.length === 0 ? 1 : 2 + annahmen.length);
}

/** Rechnet in Abschnitten: nach jedem Monat gibt der Generator ab, damit die Oberfläche zwischendurch zeichnen kann. */
function* stresstestGen(
  s: Spielstand,
  welt: Welt | null,
  annahmen: readonly StressAnnahme[],
  pfade: number,
  monate: number,
): Generator<Abschnitt, StressErgebnis> {
  function* lauf(a: readonly StressAnnahme[]): Generator<Abschnitt, number[][]> {
    const aus: number[][] = [];
    for (let p = 0; p < pfade; p++) {
      aus.push(yield* stresspfadGen(s, welt, a, p, monate));
      yield 'PFAD';
    }
    return aus;
  }
  const reihen = yield* lauf(annahmen);
  const monatsliste = Array.from({ length: monate }, (_, i) => plusMonate(s.uhr.monat, i + 1));
  const konto = monatsliste.map((_, i) => band(reihen.map((r) => r[i] as number)));
  const reichweiteWerte = reihen.map((r) => {
    const i = r.findIndex((v) => v < 0);
    return i === -1 ? monate : i;
  });
  const unter = konto.findIndex((b) => b.p10 < 0);
  const reserve = s.einstellungen.reserveSchwelleCent;
  const unterReserve = konto.findIndex((b) => b.p10 < reserve);
  const cashflows = objektCashflow(s, annahmen);
  const betroffen: BetroffenesObjekt[] = [];
  for (const oid of Object.keys(s.objekte).sort()) {
    const gruende: BetroffenesObjekt['gruende'] = [];
    const zins = Object.values(s.darlehen).some(
      (d) =>
        d.objektId === oid && d.status === 'AUSGEZAHLT' && d.bindungEnde <= plusMonate(s.uhr.monat, monate),
    );
    if (zins && annahmen.some((a) => a.overrides.some((o) => o.var === 'bauzins10')))
      gruende.push('ZINSBINDUNG');
    const cf = cashflows.get(oid) ?? 0;
    if (cf < 0) gruende.push('NEGATIV');
    if (gruende.length > 0) betroffen.push({ objektId: oid, gruende, cashflowMonatCent: cf });
  }
  const basisEnde =
    annahmen.length === 0 ? 0 : band((yield* lauf([])).map((r) => r[monate - 1] as number)).p50;
  const treiber: Treiber[] = [];
  for (const a of annahmen) {
    const ende = band((yield* lauf([a])).map((r) => r[monate - 1] as number)).p50;
    treiber.push({ id: a.id, titel: a.titel, wirkungCent: ende - basisEnde });
  }
  return {
    monate: monatsliste,
    konto,
    reichweite: band(reichweiteWerte),
    ...(unter >= 0 ? { unterschreitungAb: monatsliste[unter] as MonthIndex } : {}),
    ...(unterReserve >= 0 ? { reserveUnterschrittenAb: monatsliste[unterReserve] as MonthIndex } : {}),
    betroffen,
    treiber,
    pfade,
    horizontMonate: monate,
  };
}

/**
 * Stresstest über `pfade` Marktpfade und `monate` Monate. Die Treiber stammen aus je einem Lauf je Annahme gegen die Basis.
 * Hash-neutral: `s` bleibt unverändert (Test mit `spielstandHash`).
 */
export function stresstest(
  s: Spielstand,
  welt: Welt | null,
  annahmen: readonly StressAnnahme[],
  pfade: number = pw('stress.pfade'),
  monate: number = pw('stress.monate'),
): StressErgebnis {
  return zuEnde(stresstestGen(s, welt, annahmen, pfade, monate));
}

/**
 * Dasselbe in Abschnitten für die Oberfläche: nach jedem Monat darf `takt.pause` den Hauptthread abgeben. Das Ergebnis ist
 * bitgleich zu `stresstest`; nach einem Abbruch ist es `null`.
 */
export async function stresstestInAbschnitten(
  s: Spielstand,
  welt: Welt | null,
  annahmen: readonly StressAnnahme[],
  takt: Rechentakt,
  pfade: number = pw('stress.pfade'),
  monate: number = pw('stress.monate'),
): Promise<StressErgebnis | null> {
  const gesamt = stressLaeufe(annahmen, pfade);
  const g = stresstestGen(s, welt, annahmen, pfade, monate);
  let fertig = 0;
  if (takt.abbruch?.aborted) return null;
  let r = g.next();
  while (!r.done) {
    if (r.value === 'PFAD') {
      fertig += 1;
      takt.fortschritt?.(fertig, gesamt);
    }
    const warten = takt.pause();
    if (warten) await warten;
    if (takt.abbruch?.aborted) return null;
    r = g.next();
  }
  return r.value;
}

/** Voreinstellungen aus `03` S-32 als Annahmen; die Stärken stehen in der Registry (`stress.voreinstellung.*`). */
export function stressVoreinstellungen(s: Pick<Spielstand, 'uhr' | 'objekte'>): StressAnnahme[] {
  const ab = plusMonate(s.uhr.monat, 1);
  const n = Object.keys(s.objekte).length;
  return [
    {
      id: 'ZINS',
      titel: 'Zins plus 2 Prozentpunkte',
      overrides: schockOverrides(
        'ZINSSCHOCK',
        ab,
        makroParameter().regime.schock,
        pw('stress.voreinstellung.zinsBp'),
      ),
    },
    {
      id: 'LEERSTAND',
      titel: 'Leerstand in einem Fünftel der Einheiten',
      overrides: [],
      mietausfallBp: pw('stress.voreinstellung.leerstandAnteilBp'),
      mietausfallMonate: pw('stress.voreinstellung.leerstandMonate'),
    },
    {
      id: 'MIETAUSFALL',
      titel: 'Ausfall eines Kostenträgers',
      overrides: [],
      mietausfallBp: pw('stress.voreinstellung.mietausfallBp'),
      mietausfallMonate: pw('stress.voreinstellung.mietausfallMonate'),
    },
    {
      id: 'SONDERUMLAGE',
      titel: 'Sonderumlage',
      overrides: [],
      sonderlastCent: pw('stress.voreinstellung.sonderumlageJeObjektCent') * n,
    },
    {
      id: 'WERT',
      titel: 'Wert minus 15 Prozent',
      overrides: [],
      wertSchockBp: pw('stress.voreinstellung.wertBp'),
    },
    {
      id: 'HEIZUNG',
      titel: 'Heizungspflicht',
      overrides: [],
      sonderlastCent: pw('stress.voreinstellung.heizungJeObjektCent') * n,
    },
  ];
}
