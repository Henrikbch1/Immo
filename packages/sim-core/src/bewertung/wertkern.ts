/**
 * Wertkern (02 §2.16): die einzige Wertfunktion. Fair-Preis der Angebote, später Marktwert, Beleihung und
 * Verkaufsnachfrage leiten daraus ab (INV-17). Erwartungswert, keine Zufallsziehung; gerundet wird nur das Ergebnis.
 *
 *   W_vergleich = Fläche × Preis je m²(t) × f_mikro × f_alter
 *   W_ertrag    = Marktmiete × 12 × (1 − Bewirtschaftung) ÷ Liegenschaftszins(Lageklasse)
 *   Wert        = ω·W_vergleich + (1 − ω)·W_ertrag − Stau(Zustand) − Σ Mängel,  mindestens Untergrenze × W_vergleich
 *
 * Vereinfachungen v1: Liegenschaftszins ohne Zinskopplung (bauzins10, Phase kommen in P5); Stau je Zustand statt je
 * Bauteil (02 §2.11); keine Regulierungslasten (02 §2.14).
 */

import { type AngebotWahrheit, wahrheitArt } from '../angebote/typen.ts';
import { abgeleitet, aus, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { ParameterId } from '../parameter/parameter.ts';
import type { RegionZustand } from '../region/typen.ts';
import type { RegionStatisch } from '../welt/typen.ts';
import { type BewertungParameter, baujahrklasse, bewertungParameter } from './parameter.ts';

const EINS = 10_000;
const MONATE = 12;
const M2X100 = 100;

interface WertTeile {
  flaecheM2: number;
  preisJeM2Cent: number;
  alterId: ParameterId;
  alterBp: number;
  /** Gewicht des Vergleichswerts und Preisfaktor der Objektart (ETW: ω ETW, Faktor 10 000). */
  omegaId: ParameterId;
  omegaBp: number;
  preisfaktorBp: number;
  vergleich: number;
  vergleichGewichtet: number;
  reinertragJahr: number;
  lzId: ParameterId;
  lzBp: number;
  ertrag: number;
  ertragGewichtet: number;
  stauId: ParameterId;
  stau: number;
  maengel: number;
  roh: number;
  untergrenze: number;
}

function teile(
  statisch: RegionStatisch,
  region: RegionZustand,
  wahr: AngebotWahrheit,
  p: BewertungParameter,
): WertTeile {
  const flaecheM2 = wahr.flaecheM2x100 / M2X100;
  const preisJeM2Cent = (statisch.etwPreisCentJeM2.wert * region.preisIdx) / EINS;
  const bjk = baujahrklasse(wahr.baujahr, p);
  const alterBp = p.alterBp[bjk];
  const mfh = wahrheitArt(wahr) === 'MFH';
  // MFH: Preis je m² gegenüber der ETW der Region mit `val.vergleich.mfhFaktor` (Z14, GESCHÄTZT).
  const preisfaktorBp = mfh ? p.mfhPreisfaktorBp : EINS;
  const vergleichEtw = (flaecheM2 * preisJeM2Cent * wahr.mikrolageBp * alterBp) / (EINS * EINS);
  // Für eine ETW bleibt die Rechnung bitgleich zu Z13.
  const vergleich = mfh ? (vergleichEtw * preisfaktorBp) / EINS : vergleichEtw;
  const reinertragJahr = (wahr.marktmieteCent * MONATE * (EINS - p.bewirtschaftungBp)) / EINS;
  const lzBp = p.liegenschaftszinsBp[statisch.lageklasse];
  const ertrag = (reinertragJahr * EINS) / lzBp;
  const stau = flaecheM2 * p.stauCentJeM2[wahr.zustand];
  let maengel = 0;
  for (const m of wahr.maengel) maengel += m.kostenCent;
  const omegaBp = mfh ? p.omegaMfhBp : p.omegaBp;
  const vergleichGewichtet = (vergleich * omegaBp) / EINS;
  const ertragGewichtet = (ertrag * (EINS - omegaBp)) / EINS;
  // Gleiche Reihenfolge wie die Summe in `erklaereWertKern`, damit beide bitgleich runden.
  const roh = vergleichGewichtet + ertragGewichtet - stau - maengel;
  return {
    flaecheM2,
    preisJeM2Cent,
    alterId: `val.alter.${bjk}`,
    alterBp,
    omegaId: mfh ? 'val.omega.MFH' : 'val.omega.ETW',
    omegaBp,
    preisfaktorBp,
    vergleich,
    vergleichGewichtet,
    reinertragJahr,
    lzId: `val.liegenschaftszins.${statisch.lageklasse}`,
    lzBp,
    ertrag,
    ertragGewichtet,
    stauId: `val.stau.${wahr.zustand}`,
    stau,
    maengel,
    roh,
    untergrenze: (vergleich * p.untergrenzeBp) / EINS,
  };
}

/** Wahrer Wert eines ETW-Objekts im aktuellen Regionszustand (Cent). */
export function wertKern(
  statisch: RegionStatisch,
  region: RegionZustand,
  wahr: AngebotWahrheit,
  p: BewertungParameter = bewertungParameter(),
): Cents {
  const t = teile(statisch, region, wahr, p);
  return cents(roundHalfAwayFromZero(Math.max(t.roh, t.untergrenze)));
}

/**
 * Nachhaltiger Ertragswert allein (ohne Vergleichswert), abzüglich Stau und Mängel: die konservative Seite der Beleihungssicht
 * (`min(Marktwert, Ertragswert)`, 02 §2.16). Ableitung aus denselben Teilen wie `wertKern` (INV-17).
 */
export function ertragswertKern(
  statisch: RegionStatisch,
  region: RegionZustand,
  wahr: AngebotWahrheit,
  p: BewertungParameter = bewertungParameter(),
): Cents {
  const t = teile(statisch, region, wahr, p);
  return cents(roundHalfAwayFromZero(Math.max(t.ertrag - t.stau - t.maengel, t.untergrenze)));
}

function mitParameter(posten: Posten, id: ParameterId): Posten {
  return { ...posten, parameter: id };
}

/** Rechenweg des Wertkerns (explain); `wert` ist identisch mit `wertKern`. Nur für Kern und Tests, enthält Wahrheit. */
export function erklaereWertKern(
  statisch: RegionStatisch,
  region: RegionZustand,
  wahr: AngebotWahrheit,
  p: BewertungParameter = bewertungParameter(),
): Kennzahl {
  const t = teile(statisch, region, wahr, p);
  const kVergleich = abgeleitet({
    schluessel: 'bewertung.vergleichswert',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'produkt',
    herleitung: [
      eingabe('flaeche', t.flaecheM2, 'M2'),
      eingabe('preisJeM2', t.preisJeM2Cent, 'EUR_JE_M2'),
      eingabe('mikrolage', wahr.mikrolageBp, 'BP'),
      mitParameter(eingabe('alterfaktor', t.alterBp, 'BP'), t.alterId),
      ...(t.preisfaktorBp === EINS
        ? []
        : [mitParameter(eingabe('objektartfaktor', t.preisfaktorBp, 'BP'), 'val.vergleich.mfhFaktor')]),
    ],
  });
  const kReinertrag = abgeleitet({
    schluessel: 'bewertung.reinertragJahr',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    herleitung: [
      eingabe('marktmieteMonat', wahr.marktmieteCent, 'EUR'),
      eingabe('monate', MONATE, 'ANZAHL'),
      mitParameter(eingabe('nachBewirtschaftung', EINS - p.bewirtschaftungBp, 'BP'), 'val.bewirtschaftung'),
    ],
  });
  const kErtrag = abgeleitet({
    schluessel: 'bewertung.ertragswert',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'quotient',
    herleitung: [
      aus(kReinertrag),
      mitParameter(eingabe('liegenschaftszins', t.lzBp / EINS, 'FAKTOR', '÷'), t.lzId),
    ],
    aus: [kReinertrag],
  });
  const herleitung: Posten[] = [
    mitParameter(eingabe('vergleichswertGewichtet', t.vergleichGewichtet, 'EUR'), t.omegaId),
    mitParameter(eingabe('ertragswertGewichtet', t.ertragGewichtet, 'EUR'), t.omegaId),
    mitParameter(eingabe('stau', t.stau, 'EUR', '−'), t.stauId),
    eingabe('maengel', t.maengel, 'EUR', '−'),
  ];
  if (t.untergrenze > t.roh) herleitung.push(eingabe('anhebungUntergrenze', t.untergrenze - t.roh, 'EUR'));
  const k = abgeleitet({
    schluessel: 'bewertung.wertKern',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    rundung: 'cent',
    herleitung,
    aus: [kVergleich, kErtrag],
    vereinfachungen: ['bewertung.v1.ohneZinskopplung', 'bewertung.v1.stauJeZustand'],
  });
  const geschaetzt =
    statisch.etwPreisCentJeM2.status === 'GESCHÄTZT' || statisch.mieteCentJeM2.status === 'GESCHÄTZT';
  return { ...k, enthaeltSchaetzung: k.enthaeltSchaetzung || geschaetzt };
}
