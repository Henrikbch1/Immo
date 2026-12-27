/**
 * Energieausweis eines Gebäudes, abgeleitet aus Baujahr und Heizung. Er steht auf denselben CO₂-Archetypen wie die Aufteilung der
 * CO₂-Kosten in der Nebenkostenabrechnung, beide passen also zusammen. Kein eigener Zustand: Derselbe Schlüssel ergibt vor und
 * nach dem Kauf denselben Ausweis.
 */
import type { Angebot } from '../angebote/typen.ts';
import { einheitenVon, istAlleineigentum } from '../bestand/select.ts';
import { archetypKgx10 } from '../betriebskosten/co2.ts';
import { heizungstraeger } from '../gebaeude/bauteile.ts';
import { gebaeudeOrNull, projekteVonObjekt } from '../gebaeude/select.ts';
import type { Heizungstraeger } from '../gebaeude/typen.ts';
import { jahrVon, type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

const EINS = 10_000;

export const ENERGIEKLASSEN = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export type Energieklasse = (typeof ENERGIEKLASSEN)[number];
export type AusweisArt = 'VERBRAUCH' | 'BEDARF';

export interface Energieausweis {
  art: AusweisArt;
  /** Endenergie in kWh je m² Gebäudenutzfläche und Jahr. */
  kennwert: number;
  klasse: Energieklasse;
  traeger: Heizungstraeger;
  baujahr: number;
  ausgestellt: MonthIndex;
  /** Letzter Monat, in dem der Ausweis gilt. */
  gueltigBis: MonthIndex;
}

/** Obergrenze einer Klasse in kWh; `null` bei H, die nach oben offen ist. */
export function klassenGrenze(k: Energieklasse): number | null {
  return k === 'H' ? null : pw(`energie.klasse.${k}`);
}

export function energieklasse(kennwert: number): Energieklasse {
  return ENERGIEKLASSEN.find((k) => kennwert <= (klassenGrenze(k) ?? kennwert)) as Energieklasse;
}

/** Typischer Kennwert nach Baujahr und Heizung, vor der Streuung des einzelnen Hauses. */
export function typischerKennwert(baujahr: number, traeger: Heizungstraeger): number {
  const altbau = baujahr < pw('opex.co2.archetyp.grenze.1');
  const grammJeKwh = pw(altbau ? 'energie.emission.oel' : 'energie.emission.gas');
  // Zehntel kg je m² Wohnfläche, geteilt durch Gramm je kWh, bezogen auf die größere Nutzfläche.
  const kwh = (archetypKgx10(baujahr).kgx10 * 100 * 100) / (grammJeKwh * pw('energie.nutzflaeche.faktor'));
  return traeger === 'WP' ? (kwh * 100) / pw('energie.waermepumpe.arbeitszahl') : kwh;
}

export function ausweisFuer(a: {
  seed: string;
  /** Angebot, aus dem das Haus kommt; bei geerbten Objekten das Objekt. */
  schluessel: string;
  baujahr: number;
  traeger: Heizungstraeger;
  /** Zahl der Wohnungen im Haus, wenn bekannt. */
  wohnungen?: number;
  heute: MonthIndex;
  /** Letzter Heizungstausch: Danach gibt es einen neuen Ausweis. */
  heizungNeu?: MonthIndex;
}): Energieausweis {
  const z = strom(a.seed, 'BUILDING', 'energieausweis', a.schluessel);
  const gueltig = pw('energie.ausweis.gueltigMonate');
  const streuung = pw('energie.ausweis.streuung');
  const faktorBp = EINS + z.ganz(-streuung, streuung, 0);
  const kennwert = Math.max(1, Math.round((typischerKennwert(a.baujahr, a.traeger) * faktorBp) / EINS));
  // Läuft der Ausweis ab, lässt die Verwaltung einen neuen ausstellen: Es gibt immer einen gültigen, höchstens zehn Jahre alt.
  const takt = a.heizungNeu ?? z.ganz(0, gueltig - 1, 1);
  const ausgestellt = plusMonate(a.heute, -((((a.heute - takt) % gueltig) + gueltig) % gueltig));
  const bedarf =
    jahrVon(ausgestellt) < pw('energie.regelNeu.jahr') &&
    a.baujahr < pw('energie.ausweis.bedarf.baujahr') &&
    a.wohnungen !== undefined &&
    a.wohnungen < pw('energie.ausweis.bedarf.wohnungen');
  return {
    art: bedarf ? 'BEDARF' : 'VERBRAUCH',
    kennwert,
    klasse: energieklasse(kennwert),
    traeger: a.traeger,
    baujahr: a.baujahr,
    ausgestellt,
    gueltigBis: plusMonate(ausgestellt, gueltig - 1),
  };
}

/** In manchen Inseraten fehlen die Angaben. Spätestens bei der Besichtigung muss der Ausweis vorliegen (§ 80 GModG). */
export function fehltImInserat(seed: string, schluessel: string): boolean {
  return (
    strom(seed, 'BUILDING', 'energieausweis', schluessel).ganz(0, EINS - 1, 2) <
    pw('energie.ausweis.fehltImInserat')
  );
}

/** Ausweis zu einem Angebot. Er liest nur, was im Inserat steht oder auf dem Ausweis stehen muss. */
export function ausweisVomAngebot(s: Spielstand, angebotId: string): Energieausweis | null {
  const a: Angebot | undefined = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) return null;
  return ausweisFuer({
    seed: s.meta.seed,
    schluessel: a.id,
    baujahr: a.expose.baujahr,
    traeger: heizungstraeger(s.meta.seed, a.id, a.expose.baujahr),
    ...(a.expose.einheiten ? { wohnungen: a.expose.einheiten.length } : {}),
    heute: s.uhr.monat,
  });
}

/** Ausweis eines Objekts im Bestand; `null`, solange es dir noch nicht gehört. */
export function ausweisVomObjekt(s: Spielstand, objektId: string): Energieausweis | null {
  const o = s.objekte[objektId];
  const g = gebaeudeOrNull(s, objektId);
  if (!o || !g) return null;
  const schluessel = o.angebotId || o.id;
  const tausch = projekteVonObjekt(s, objektId)
    .filter((p) => p.bauteil === 'HEIZUNG' && p.status === 'ABGENOMMEN')
    .map((p) => p.abnahmeMonat)
    .filter((m) => m !== undefined)
    .at(-1);
  return ausweisFuer({
    seed: s.meta.seed,
    schluessel,
    baujahr: g.baujahr,
    traeger: g.heizung.traeger,
    ...(istAlleineigentum(o) ? { wohnungen: einheitenVon(s, objektId).length } : {}),
    heute: s.uhr.monat,
    ...(tausch === undefined ? {} : { heizungNeu: tausch }),
  });
}

/** Endenergie einer Wohnung im Jahr: Kennwert mal Nutzfläche, die Wohnfläche ist kleiner. */
export function energieJeJahrKwh(kennwert: number, flaecheM2x100: number): number {
  return Math.round((kennwert * flaecheM2x100 * pw('energie.nutzflaeche.faktor')) / EINS);
}
