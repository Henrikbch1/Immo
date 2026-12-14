/**
 * Baut die `Welt` (statische Regionaldaten für den Kern, Z6) aus `@immo/data`: je Referenzregion Lageklasse,
 * ETW-Preis und Angebotsmiete je m². Fehlende Werte über die Schätzkaskade (02 §2.2, 05 §3):
 * Wert der Gemeinde → Kreis × Strukturfaktor → Bund × Faktor der Lageklasse, geschätzt mit Status GESCHÄTZT.
 */

import {
  type Marktwert,
  malFaktorBp,
  marktwerte,
  mietrechtFuerGemeinde,
  type Referenzregion,
  referenzregionen,
} from '@immo/data';
import {
  baueWelt,
  type Lageklasse,
  type Mietpreisbremse,
  type ParameterId,
  pw,
  type RegionStatisch,
  type Welt,
  type WeltWert,
} from '@immo/sim-core';
import { statusAusDaten } from '../regionen/land.ts';
import { katalogDerApp } from './ereigniskatalog.ts';
import { marktreihenFuerKern } from './marktreihen.ts';
import { bundesregelnAusDaten, gemeindeArsFuerRegel, regionaleRegelnAusDaten } from './regeln.ts';

type Kennzahl = Marktwert['kennzahl'];

/** Parameter-Ids der untersten Kaskadenstufe je Kennzahl. */
const BUND: Record<Kennzahl, ParameterId> = {
  etwKaufpreis: 'welt.bund.etwPreisJeM2',
  angebotsmiete: 'welt.bund.mieteJeM2',
};
const FAKTOR: Record<Kennzahl, Record<Lageklasse, ParameterId>> = {
  etwKaufpreis: {
    A: 'welt.lagefaktor.preis.A',
    B: 'welt.lagefaktor.preis.B',
    C: 'welt.lagefaktor.preis.C',
    D: 'welt.lagefaktor.preis.D',
  },
  angebotsmiete: {
    A: 'welt.lagefaktor.miete.A',
    B: 'welt.lagefaktor.miete.B',
    C: 'welt.lagefaktor.miete.C',
    D: 'welt.lagefaktor.miete.D',
  },
};

/** Kreiswert mit Strukturfaktor (Basispunkte, 10.000 = 1); Herkunft als Quellen- und Parameter-Id. */
export interface KreisWert {
  wert: number;
  faktorBp: number;
  quelle: string;
}

export interface KaskadenEingabe {
  kennzahl: Kennzahl;
  lageklasse: Lageklasse;
  /** Gemessener Wert der Region (Gemeinde oder kreisfreie Stadt). */
  gemeinde?: Marktwert;
  /** Kreiswert × Strukturfaktor. Für die Referenzregionen liegen noch keine Kreiswerte vor (LR-63). */
  kreis?: KreisWert;
}

/** Schätzkaskade für eine Kennzahl; liefert immer einen Wert, im schlechtesten Fall Bund × Lagefaktor. */
export function kaskade(e: KaskadenEingabe): WeltWert {
  if (e.gemeinde) {
    return {
      wert: e.gemeinde.wert,
      status: statusAusDaten(e.gemeinde.status),
      stufe: 'GEMEINDE',
      quelle: e.gemeinde.quelleId,
    };
  }
  if (e.kreis) {
    return {
      wert: malFaktorBp(e.kreis.wert, e.kreis.faktorBp),
      status: 'GESCHÄTZT',
      stufe: 'KREIS',
      quelle: e.kreis.quelle,
    };
  }
  const bund = BUND[e.kennzahl];
  const faktor = FAKTOR[e.kennzahl][e.lageklasse];
  return {
    wert: malFaktorBp(pw(bund), pw(faktor)),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: `${bund} × ${faktor}`,
  };
}

/**
 * Lageklasse der Referenzregion als A bis D. Bei Zwischenstufen wie „A/B“ gilt die erste (bessere) Klasse;
 * das ist eine Spielentscheidung (DESIGN), die Zuordnung selbst ist ein Vorschlag aus Plan 09 §6.
 */
export function lageklasseVon(text: string): Lageklasse {
  const k = text.trim().charAt(0);
  if (k === 'A' || k === 'B' || k === 'C' || k === 'D') return k;
  throw new RangeError(`Lageklasse unbekannt: ${text}`);
}

function marktwert(regionId: string, kennzahl: Kennzahl, werte: readonly Marktwert[]): Marktwert | undefined {
  return werte.find((m) => m.regionId === regionId && m.kennzahl === kennzahl);
}

/** Stichtag der Mietrechtsregeln in der Welt (Datenstand der Regeln, ISO-Datum). */
export const MIETRECHT_STICHTAG = '2026-12-01';

/** Mietpreisbremse am Ort der Referenzregion (erstes Gebiet) aus den erfassten Regeln von `@immo/data`. */
export function mietpreisbremseAus(ars: string, stichtag = MIETRECHT_STICHTAG): Mietpreisbremse {
  const lage = mietrechtFuerGemeinde(gemeindeArsFuerRegel(ars), stichtag).mietpreisbremse;
  return {
    abdeckung: lage.abdeckung,
    gilt: lage.gilt,
    stand: stichtag,
    ...(lage.gilt && 'rechtsgrundlage' in lage.regel ? { rechtsgrundlage: lage.regel.rechtsgrundlage } : {}),
  };
}

export function regionStatischAus(
  r: Referenzregion,
  werte: readonly Marktwert[] = marktwerte,
): RegionStatisch {
  const erstes = r.gebiete[0];
  if (!erstes) throw new RangeError(`Referenzregion ${r.id} ohne Gebiet`);
  const lageklasse = lageklasseVon(r.lageklasse);
  const wert = (kennzahl: Kennzahl): WeltWert => {
    const gemeinde = marktwert(r.id, kennzahl, werte);
    return kaskade({ kennzahl, lageklasse, ...(gemeinde ? { gemeinde } : {}) });
  };
  return {
    id: r.id,
    ars: erstes.ars,
    name: r.name,
    land: r.land,
    lageklasse,
    etwPreisCentJeM2: wert('etwKaufpreis'),
    mieteCentJeM2: wert('angebotsmiete'),
    mietpreisbremse: mietpreisbremseAus(erstes.ars),
  };
}

/** Welt aus allen Referenzregionen. */
export function baueWeltAusDaten(
  regionen: readonly Referenzregion[] = referenzregionen,
  werte: readonly Marktwert[] = marktwerte,
): Welt {
  return baueWelt(
    regionen.map((r) => regionStatischAus(r, werte)),
    {
      regeln: regionaleRegelnAusDaten(),
      bundesregeln: bundesregelnAusDaten(),
      ereignisse: [...katalogDerApp()],
    },
  );
}

let welt: Welt | null = null;

/**
 * Die Welt der App (einmal gebaut, danach aus dem Speicher). Z19: mit den Marktreihen für historische Szenarien; sie
 * stehen nicht im Welt-Hash, freie Spiele bleiben unverändert.
 */
export function weltDerApp(): Welt {
  if (!welt) {
    const basis = baueWeltAusDaten();
    const reihen = marktreihenFuerKern();
    welt = reihen ? { ...basis, marktreihen: reihen } : basis;
  }
  return welt;
}
