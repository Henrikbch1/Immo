/**
 * Parameter der Versicherungen (02 §2.12, ADR 0009). Prämien, Selbstbehalte, Häufigkeiten und Schadenhöhen sind GESCHÄTZT
 * (LR-44: keine belastbaren Zahlen im Vault); die Regeln der Deckung (Gefahr nach Police, Unterversicherung, Obliegenheit)
 * stehen im Vault, die Kürzung bei nicht gemeldetem Leerstand ist GESCHÄTZT.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import { GEFAHREN, type Gefahr, type POLICE_ANGEBOT } from './typen.ts';

const STAND = '2026-12-07';
const Q = '02 §2.12 Versicherungen; 12 §5; IC-Vault [[Versicherungen-fuer-Vermieter]] (Stand 2026-09-30)';
const Q_ANNAHME = `${Q}; Zahlenwert Annahme Z11`;

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  quelle: string,
  luecke?: string,
  hinweis?: string,
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle,
      stand: STAND,
      ...(luecke ? { luecke } : {}),
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

type AngebotArt = (typeof POLICE_ANGEBOT)[number];
const PRAEMIE: Record<AngebotArt, number> = {
  GEBAEUDE: 12_000,
  ELEMENTAR: 6_000,
  HAFTPFLICHT: 4_000,
  GEWAESSER: 5_000,
  GLAS: 3_000,
  MIETAUSFALL_BAU: 9_000,
  MIETAUSFALL_ZAHLUNG: 15_000,
  RECHTSSCHUTZ: 8_000,
  BAUHERR: 20_000,
};
const SELBSTBEHALT: Record<AngebotArt, number> = {
  GEBAEUDE: 50_000,
  ELEMENTAR: 100_000,
  HAFTPFLICHT: 25_000,
  GEWAESSER: 0,
  GLAS: 0,
  MIETAUSFALL_BAU: 0,
  MIETAUSFALL_ZAHLUNG: 100_000,
  RECHTSSCHUTZ: 25_000,
  BAUHERR: 100_000,
};
/** Schadenhäufigkeit je Monat in Basispunkten (ohne Bauteil-Ausfall; Leitungswasser entsteht aus dem Ausfall der Leitungen). */
const HAZARD: Record<'STURM_HAGEL' | 'BRAND' | 'STARKREGEN' | 'HAFTPFLICHT' | 'GEWAESSER', number> = {
  STURM_HAGEL: 20,
  BRAND: 2,
  STARKREGEN: 15,
  HAFTPFLICHT: 10,
  GEWAESSER: 5,
};
/** Mittlere Schadenhöhe für deinen Anteil in Cent. */
const SCHADEN: Record<Gefahr, number> = {
  LEITUNGSWASSER: 800_000,
  STURM_HAGEL: 400_000,
  BRAND: 2_500_000,
  STARKREGEN: 1_200_000,
  HAFTPFLICHT: 1_500_000,
  GEWAESSER: 5_000_000,
  MIETAUSFALL: 600_000,
};

const praemie = Object.fromEntries(
  (Object.keys(PRAEMIE) as AngebotArt[]).map((a) =>
    p(
      `insurance.praemie.${a}`,
      `Jahresprämie ${a} für eine Wohnung bei voller Versicherungssumme`,
      PRAEMIE[a],
      'cent',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-44',
    ),
  ),
) as Record<`insurance.praemie.${AngebotArt}`, Parameter>;
const selbstbehalt = Object.fromEntries(
  (Object.keys(SELBSTBEHALT) as AngebotArt[]).map((a) =>
    p(
      `insurance.selbstbehalt.${a}`,
      `Selbstbehalt ${a}`,
      SELBSTBEHALT[a],
      'cent',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-44',
    ),
  ),
) as Record<`insurance.selbstbehalt.${AngebotArt}`, Parameter>;
const hazard = Object.fromEntries(
  (Object.keys(HAZARD) as (keyof typeof HAZARD)[]).map((g) =>
    p(
      `insurance.hazard.${g}`,
      `Schadenhäufigkeit ${g} je Monat`,
      HAZARD[g],
      'bp',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-44',
      'Keine belastbare Häufigkeit im Vault (12 §6: Raten sind Annahmen).',
    ),
  ),
) as Record<`insurance.hazard.${keyof typeof HAZARD}`, Parameter>;
const schaden = Object.fromEntries(
  GEFAHREN.map((g) =>
    p(
      `insurance.schaden.${g}`,
      `Mittlere Schadenhöhe ${g} (dein Anteil)`,
      SCHADEN[g],
      'cent',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-44',
    ),
  ),
) as Record<`insurance.schaden.${Gefahr}`, Parameter>;

