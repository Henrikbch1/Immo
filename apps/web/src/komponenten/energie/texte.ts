import { type Energieausweis, type Heizungstraeger, jahrVon, type MonthIndex, pw } from '@immo/sim-core';
import { monatLang } from '../../spiel/texte.ts';

export const TRAEGER_NAME: Readonly<Record<Heizungstraeger, string>> = {
  GAS: 'Erdgas',
  OEL: 'Heizöl',
  FERNWAERME: 'Fernwärme',
  WP: 'Strom für die Wärmepumpe',
};

export const ART_NAME: Readonly<Record<Energieausweis['art'], string>> = {
  VERBRAUCH: 'Verbrauchsausweis',
  BEDARF: 'Bedarfsausweis',
};

/** Pflichtangaben in der Anzeige nach § 87 GModG als ein Satz. Das Ausstellungsdatum gehört erst ab 2027 dazu. */
export function pflichtangaben(a: Energieausweis, heute: MonthIndex): string {
  const datum =
    jahrVon(heute) >= pw('energie.regelNeu.jahr') ? `, ausgestellt im ${monatLang(a.ausgestellt)}` : '';
  return `Diese Angaben gehören hinein: ${ART_NAME[a.art]}, ${a.kennwert}\u00a0kWh je m² und Jahr, ${TRAEGER_NAME[a.traeger]}, Baujahr ${a.baujahr}, Klasse ${a.klasse}${datum}.`;
}
