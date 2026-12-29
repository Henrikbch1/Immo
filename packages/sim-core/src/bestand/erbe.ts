/**
 * Geerbte Wohnung im Startbestand (Startprofil S5, 01 §5.2 „Mit Bestand“): eine vermietete, schuldenfreie Eigentumswohnung in
 * der Startregion. Fläche, Lage, Baujahr, Miete und Hausgeld zieht derselbe Generator wie am Markt (Strom `OFFER_TRUTH`,
 * eigener Schlüssel), Mieter und Vertrag entstehen wie beim Kauf (`uebernahmeAnlegen`). Verdeckte Mängel hat sie keine: sie
 * war in der Familie (DESIGN, LR-90).
 *
 * Steuerlich zählt der Erblasser: seine Anschaffungskosten sind die Bemessungsgrundlage der AfA (§ 11d Abs. 1 EStDV) und sein
 * Kaufdatum die Anschaffung nach § 23 Abs. 1 Satz 3 EStG. Vereinfachungen: Kaufnebenkosten des Erblassers fehlen (AfA eher zu
 * niedrig), die AfA läuft ab Spielstart; Erbschaftsteuer rechnet das Spiel nicht.
 */

import { ziehWahrheit } from '../angebote/logik.ts';
import { angebotParameter } from '../angebote/parameter.ts';
import type { Angebot } from '../angebote/typen.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import { gebaeudeErzeugen } from '../gebaeude/bauteile.ts';
import type { Gebaeude } from '../gebaeude/typen.ts';
import { anteil, bp, cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { RegionZustand } from '../region/typen.ts';
import { type Uebernahme, uebernahmeAnlegen } from '../vermietung/uebernahme.ts';
import { wegErzeugen } from '../weg/hausgeld.ts';
import type { Weg } from '../weg/typen.ts';
import type { RegionStatisch } from '../welt/typen.ts';
import type { Objekt } from './typen.ts';

const MONATE = 12;

/** Kein Kauf im Spiel: `dealId` des geerbten Objekts. Es gibt keinen Eintrag in `deals`. */
export const ERBE_DEAL_ID = 'ERBE';

export interface Erbe {
  /** Trägt die Wahrheit der Wohnung wie bei jedem Objekt; steht nie am Markt (`ZURUECKGEZOGEN`). */
  angebot: Angebot;
  objekt: Objekt;
  uebernahme: Uebernahme;
  weg: Weg;
  gebaeude: Gebaeude;
}

export function erbeAnlegen(a: {
  seed: string;
  statisch: RegionStatisch;
  region: RegionZustand;
  monat: MonthIndex;
}): Erbe {
  const rng = (name: Parameters<typeof strom>[1], ...k: Array<string | number>) => strom(a.seed, name, ...k);
  const pb = bewertungParameter();
  const id = `A-${a.statisch.id}-${a.monat}-ERBE`;
  const objektId = 'O1';
  const anschaffung = plusMonate(a.monat, -pw('spieler.S5.erbe.anschaffungJahre') * MONATE);
  const gezogen = ziehWahrheit(id, a.statisch, a.region, rng, angebotParameter(), pb);
  // Der Erblasser konnte nur kaufen, was schon stand.
  const wahr = { ...gezogen, baujahr: Math.min(gezogen.baujahr, jahrVon(anschaffung)), maengel: [] };
  const wert = wertKern(a.statisch, a.region, wahr, pb);
  const angebot: Angebot = {
    id,
    regionId: a.statisch.id,
    objektart: 'ETW',
    kanal: 'OFFMARKET',
    eingestellt: a.monat,
    preisCent: wert,
    preisschritt: 0,
    wahr,
    expose: {
      flaecheM2x100: wahr.flaecheM2x100,
      istMieteCent: wahr.istMieteCent,
      baujahr: wahr.baujahr,
      textBausteine: [],
    },
    verkaeufer: { motiv: 'ERBE', aufschlagBp: bp(0) },
    status: 'ZURUECKGEZOGEN',
  };
  const objekt: Objekt = {
    id: objektId,
    dealId: ERBE_DEAL_ID,
    angebotId: id,
    regionId: a.statisch.id,
    kaufpreisCent: anteil(wert, bp(pw('spieler.S5.erbe.preisfaktor'))),
    knkCent: cents(0),
    nlw: a.monat,
    darlehenIds: [],
    erbe: { anschaffung, wertCent: wert },
  };
  return {
    angebot,
    objekt,
    uebernahme: uebernahmeAnlegen({ seed: a.seed, objekt, angebot, mvNr: 1, ohneAngebot: true }),
    // WEG und Gebäude legen ihre Engines sonst im ersten Monat an; hier sofort, damit die Seiten von Anfang an stimmen.
    weg: wegErzeugen(objektId, wahr.hausgeldCent, rng),
    gebaeude: gebaeudeErzeugen({
      objektId,
      baujahr: wahr.baujahr,
      zustand: wahr.zustand,
      flaecheM2x100: wahr.flaecheM2x100,
      monat: a.monat,
      rng,
      alleineigentum: false,
    }),
  };
}