const EINZEL = Object.fromEntries([
  p(
    'insurance.schaden.streuung',
    'Streuung der Schadenhöhe (± Anteil)',
    4_000,
    'bp',
    'DESIGN',
    `${Q}; Spielmechanik Z11`,
  ),
  p(
    'insurance.summe.neuwertJeM2',
    'Neuwert je m² für die Versicherungssumme',
    250_000,
    'cent',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
    'Wie die Herstellungskosten der Petersche Formel.',
  ),
  p(
    'insurance.summe.min',
    'Kleinste wählbare Versicherungssumme (Anteil am Neuwert)',
    5_000,
    'bp',
    'DESIGN',
    `${Q}; Spielmechanik Z11`,
  ),
  p(
    'insurance.meldefrist.monate',
    'Frist zur Schadenmeldung (Obliegenheit)',
    3,
    'monate',
    'DESIGN',
    `${Q}; Spielmechanik Z11`,
  ),
  p(
    'insurance.bearbeitung.min',
    'Bearbeitungsdauer der Regulierung, kürzeste',
    1,
    'monate',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-44',
  ),
  p(
    'insurance.bearbeitung.max',
    'Bearbeitungsdauer der Regulierung, längste',
    3,
    'monate',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-44',
  ),
  p(
    'insurance.obliegenheit.leerstand.monate',
    'Leerstand in Monaten, ab dem du ihn dem Versicherer melden musst',
    2,
    'monate',
    'DESIGN',
    `${Q}; Obliegenheit Leerstand`,
  ),
  p(
    'insurance.obliegenheit.leerstand.kuerzung',
    'Kürzung der Leistung bei nicht gemeldetem Leerstand',
    5_000,
    'bp',
    'GESCHÄTZT',
    `${Q}; Obliegenheit Leerstand`,
    'LR-44',
  ),
  p(
    'insurance.kuendigung.schaeden',
    'Leitungswasserschäden im Beobachtungszeitraum, ab denen der Versicherer kündigt',
    3,
    'anteil',
    'GESCHÄTZT',
    `${Q}; E-38`,
    'LR-44',
  ),
  p(
    'insurance.kuendigung.zeitraum',
    'Beobachtungszeitraum für gehäufte Leitungswasserschäden',
    36,
    'monate',
    'GESCHÄTZT',
    `${Q}; E-38`,
    'LR-44',
  ),
  p(
    'insurance.kuendigung.vorlauf',
    'Monate von der Kündigung durch den Versicherer bis zum Ende der Police',
    3,
    'monate',
    'DESIGN',
    `${Q}; E-38`,
  ),
  p(
    'insurance.mfh.skala',
    'Prämie und mittlere Schadenhöhe je Einheit eines MFH im Verhältnis zur Wohnung (bp)',
    7_000,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-82',
    'Eine Hauspolice mit n Einheiten kostet weniger als n Einzelpolicen; kein Vault-Beleg für den Faktor.',
  ),
  p(
    'insurance.aufschlag.schaden',
    'Prämienaufschlag auf eine Police nach einem gemeldeten Schaden',
    1_000,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-44',
  ),
]) as Record<string, Parameter>;

export const VERSICHERUNG_PARAMETER = {
  ...praemie,
  ...selbstbehalt,
  ...hazard,
  ...schaden,
  ...EINZEL,
} as Record<VersicherungParameterId, Parameter>;

export type VersicherungParameterId =
  | `insurance.praemie.${AngebotArt}`
  | `insurance.selbstbehalt.${AngebotArt}`
  | `insurance.hazard.${keyof typeof HAZARD}`
  | `insurance.schaden.${Gefahr}`
  | 'insurance.schaden.streuung'
  | 'insurance.summe.neuwertJeM2'
  | 'insurance.summe.min'
  | 'insurance.meldefrist.monate'
  | 'insurance.bearbeitung.min'
  | 'insurance.bearbeitung.max'
  | 'insurance.obliegenheit.leerstand.monate'
  | 'insurance.obliegenheit.leerstand.kuerzung'
  | 'insurance.kuendigung.schaeden'
  | 'insurance.kuendigung.zeitraum'
  | 'insurance.kuendigung.vorlauf'
  | 'insurance.mfh.skala'
  | 'insurance.aufschlag.schaden';
