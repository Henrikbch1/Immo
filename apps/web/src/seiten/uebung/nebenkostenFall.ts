/**
 * Übung „Nebenkostenabrechnung“: ein erfundener Fall mit vier Unterlagen. Ob eine Position umlagefähig ist, entscheidet die
 * Prüfkette des Kerns, dieselbe wie im Spiel. Die Beträge sind Beispielzahlen ohne Anspruch auf Marktnähe.
 */
import {
  type Cents,
  cents,
  co2Aufteilung,
  type KostenArt,
  type KostenPosition,
  type MonthIndex,
  monthIndex,
  type PruefKontext,
  pruefePosition,
  roundHalfAwayFromZero,
  STANDARD_VEREINBARUNG,
  strom,
  type UmlageErgebnis,
} from '@immo/sim-core';

export interface NkZeile {
  art: KostenArt;
  /** Kosten des ganzen Hauses laut Hausgeldabrechnung. */
  hausCent: Cents;
  /** Anteil der Wohnung nach Wohnfläche. */
  anteilCent: Cents;
  ergebnis: UmlageErgebnis;
}

export interface NkFall {
  mieter: string;
  strasse: string;
  jahr: number;
  flaecheM2x100: number;
  hausM2x100: number;
  zeilen: NkZeile[];
  /** Aus dem Bescheid der Stadt, gilt nur für deine Wohnung. */
  grundsteuerCent: Cents;
  /** Einzelabrechnung des Messdienstes für die Wohnung, mit dem CO₂-Anteil des Vermieters. */
  heizung: { gesamtCent: Cents; co2Cent: Cents; stufe: number; vermieterBp: number; vermieterCent: Cents };
  vorauszahlungMonatCent: Cents;
}

export interface NkErgebnis {
  /** Umlagefähige Positionen der Hausgeldabrechnung. */
  umlageCent: Cents;
  heizungMieterCent: Cents;
  kostenCent: Cents;
  vorausCent: Cents;
  /** Positiv: Nachzahlung des Mieters. Negativ: Guthaben. */
  saldoCent: Cents;
}

const MIETER = ['Familie Brandt', 'Familie Yilmaz', 'Familie Petersen', 'Familie Nowak'] as const;
const STRASSEN = ['Lindenweg 14', 'Am Deich 7', 'Schulstraße 22', 'Mühlenberg 3'] as const;

/** Umlagefähige Kosten des Hauses mit Spanne in Euro. */
const UMLAGE: readonly (readonly [KostenArt, number, number])[] = [
  ['WASSER', 2_400, 3_600],
  ['MUELL', 1_500, 2_400],
  ['REINIGUNG', 1_800, 2_900],
  ['STROM', 400, 900],
  ['VERSICHERUNG', 1_900, 3_400],
  ['GARTEN', 700, 1_600],
  ['HAUSWART', 1_600, 3_200],
  ['AUFZUG', 1_700, 2_800],
];
/** Kosten, die in jeder Hausgeldabrechnung stehen und beim Eigentümer bleiben. */
const NICHT: readonly (readonly [KostenArt, number, number])[] = [
  ['VERWALTUNG', 3_000, 4_300],
  ['INSTANDHALTUNG', 900, 6_500],
  ['RUECKLAGE', 5_000, 9_000],
  ['KONTOFUEHRUNG', 90, 180],
];

export function anteilNachFlaeche(hausCent: number, flaeche: number, haus: number): Cents {
  return cents(haus > 0 ? roundHalfAwayFromZero((hausCent * flaeche) / haus) : 0);
}

/** Alles richtig gemacht: Verbrauch erfasst, fristgerecht, CO₂ ausgewiesen. Übrig bleibt die Frage nach der Umlagefähigkeit. */
function kontext(jahr: number): PruefKontext {
  return {
    periodeBeginn: monthIndex(jahr, 1),
    periodeEnde: monthIndex(jahr, 12),
    verbrauchErfasst: false,
    fernablesbar: true,
    warmwasserGetrennt: true,
    co2Ausgewiesen: true,
    wegWohnung: true,
    formell: { zeitraumMonate: 12, fristVerpasst: false, mindestangaben: true },
  };
}

