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
  type Spielstand,
  type Welt,
  type WeltWert,
} from '@immo/sim-core';
import { statusAusDaten } from '../regionen/land.ts';
import { katalogDerApp } from './ereigniskatalog.ts';
import { type Kennzahl, type KreisWert, kreisWertAus, lageklasseVon } from './kreiswert.ts';
import { marktreihenFuerKern } from './marktreihen.ts';
import { bundesregelnAusDaten, gemeindeArsFuerRegel, regionaleRegelnAusDaten } from './regeln.ts';

/**
 * Fassung der Marktwerte (ZL). 1: bis Z25, Köln, Düsseldorf, Münster, Bonn und Dortmund mit Neubaupreisen, die übrigen
 * Fokusregionen mit Bundeswert mal Lagefaktor. 2: alle Regionen mit Bestandswerten, meist aus dem Zensus 2022.
 * Ein Spielstand behält die Fassung, mit der er begann (`meta.weltFassung`).
 */
export type WeltFassung = 1 | 2;
export const WELT_FASSUNG: WeltFassung = 2;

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

export interface KaskadenEingabe {
  kennzahl: Kennzahl;
  lageklasse: Lageklasse;
  /** Gemessener Wert der Region (Gemeinde oder kreisfreie Stadt). */
  gemeinde?: Marktwert;
  /** Kreiswert × Strukturfaktor, aus der Bestandsmiete im Zensus 2022 (`kreisWertAus`, ZL). */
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

function marktwert(
  regionId: string,
  kennzahl: Kennzahl,
  werte: readonly Marktwert[],
  fassung: WeltFassung,
): Marktwert | undefined {
  return werte.find(
    (m) => m.regionId === regionId && m.kennzahl === kennzahl && (fassung === 1 || m.gilt === 'BESTAND'),
  );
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

/** Fokusregionen aus Z3. In Fassung 1 rechnen sie wie vor ZL, die Regionen der übrigen Länder gab es da noch nicht. */
const FOKUSLAENDER: ReadonlySet<Referenzregion['land']> = new Set(['NDS', 'NRW', 'HB']);

export function regionStatischAus(
  r: Referenzregion,
  werte: readonly Marktwert[] = marktwerte,
  fassung: WeltFassung = WELT_FASSUNG,
): RegionStatisch {
  const erstes = r.gebiete[0];
  if (!erstes) throw new RangeError(`Referenzregion ${r.id} ohne Gebiet`);
  const lageklasse = lageklasseVon(r.lageklasse);
  const wert = (kennzahl: Kennzahl): WeltWert => {
    const gemeinde = marktwert(r.id, kennzahl, werte, fassung);
    const wieFrueher = fassung === 1 && FOKUSLAENDER.has(r.land);
    const kreis = wieFrueher ? undefined : kreisWertAus(erstes.ars, kennzahl, lageklasse);
    return kaskade({ kennzahl, lageklasse, ...(gemeinde ? { gemeinde } : {}), ...(kreis ? { kreis } : {}) });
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
  fassung: WeltFassung = WELT_FASSUNG,
): Welt {
  const welt = baueWelt(
    regionen.map((r) => regionStatischAus(r, werte, fassung)),
    {
      regeln: regionaleRegelnAusDaten(),
      bundesregeln: bundesregelnAusDaten(),
      ereignisse: [...katalogDerApp()],
    },
  );
  return { ...welt, fassung };
}

const welten = new Map<WeltFassung, Welt>();
let aktiv: WeltFassung = WELT_FASSUNG;

/** Fassung eines Spielstands. Ohne Angabe ist er älter als ZL. */
export function fassungVon(stand: Pick<Spielstand, 'meta'>): WeltFassung {
  return stand.meta.weltFassung === undefined ? 1 : WELT_FASSUNG;
}

/** Die Welt zu einem Spielstand. Für das laufende Spiel genügt `weltDerApp()`. */
export function weltFuer(stand: Pick<Spielstand, 'meta'>): Welt {
  return weltInFassung(fassungVon(stand));
}

/** Die Welt für ein neues Spiel: immer die aktuelle Fassung, auch wenn gerade ein älterer Spielstand läuft. */
export function weltFuerNeuesSpiel(): Welt {
  return weltInFassung(WELT_FASSUNG);
}

/** Der Store meldet jeden geladenen oder neuen Stand, `weltDerApp()` liefert danach die passende Welt. */
export function waehleWelt(stand: Pick<Spielstand, 'meta'> | null): void {
  aktiv = stand ? fassungVon(stand) : WELT_FASSUNG;
}

/**
 * Einmal je Fassung gebaut, danach aus dem Speicher. Z19: mit den Marktreihen für historische Szenarien; sie
 * stehen nicht im Welt-Hash, freie Spiele bleiben unverändert.
 */
function weltInFassung(fassung: WeltFassung): Welt {
  let welt = welten.get(fassung);
  if (!welt) {
    const basis = baueWeltAusDaten(referenzregionen, marktwerte, fassung);
    const reihen = marktreihenFuerKern();
    welt = reihen ? { ...basis, marktreihen: reihen } : basis;
    welten.set(fassung, welt);
  }
  return welt;
}

/** Die Welt des laufenden Spiels, ohne Spiel die aktuelle Fassung. */
export function weltDerApp(): Welt {
  return weltInFassung(aktiv);
}
