/**
 * Vorbelegung des Kalkulators aus einem Spielobjekt (Z6 T8, INV-09): nur `AngebotSicht`, nie `wahr`.
 * Je Merkmal gilt das beste Wissen (geprüft vor Spanne vor Angabe, `besteSchaetzung`). Jedes vorbelegte Feld trägt
 * seine Herkunft als Text. Das Exposé nennt kein Hausgeld: Bis du es in den Unterlagen gelesen hast, gilt der Richtwert je m² (GESCHÄTZT).
 * Bei Maklerangeboten zählt die Provision mit, die du als Käufer trägst.
 */
import {
  type AngebotSicht,
  type Annahmen,
  BEISPIELOBJEKT,
  BUNDESLAND,
  besteSchaetzung,
  cents,
  hausgeldRichtwert,
  jahrVon,
  type KalkulationsEingabe,
  type Merkmal,
  type MonthIndex,
  maklerSatzKaeufer,
  monatVon,
  type RegionStatisch,
  type Wissensstand,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { BEISPIEL_EINGABE, eingabeAusObjekt, euroText, type KalkulatorEingabe } from './ansicht.ts';

export type Herkunft = Partial<Record<keyof KalkulatorEingabe, string>>;

export interface Vorbelegung {
  eingabe: KalkulatorEingabe;
  herkunft: Herkunft;
}

const QUELLE_TEXT = {
  UNTERLAGE: 'Unterlagen',
  GUTACHTEN: 'Gutachten',
  BESICHTIGUNG: 'Besichtigung',
  BANK: 'Bank',
} as const;
const BASIS_TEXT = {
  REGION: 'Region',
  TYP: 'Objekttyp',
  BESICHTIGUNG: 'Besichtigung',
  UNTERLAGEN: 'Unterlagen',
} as const;
const ANGABE_TEXT = {
  EXPOSE: 'aus Exposé',
  VERKAEUFER: 'Angabe des Verkäufers',
  MAKLER: 'Angabe des Maklers',
  MIETER: 'Angabe des Mieters',
} as const;

const HAUSGELD_TEXT = 'Richtwert nach Fläche, das Exposé nennt kein Hausgeld';

function monatsText(m: MonthIndex): string {
  return `${String(monatVon(m)).padStart(2, '0')}/${jahrVon(m)}`;
}

/** Herkunftstext eines Wissensstands; `fmt` formatiert Spannengrenzen. */
export function herkunftText(w: Wissensstand, fmt: (n: number) => string): string {
  switch (w.stufe) {
    case 'UNBEKANNT':
      return 'Annahme';
    case 'ANGABE':
      return ANGABE_TEXT[w.quelle];
    case 'SCHAETZUNG':
      return `Spanne aus ${BASIS_TEXT[w.basis]}, Mitte (${fmt(w.spanne[0])} bis ${fmt(w.spanne[1])})`;
    case 'GEPRUEFT':
      return `geprüft, ${QUELLE_TEXT[w.quelle]} ${monatsText(w.monat)}`;
    case 'AMTLICH':
      return 'amtlich belegt';
  }
}

function wert(sicht: AngebotSicht, m: Merkmal, rueck: number): number {
  return besteSchaetzung(sicht, m)?.wert ?? rueck;
}

/** Hausgeld und dein Anteil daran: gelesen vor eigener Annahme vor Richtwert. */
function hausgeldAusSicht(sicht: AngebotSicht, flaecheM2: number, annahmen?: Annahmen) {
  // Z25: Was du im Wirtschaftsplan angestrichen hast, schlägt jede Annahme.
  if (sicht.hausgeld) return sicht.hausgeld;
  const richtwert = hausgeldRichtwert(flaecheM2 * 100);
  // Z20: eigene Annahme aus dem Kauf-Review, je m² auf die Fläche dieses Angebots gerechnet.
  const nuJeM2 = annahmen?.nichtUmlagefJeM2Cent;
  if (nuJeM2 === undefined) return richtwert;
  const eigenCent = cents(Math.round(nuJeM2 * flaecheM2));
  // Dein Anteil kann nicht größer sein als das ganze Hausgeld, sonst ließe sich nichts rechnen.
  return { eigenCent, gesamtCent: cents(Math.max(eigenCent, richtwert.gesamtCent)) };
}

/**
 * Was du über das Objekt weißt, als Rechenvorgabe ohne deine Finanzierung (Eigenkapital, Zins und Tilgung sind die des
 * Beispiels). Grundlage für das Formular und für die Marktliste, damit beide gleich rechnen.
 */
export function objektAusSicht(
  sicht: AngebotSicht,
  region: RegionStatisch | undefined,
  annahmen?: Annahmen,
): KalkulationsEingabe {
  const flaeche = wert(sicht, 'WOHNFLAECHE', sicht.expose.flaecheM2x100) / 100;
  const hausgeld = hausgeldAusSicht(sicht, flaeche, annahmen);
  return {
    ...BEISPIELOBJEKT,
    kaufpreis: sicht.preisCent,
    flaeche,
    mieteMonat: cents(wert(sicht, 'IST_MIETE', sicht.expose.istMieteCent)),
    hausgeldMonat: hausgeld.gesamtCent,
    hausgeldNichtUmlagefaehigMonat: hausgeld.eigenCent,
    baujahr: sicht.expose.baujahr,
    bundesland: region ? BUNDESLAND[region.land] : BEISPIELOBJEKT.bundesland,
    maklerSatz: maklerSatzKaeufer(sicht),
  };
}

/** Formularstand und Herkunft je Feld für ein Angebot aus der Spielersicht. */
export function vorbelegungAusSicht(
  sicht: AngebotSicht,
  region: RegionStatisch | undefined,
  annahmen?: Annahmen,
): Vorbelegung {
  const objekt = objektAusSicht(sicht, region, annahmen);
  const eingabe: KalkulatorEingabe = {
    ...eingabeAusObjekt(objekt),
    zins: BEISPIEL_EINGABE.zins,
    tilgung: BEISPIEL_EINGABE.tilgung,
  };
  const makler = objekt.maklerSatz ?? null;
  const nuJeM2 = annahmen?.nichtUmlagefJeM2Cent;
  const gelesen = sicht.hausgeld;
  const laut = sicht.objektart === 'MFH' ? 'laut Kostenaufstellung' : 'laut Wirtschaftsplan';
  const herkunft: Herkunft = {
    kaufpreis: 'Angebotspreis',
    flaeche: herkunftText(sicht.wissen.WOHNFLAECHE, (n) => `${formatZahl(n / 100, 0)} m²`),
    miete: herkunftText(sicht.wissen.IST_MIETE, (n) => `${euroText(n)} €`),
    baujahr: 'aus Exposé',
    land: region ? `aus der Region ${region.name}` : 'Annahme',
    hausgeld: gelesen ? laut : HAUSGELD_TEXT,
    nichtUmlagefaehig: gelesen
      ? laut
      : nuJeM2 === undefined
        ? HAUSGELD_TEXT
        : 'deine Annahme aus dem Kauf-Review',
    ...(makler === null ? {} : { maklerSatz: 'wie im Angebot' }),
    eigenkapital: 'Annahme',
    tilgung: 'Annahme',
  };
  return { eingabe, herkunft };
}