export function umlageErgebnis(art: KostenArt, jahr: number): UmlageErgebnis {
  const pos: KostenPosition = { id: art, art, betragCent: cents(0), schluessel: 'FLAECHE' };
  return pruefePosition(pos, STANDARD_VEREINBARUNG, kontext(jahr));
}

export function nkFall(seed: string, runde: number, heute: MonthIndex): NkFall {
  const z = strom(seed, 'BUILDING', 'nebenkostenuebung', runde);
  let k = 0;
  const zahl = (von: number, bis: number) => z.ganz(von, bis, k++);
  // Abgerechnet wird das letzte volle Kalenderjahr.
  const jahr = Math.floor((heute - monthIndex(2001, 1)) / 12) + 2000;
  const flaecheM2x100 = zahl(48, 88) * 100;
  const hausM2x100 = zahl(56, 90) * 1_000;
  const zeile = ([art, von, bis]: readonly [KostenArt, number, number]): NkZeile => {
    const hausCent = cents(zahl(von / 10, bis / 10) * 1_000);
    return {
      art,
      hausCent,
      anteilCent: anteilNachFlaeche(hausCent, flaecheM2x100, hausM2x100),
      ergebnis: umlageErgebnis(art, jahr),
    };
  };
  // Zwei umlagefähige Kosten fallen weg, damit nicht jedes Haus Aufzug und Garten hat.
  const ohne = zahl(4, UMLAGE.length - 1);
  const ohne2 = zahl(1, 3);
  const kosten = UMLAGE.filter((_, i) => i !== ohne && i !== ohne2).map(zeile);
  const nicht = NICHT.map(zeile);
  // Gemischt wie in einer echten Abrechnung: Die Reihenfolge verrät nichts.
  const zeilen = [
    ...kosten.slice(0, 2),
    ...nicht.slice(0, 1),
    ...kosten.slice(2, 4),
    ...nicht.slice(1, 3),
    ...kosten.slice(4),
    ...nicht.slice(3),
  ];

  // 9 bis 14 € Heizkosten je m² und Jahr; Gas mit 17 bis 45 kg CO₂ je m².
  const heizGesamt = cents(Math.round((zahl(90, 140) * 10 * flaecheM2x100) / 100));
  const co2 = co2Aufteilung({
    gramm: Math.round((zahl(17, 45) * 1_000 * flaecheM2x100) / 100),
    flaecheM2x100,
    zeitraumMonate: 12,
    preisCentJeT: 5_500,
  });
  const grundsteuerCent = cents(zahl(14, 34) * 1_000);
  const fall = {
    mieter: MIETER[zahl(0, MIETER.length - 1)] as string,
    strasse: STRASSEN[zahl(0, STRASSEN.length - 1)] as string,
    jahr,
    flaecheM2x100,
    hausM2x100,
    zeilen,
    grundsteuerCent,
    heizung: {
      gesamtCent: heizGesamt,
      co2Cent: co2.kostenCent,
      stufe: co2.stufe,
      vermieterBp: co2.vermieterBp,
      vermieterCent: co2.vermieterCent,
    },
    vorauszahlungMonatCent: cents(0),
  };
  // Vorauszahlung so, dass mal eine Nachzahlung, mal ein Guthaben entsteht.
  const monat = nkErgebnis(fall).kostenCent / 12;
  const abweichung = (z.ganz(0, 1, k++) === 0 ? -1 : 1) * zahl(6, 18);
  return {
    ...fall,
    vorauszahlungMonatCent: cents(Math.round((monat * (100 + abweichung)) / 100 / 500) * 500),
  };
}

export function nkErgebnis(f: NkFall): NkErgebnis {
  const umlageCent = cents(
    f.zeilen.filter((z) => z.ergebnis.umlagefaehig).reduce((n, z) => n + z.anteilCent, 0),
  );
  const heizungMieterCent = cents(f.heizung.gesamtCent - f.heizung.vermieterCent);
  const kostenCent = cents(umlageCent + f.grundsteuerCent + heizungMieterCent);
  const vorausCent = cents(f.vorauszahlungMonatCent * 12);
  return { umlageCent, heizungMieterCent, kostenCent, vorausCent, saldoCent: cents(kostenCent - vorausCent) };
}
