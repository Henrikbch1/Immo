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
  type Merkmal,
  type MonthIndex,
  maklerSatzKaeufer,
  monatVon,
  type RegionStatisch,
  type Wissensstand,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import {
  BEISPIEL_EINGABE,
  eingabeAusObjekt,
  euroText,
  type KalkulatorEingabe,
  prozentText,
} from './ansicht.ts';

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

/** Formularstand und Herkunft je Feld für ein Angebot aus der Spielersicht. */
export function vorbelegungAusSicht(
  sicht: AngebotSicht,
  region: RegionStatisch | undefined,
  annahmen?: Annahmen,
): Vorbelegung {
  const flaecheM2 = wert(sicht, 'WOHNFLAECHE', sicht.expose.flaecheM2x100) / 100;
  const miete = wert(sicht, 'IST_MIETE', sicht.expose.istMieteCent);
  const eingabe: KalkulatorEingabe = {
    ...BEISPIEL_EINGABE,
    ...eingabeAusObjekt({
      ...BEISPIELOBJEKT,
      kaufpreis: sicht.preisCent,
      flaeche: flaecheM2,
      mieteMonat: cents(miete),
      baujahr: sicht.expose.baujahr,
      bundesland: region ? BUNDESLAND[region.land] : BEISPIELOBJEKT.bundesland,
    }),
    zins: BEISPIEL_EINGABE.zins,
    tilgung: BEISPIEL_EINGABE.tilgung,
  };
  const makler = maklerSatzKaeufer(sicht);
  eingabe.mitMakler = makler !== null;
  if (makler !== null) eingabe.maklerSatz = prozentText(makler);
  const richtwert = hausgeldRichtwert(flaecheM2 * 100);
  eingabe.hausgeld = euroText(richtwert.gesamtCent);
  eingabe.nichtUmlagefaehig = euroText(richtwert.eigenCent);
  // Z20: eigene Annahme aus dem Kauf-Review, je m² auf die Fläche dieses Angebots gerechnet.
  const nuJeM2 = annahmen?.nichtUmlagefJeM2Cent;
  if (nuJeM2 !== undefined) {
    const eigen = cents(Math.round(nuJeM2 * flaecheM2));
    eingabe.nichtUmlagefaehig = euroText(eigen);
    // Dein Anteil kann nicht größer sein als das ganze Hausgeld, sonst ließe sich nichts rechnen.
    if (eigen > richtwert.gesamtCent) eingabe.hausgeld = eingabe.nichtUmlagefaehig;
  }
  // Z25: Was du im Wirtschaftsplan angestrichen hast, schlägt jede Annahme.
  const gelesen = sicht.hausgeld;
  const laut = sicht.objektart === 'MFH' ? 'laut Kostenaufstellung' : 'laut Wirtschaftsplan';
  if (gelesen) {
    eingabe.hausgeld = euroText(gelesen.gesamtCent);
    eingabe.nichtUmlagefaehig = euroText(gelesen.eigenCent);
  }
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
