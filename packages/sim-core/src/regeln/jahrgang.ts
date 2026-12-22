/**
 * Rechtsjahrgänge (02 §2.14, B01, Z19 T3): Für jeden Rechtsbereich, den der Kern heute nutzt, steht fest, ab welchem Monat
 * das Spiel den damals geltenden Stand kennt. Ein historisches Szenario startet nur, wenn jeder Bereich zum Start
 * abgedeckt ist oder die Szenario-Datei einen Ersatz ausdrücklich erklärt (mit Lücke und Text). Nie still fortgeschrieben:
 * `rules.jahrgang.fortschreibung` gilt nur für die Zukunft des freien Spiels.
 */
import { jahrVon, type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { GREST_HISTORIE, GREST_PARAMETER, type ParameterStatus } from '../parameter/parameter.ts';

export type RegelBereich = 'GREST' | 'EST_TARIF' | 'AFA' | 'MIETRECHT' | 'BANKPROFIL';
export const REGEL_BEREICHE: readonly RegelBereich[] = [
  'GREST',
  'EST_TARIF',
  'AFA',
  'MIETRECHT',
  'BANKPROFIL',
];

export interface BereichAbdeckung {
  bereich: RegelBereich;
  /** Erster Monat, für den der Kern den damals geltenden Stand kennt. */
  ab: MonthIndex;
  status: ParameterStatus;
  quelle: string;
  /** Kurzer Satz für die Quellen-Seite und den Startdialog. */
  text: string;
  luecke?: string;
}

/** Länder der Spielwelt (NDS, NRW, HB) als Kürzel der Grunderwerbsteuer. */
const SPIEL_LAENDER = ['NI', 'NW', 'HB'] as const;

function monatAusIso(iso: string): MonthIndex {
  return monthIndex(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)));
}

/** Frühester Monat, ab dem alle Spielländer lückenlos bis heute einen Grunderwerbsteuersatz haben. */
export function grestAbdeckungAb(): MonthIndex {
  let ab = 0;
  for (const land of SPIEL_LAENDER) {
    const aktuell = GREST_PARAMETER[`knk.grest.${land}`];
    // Ohne gueltigAb gilt der aktuelle Satz seit jeher (für das Spiel).
    if (aktuell.gueltigAb === undefined) continue;
    let beginn = monatAusIso(aktuell.gueltigAb);
    const frueher = Object.entries(GREST_HISTORIE)
      .filter(([id]) => id.startsWith(`knk.grest.${land}.`))
      .map(([, p]) => p)
      .sort((a, b) => ((a.gueltigAb ?? '') < (b.gueltigAb ?? '') ? 1 : -1));
    for (const p of frueher) {
      if (p.gueltigAb === undefined || p.gueltigBis === undefined) break;
      if (monatAusIso(p.gueltigBis) + 1 !== beginn) break;
      beginn = monatAusIso(p.gueltigAb);
    }
    ab = Math.max(ab, beginn);
  }
  return ab as MonthIndex;
}

/**
 * Fundstellen im Projekt: GREST research/25 §6, EST_TARIF steuer/parameter.ts, AFA Vault [[AfA]], MIETRECHT @immo/data,
 * BANKPROFIL 02 §2.6 und bank/parameter.ts. `quelle` steht auf der Quellen-Seite und nennt deshalb keine Dateien.
 *
 * Abdeckung je Bereich. Werte sind Daten mit Quelle; ändern sich nur mit neuen Jahrgängen.
 */
export function abdeckung(): readonly BereichAbdeckung[] {
  return [
    {
      bereich: 'GREST',
      ab: grestAbdeckungAb(),
      status: 'GESCHÄTZT',
      quelle: 'Recherche zu den Landesgesetzen (NRW Sicherheit A, NDS und HB Sicherheit B)',
      text: 'Grunderwerbsteuer der Spielländer mit den früheren Sätzen',
      luecke: 'LR-09',
    },
    {
      bereich: 'EST_TARIF',
      ab: monthIndex(2026, 1),
      status: 'BELEGT',
      quelle: '§ 32a EStG, Tarif 2026',
      text: 'Einkommensteuertarif nur für 2026 erfasst',
      luecke: 'LR-22',
    },
    {
      bereich: 'AFA',
      ab: monthIndex(2012, 1),
      status: 'BELEGT',
      quelle: '§ 7 Abs. 4 EStG, 2 % oder 2,5 % nach Fertigstellungszeitraum für Bestandsgebäude',
      text: 'Lineare AfA für Bestandsgebäude, im Zeitraum unverändert',
    },
    {
      bereich: 'MIETRECHT',
      ab: monthIndex(2026, 1),
      status: 'GESCHÄTZT',
      quelle: 'Mietrechtsregeln der Länder (Verordnungen ab ihrem aktuellen Geltungsbeginn)',
      text: 'Landesverordnungen nur in der aktuellen Fassung erfasst, frühere Fassungen fehlen',
      luecke: 'LR-40',
    },
    {
      bereich: 'BANKPROFIL',
      ab: monthIndex(2021, 1),
      status: 'BELEGT',
      quelle: 'eigene Bankprofile A „2021“ und B „2026“',
      text: 'Bankprofile für 2021 und 2026',
    },
  ];
}

export interface Ersatz {
  bereich: RegelBereich;
  durch: string;
  luecke: string;
  text: string;
}

export interface JahrgangLuecke {
  bereich: RegelBereich;
  /** Ab diesem Monat kennt der Kern den Stand. */
  abgedecktAb: MonthIndex;
  text: string;
}

/** Bereiche, deren Stand zum Startmonat fehlt und für die das Szenario keinen Ersatz erklärt. */
export function jahrgangLuecken(start: MonthIndex, ersatz: readonly Ersatz[] = []): JahrgangLuecke[] {
  const erklaert = new Set(ersatz.map((e) => e.bereich));
  return abdeckung()
    .filter((a) => start < a.ab && !erklaert.has(a.bereich))
    .map((a) => ({ bereich: a.bereich, abgedecktAb: a.ab, text: a.text }));
}

/** Rechtsjahrgang eines Monats, z. B. `DE-2021`. */
export function jahrgangVon(m: MonthIndex): string {
  return `DE-${jahrVon(m)}`;
}
