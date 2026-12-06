/**
 * Landes- und Gemeinderegeln im Mietrecht (Sprint Z4, docs/research/25, docs/plan/09 §2).
 * Gueltigkeit wird ueber ISO-Zeichenketten verglichen (kein Date). Keine Rechtsberatung: nur Fakten mit Quelle.
 * Fachzahlen stehen nur in den Datentabellen dieser Datei.
 */
import type { StatusFlag } from '../schema.ts';
import {
  BB_GEBIETE,
  BE_GEBIETE,
  BW_GEBIETE_2026,
  BW_GEBIETE_2027,
  BY_GEBIETE,
  HB_GEBIETE,
  HE_GEBIETE,
  HH_GEBIETE,
  MV_GEBIETE_KUESTE,
  MV_GEBIETE_STAEDTE,
  NDS_GEBIETE,
  NRW_GEBIETE,
  RP_GEBIETE_KAPPUNG,
  RP_GEBIETE_MIETPREISBREMSE,
  SH_GEBIETE,
  SN_GEBIETE,
  TH_GEBIETE,
} from './gemeindelisten.ts';
import {
  GUELTIG_AB_UNBEKANNT,
  LAENDER,
  type Land,
  type RegionalesGebiet,
  type SicherheitsStufe,
} from './typen.ts';

export type MietrechtThema =
  | 'mietpreisbremse'
  | 'kappungsgrenze'
  | 'kuendigungssperrfrist'
  | 'umwandlung250'
  | 'zweckentfremdung';

export const MIETRECHT_THEMEN: readonly MietrechtThema[] = [
  'mietpreisbremse',
  'kappungsgrenze',
  'kuendigungssperrfrist',
  'umwandlung250',
  'zweckentfremdung',
];

export type RegelEinheit = 'bp' | 'jahre' | 'anzahl' | 'flag';

export interface RegionalRegel {
  id: string;
  thema: MietrechtThema;
  land: Land;
  /** Kappung in bp, Sperrfrist in Jahren, Schwelle von § 250 in Wohnungen, Flags als 1. */
  wert: number;
  einheit: RegelEinheit;
  gebiete: readonly RegionalesGebiet[];
  gueltigAb: string;
  gueltigBis?: string;
  rechtsgrundlage: string;
  quelleId: string;
  sicherheit: SicherheitsStufe;
  status: StatusFlag;
  stand: string;
  hinweis?: string;
}

/** Bundesrechtlicher Rueckfall, wenn keine Landesregel greift. */
export interface Bundesregel {
  id: string;
  thema: MietrechtThema;
  wert: number;
  einheit: RegelEinheit;
  gueltigAb: string;
  gueltigBis?: string;
  rechtsgrundlage: string;
  quelleId: string;
  sicherheit: 'A';
  status: 'BELEGT';
  stand: string;
  hinweis?: string;
}

const STAND = '2026-11-27';

/** Stand der Regeln aus den Rechercheberichten zu den übrigen Ländern. */
const STAND_LAENDER = '2026-11-29';

const HAUFE_LISTE = 'Gemeindeliste aus Sekundärquelle (Haufe), Primärtext nicht gelesen.';
const BEGINN_AUS_ZEITRAUM = 'Beginn aus dem Geltungszeitraum abgeleitet.';
const BW_2027 =
  'Neufassung ab 2027 mit der Liste 2026 und zusätzlich Mannheim, Konstanz und Kehl. Fundstelle widersprüchlich (GBl. 2026 Nr. 95 oder GBl. 2025 Nr. 96), Verkündung nicht belegt.';
const HE_ALT =
  'Zur Vorgängerverordnung von 2020 halten AG und LG Frankfurt die Verlängerung für Dezember 2025 bis November 2026 für unwirksam, die Revision zum BGH ist zugelassen. Für Altfälle in diesem Zeitraum ist die Lage rechtlich unsicher.';
const RP_KREISE =
  'Landkreise als Ganzes geführt, die Quelle nennt ihre Gemeinden nicht einzeln. Ob jede Gemeinde erfasst ist, ist nicht am Primärtext belegt.';
const SPERRFRIST_SUCHE =
  'Nur aus einer Suchzusammenfassung, Primärtext nicht gelesen. Ende aus der Höchstdauer von zehn Jahren nach § 577a Abs. 2 BGB abgeleitet.';
const MV_VO_STAEDTE =
  'Landesverordnung M-V (MietBgKaLVO M-V) vom 26.08.2023, GVOBl. M-V 2023 S. 723, geändert am 22.11.2025, nach § 556d Abs. 2 und § 558 Abs. 3 BGB';
const MV_VO_KUESTE =
  'Landesverordnung M-V für Küstengemeinden (MietBgKaLVOKü M-V) vom 28.02.2026, GVOBl. M-V 2026 S. 142, nach § 556d Abs. 2 und § 558 Abs. 3 BGB';
const MV_KUESTE_ENDE =
  'Zwei Haufe-Seiten nennen verschiedene Enden: 31.12.2029 bei der Mietpreisbremse, 18.03.2031 bei der Kappungsgrenze. Verordnungstext nicht gelesen.';

const SG_HINWEIS =
  'Sechs Einträge sind Samtgemeinden und als Ganzes geführt. Ob die Verordnung alle Mitgliedsgemeinden erfasst, ist nicht am Primärtext belegt (Sicherheit C für diese Einträge).';

export const regionaleRegeln: readonly RegionalRegel[] = [
  // Niedersachsen
  {
    id: 'nds-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '03',
    wert: 1,
    einheit: 'flag',
    gebiete: NDS_GEBIETE,
    gueltigAb: '2025-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Niedersächsische Mieterschutzverordnung vom 20.12.2024, geändert am 03.12.2025, nach § 556d Abs. 2 BGB',
    quelleId: 'nds-nmischuv',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: `Gemeindeliste aus Sekundärquelle (Haufe), Primärtext nicht gelesen. ${SG_HINWEIS}`,
  },
  {
    id: 'nds-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '03',
    wert: 1500,
    einheit: 'bp',
    gebiete: NDS_GEBIETE,
    gueltigAb: '2025-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Niedersächsische Mieterschutzverordnung, § 558 Abs. 3 BGB',
    quelleId: 'haufe-nds-gemeindeliste',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse. ${SG_HINWEIS}`,
  },
  {
    id: 'nds-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    land: '03',
    wert: 5,
    einheit: 'jahre',
    gebiete: NDS_GEBIETE,
    gueltigAb: '2025-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Niedersächsische Mieterschutzverordnung, § 577a Abs. 2 BGB',
    quelleId: 'haufe-nds-gemeindeliste',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: `Beginn aus dem Inkrafttreten der Verordnung abgeleitet. Ende nach IC-Vault [[Mieterhoehung]] und [[Regionale-Rechtsmatrix]]: NMiSchuV befristet bis 31.12.2029 (vorher 2031 aus Sekundärquelle, Fachprüfung Z9). Die zehn Jahre aus dem Gesetz sind nur die Höchstdauer. ${SG_HINWEIS}`,
  },
  {
    id: 'nds-umwandlung250',
    thema: 'umwandlung250',
    land: '03',
    wert: 6,
    einheit: 'anzahl',
    gebiete: NDS_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Niedersächsische Verordnung nach § 250 BauGB vom 27.11.2025: Genehmigungspflicht bei Wohngebäuden ab 6 Wohnungen',
    quelleId: 'nds-250-vo',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: `Datum der Verordnung nur aus einem Suchtreffer (Sicherheit C), Gebietskulisse wie bei der Mietpreisbremse. ${SG_HINWEIS}`,
  },
  // Nordrhein-Westfalen
  {
    id: 'nrw-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '05',
    wert: 1,
    einheit: 'flag',
    gebiete: NRW_GEBIETE,
    gueltigAb: '2025-03-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'MietSchVO NRW vom 28.01.2025, § 1 Abs. 1, geändert am 28.10.2025',
    quelleId: 'nrw-mietschvo',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
    hinweis: 'In der Anlage steht bei Kaarst fälschlich der Kreis Mettmann. Ohne Rechtswirkung.',
  },
  {
    id: 'nrw-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '05',
    wert: 1500,
    einheit: 'bp',
    gebiete: NRW_GEBIETE,
    gueltigAb: '2025-03-01',
    gueltigBis: '2030-02-28',
    rechtsgrundlage: 'MietSchVO NRW, § 1 Abs. 2 und § 3 Abs. 2',
    quelleId: 'nrw-mietschvo',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
  },
  {
    id: 'nrw-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    land: '05',
    wert: 8,
    einheit: 'jahre',
    gebiete: NRW_GEBIETE,
    gueltigAb: '2025-03-01',
    gueltigBis: '2030-02-28',
    rechtsgrundlage: 'MietSchVO NRW, § 1 Abs. 2 Satz 2 und § 3 Abs. 2, § 577a Abs. 2 BGB',
    quelleId: 'nrw-mietschvo',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
    hinweis: 'Bei Verkauf vor dem 01.03.2025 gilt weiter die Verordnung vom 09.06.2020 (Übergang nach § 2).',
  },
  // Bremen
  {
    id: 'hb-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '04',
    wert: 1,
    einheit: 'flag',
    gebiete: HB_GEBIETE,
    gueltigAb: '2025-12-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Mietenbegrenzungsverordnung vom 18.11.2025, Brem.GBl. 2025 S. 1254, nach § 556d Abs. 2 BGB',
    quelleId: 'hb-mietenbegrenzungsvo',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: 'Nur die Stadtgemeinde Bremen. Bremerhaven ist nicht erfasst.',
  },
  {
    id: 'hb-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '04',
    wert: 1500,
    einheit: 'bp',
    gebiete: HB_GEBIETE,
    gueltigAb: '2024-09-01',
    gueltigBis: '2029-08-31',
    rechtsgrundlage: 'Kappungsgrenzen-Verordnung, Brem.GBl. 2024 S. 598, nach § 558 Abs. 3 BGB',
    quelleId: 'hb-kappungsgrenzenvo',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis:
      'Wert und Laufzeit laut IC-Vault [[Mieterhoehung]] (Stand 2026-09-30, Entwurf). Beginn offen: Verordnung vom 06.08.2024 oder Inkrafttreten am 01.09.2024; im Spiel wirken beide ab September 2024. Nur die Stadtgemeinde Bremen.',
  },
  // Zweckentfremdung (docs/plan/09 §2)
  {
    id: 'nds-zweckentfremdung-hannover',
    thema: 'zweckentfremdung',
    land: '03',
    wert: 1,
    einheit: 'flag',
    gebiete: [{ ars: '032410001001', name: 'Hannover' }],
    gueltigAb: '2025-07-11',
    rechtsgrundlage: 'Zweckentfremdungssatzung der Stadt Hannover',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: 'Satzung seit 11.07.2025, nur für frei finanzierten Wohnraum. Satzungstext nicht gelesen.',
  },
  {
    id: 'nrw-zweckentfremdung-koeln',
    thema: 'zweckentfremdung',
    land: '05',
    wert: 1,
    einheit: 'flag',
    gebiete: [{ ars: '053150000000', name: 'Köln' }],
    gueltigAb: '2026-05-01',
    rechtsgrundlage: 'Satzung 05/2026 nach dem Wohnraumstärkungsgesetz NRW',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis:
      'Satzung 05/2026 nach dem Wohnraumstärkungsgesetz. Beginn auf den Monatsersten gerundet, genaues Datum offen.',
  },
  {
    id: 'nrw-zweckentfremdung-muenster',
    thema: 'zweckentfremdung',
    land: '05',
    wert: 1,
    einheit: 'flag',
    gebiete: [{ ars: '055150000000', name: 'Münster' }],
    gueltigAb: '2022-01-01',
    rechtsgrundlage: 'Satzung nach dem Wohnraumstärkungsgesetz NRW',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: 'Satzung von 2022. Beginn auf den Jahresanfang gerundet, genaues Datum offen.',
  },
  {
    id: 'nrw-zweckentfremdung-bonn',
    thema: 'zweckentfremdung',
    land: '05',
    wert: 1,
    einheit: 'flag',
    gebiete: [{ ars: '053140000000', name: 'Bonn' }],
    gueltigAb: '2022-01-01',
    rechtsgrundlage: 'Satzung nach dem Wohnraumstärkungsgesetz NRW',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: 'Satzung von 2022. Beginn auf den Jahresanfang gerundet, genaues Datum offen.',
  },
  {
    id: 'hb-zweckentfremdung-bremen',
    thema: 'zweckentfremdung',
    land: '04',
    wert: 1,
    einheit: 'flag',
    gebiete: [
      {
        ars: '040110000000',
        name: 'Bremen',
        zuordnung: 'Geltungsbereich unsicher, ob nur die Stadt Bremen oder das Land',
      },
    ],
    gueltigAb: GUELTIG_AB_UNBEKANNT,
    rechtsgrundlage:
      'Wohnraumschutzgesetz Bremen: Ferienvermietung über 90 Tage im Jahr, Leerstand über 6 Monate',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND,
    hinweis: 'Geltungsbereich und Beginn nicht belegt. Nach Vault-Stand 25.09.2026 nur mit Ortsgesetz.',
  }, // Bayern (Rechercheberichte 29.11.2026, Haufe)
  {
    id: 'by-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '09',
    wert: 1,
    einheit: 'flag',
    gebiete: BY_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Bayerische Mieterschutzverordnung (MiSchuV) vom 16.12.2025, GVBl. 2025 S. 718, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-bw-by-th',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `${HAUFE_LISTE} Beginn aus dem Geltungszeitraum abgeleitet.`,
  },
  {
    id: 'by-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '09',
    wert: 1500,
    einheit: 'bp',
    gebiete: BY_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Bayerische Mieterschutzverordnung vom 16.12.2025, § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-bw-by-th',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse. ${HAUFE_LISTE}`,
  },
  {
    id: 'by-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    land: '09',
    wert: 10,
    einheit: 'jahre',
    gebiete: BY_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Bayerische Mieterschutzverordnung vom 16.12.2025, § 577a Abs. 2 BGB',
    quelleId: 'haufe-bgh-viii-zr-161-24',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis:
      'Zehn Jahre und Gemeindeliste für die Fassung 2025 nur über Suchtreffer belegt. Für die Vorfassung vom 14.12.2021 nennt das BGH-Urteil VIII ZR 161/24 zehn Jahre.',
  },
  // Baden-Württemberg
  {
    id: 'bw-mietpreisbremse-2026',
    thema: 'mietpreisbremse',
    land: '08',
    wert: 1,
    einheit: 'flag',
    gebiete: BW_GEBIETE_2026,
    gueltigAb: '2026-01-01',
    gueltigBis: '2026-12-31',
    rechtsgrundlage:
      'Mietpreisbegrenzungsverordnung Baden-Württemberg vom 16.12.2025, GBl. 2025 Nr. 144, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-bw-by-th',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: HAUFE_LISTE,
  },
  {
    id: 'bw-kappungsgrenze-2026',
    thema: 'kappungsgrenze',
    land: '08',
    wert: 1500,
    einheit: 'bp',
    gebiete: BW_GEBIETE_2026,
    gueltigAb: '2026-01-01',
    gueltigBis: '2026-12-31',
    rechtsgrundlage:
      'Kappungsgrenzenverordnung Baden-Württemberg (KappVO BW) vom 16.12.2025, GBl. 2025 Nr. 145, § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-bw-by-th',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse. ${HAUFE_LISTE}`,
  },
  {
    id: 'bw-kuendigungssperrfrist-2026',
    thema: 'kuendigungssperrfrist',
    land: '08',
    wert: 5,
    einheit: 'jahre',
    gebiete: BW_GEBIETE_2026,
    gueltigAb: '2026-01-01',
    gueltigBis: '2026-12-31',
    rechtsgrundlage:
      'Kündigungssperrfristverordnung Baden-Württemberg (KSpVO BW) vom 16.12.2025, GBl. 2025 Nr. 146, § 577a Abs. 2 BGB',
    quelleId: 'recherche-laender-2026-11-29',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis:
      'Dass die Gemeindeliste mit der Mietpreisbremse übereinstimmt, ist nur über einen Suchtreffer belegt.',
  },
  {
    id: 'bw-mietpreisbremse-2027',
    thema: 'mietpreisbremse',
    land: '08',
    wert: 1,
    einheit: 'flag',
    gebiete: BW_GEBIETE_2027,
    gueltigAb: '2027-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Neufassung der Mietpreisbegrenzungsverordnung Baden-Württemberg, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-bw-by-th',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: BW_2027,
  },
  {
    id: 'bw-kappungsgrenze-2027',
    thema: 'kappungsgrenze',
    land: '08',
    wert: 1500,
    einheit: 'bp',
    gebiete: BW_GEBIETE_2027,
    gueltigAb: '2027-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Neufassung der Kappungsgrenzenverordnung Baden-Württemberg, § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-bw-by-th',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: BW_2027,
  },
  {
    id: 'bw-kuendigungssperrfrist-2027',
    thema: 'kuendigungssperrfrist',
    land: '08',
    wert: 5,
    einheit: 'jahre',
    gebiete: BW_GEBIETE_2027,
    gueltigAb: '2027-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Neufassung der Kündigungssperrfristverordnung Baden-Württemberg, § 577a Abs. 2 BGB',
    quelleId: 'recherche-laender-2026-11-29',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: `Fünf Jahre aus der Fassung 2026 übernommen, für die Neufassung nicht belegt. ${BW_2027}`,
  },
  // Hessen
  {
    id: 'he-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '06',
    wert: 1,
    einheit: 'flag',
    gebiete: HE_GEBIETE,
    gueltigAb: '2026-11-20',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Hessische Mieterschutzverordnung (MiSchuV) vom 17.11.2026, GVBl. 2026 Nr. 78, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-he-nrw-rp-sl',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `${HAUFE_LISTE} ${HE_ALT}`,
  },
  {
    id: 'he-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '06',
    wert: 1500,
    einheit: 'bp',
    gebiete: HE_GEBIETE,
    gueltigAb: '2026-11-20',
    gueltigBis: '2031-11-19',
    rechtsgrundlage: 'Hessische Mieterschutzverordnung vom 17.11.2026, § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-he-nrw-rp-sl',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse. ${HAUFE_LISTE}`,
  },
  {
    id: 'he-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    land: '06',
    wert: 6,
    einheit: 'jahre',
    gebiete: HE_GEBIETE,
    gueltigAb: '2026-11-20',
    gueltigBis: '2031-11-19',
    rechtsgrundlage: 'Hessische Mieterschutzverordnung vom 17.11.2026, § 577a Abs. 2 BGB',
    quelleId: 'haufe-he-mischuv-2026',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: 'Sechs Jahre nur aus einem Haufe-Artikel, die Vorgängerverordnung hatte acht Jahre.',
  },
  // Rheinland-Pfalz
  {
    id: 'rp-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '07',
    wert: 1,
    einheit: 'flag',
    gebiete: RP_GEBIETE_MIETPREISBREMSE,
    gueltigAb: '2025-10-08',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Landesverordnung über die Bestimmung der Gebiete mit Mietpreisbegrenzung nach § 556d BGB vom 16.09.2025, GVBl. 2025 S. 538',
    quelleId: 'haufe-mpb-he-nrw-rp-sl',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `${HAUFE_LISTE} ${RP_KREISE}`,
  },
  {
    id: 'rp-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '07',
    wert: 1500,
    einheit: 'bp',
    gebiete: RP_GEBIETE_KAPPUNG,
    gueltigAb: '2024-10-01',
    gueltigBis: '2029-09-30',
    rechtsgrundlage:
      'Kappungsgrenzenverordnung Rheinland-Pfalz vom 13.09.2024, GVBl. 2024 S. 331, § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-he-nrw-rp-sl',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Worms und Alzey-Worms gehören nicht dazu. ${RP_KREISE}`,
  },
  // Schleswig-Holstein
  {
    id: 'sh-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '01',
    wert: 1500,
    einheit: 'bp',
    gebiete: SH_GEBIETE,
    gueltigAb: '2024-05-01',
    gueltigBis: '2029-04-30',
    rechtsgrundlage: 'Kappungsgrenzenverordnung Schleswig-Holstein nach § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-hb-hh-nds-sh-mv',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Name und Fundstelle der Verordnung nicht belegt. ${HAUFE_LISTE}`,
  },
  // Berlin
  {
    id: 'be-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '11',
    wert: 1,
    einheit: 'flag',
    gebiete: BE_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Berliner Mietenbegrenzungsverordnung vom 11.11.2025, GVBl. 2025 S. 577, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-be-bb-sn-st',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Ganzes Stadtgebiet. ${BEGINN_AUS_ZEITRAUM}`,
  },
  {
    id: 'be-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '11',
    wert: 1500,
    einheit: 'bp',
    gebiete: BE_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Berliner Verordnung nach § 558 Abs. 3 BGB, Fundstelle nicht belegt',
    quelleId: 'haufe-mpb-be-bb-sn-st',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis:
      'Ganzes Stadtgebiet. Haufe nennt keine eigene Fundstelle, der Geltungszeitraum ist von der Mietpreisbremse übernommen.',
  },
  {
    id: 'be-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    land: '11',
    wert: 10,
    einheit: 'jahre',
    gebiete: BE_GEBIETE,
    gueltigAb: '2023-10-01',
    gueltigBis: '2033-09-30',
    rechtsgrundlage:
      'Kündigungsschutzklausel-Verordnung Berlin vom 13.06.2023, GVBl. S. 228, § 577a Abs. 2 BGB',
    quelleId: 'recherche-laender-2026-11-29',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: `Ganzes Stadtgebiet. ${SPERRFRIST_SUCHE}`,
  },
  {
    id: 'be-umwandlung250',
    thema: 'umwandlung250',
    land: '11',
    wert: 6,
    einheit: 'anzahl',
    gebiete: BE_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2030-12-31',
    rechtsgrundlage:
      'Berliner Verordnung nach § 250 BauGB: Genehmigungspflicht bei Bestandsgebäuden ab 6 Wohnungen',
    quelleId: 'haufe-250-laender',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Ganzes Stadtgebiet. ${BEGINN_AUS_ZEITRAUM}`,
  },
  // Hamburg
  {
    id: 'hh-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '02',
    wert: 1,
    einheit: 'flag',
    gebiete: HH_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Hamburgische Mietpreisbegrenzungsverordnung vom 25.11.2025, HmbGVBl. 2025 S. 684, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-hb-hh-nds-sh-mv',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Ganzes Stadtgebiet. ${BEGINN_AUS_ZEITRAUM}`,
  },
  {
    id: 'hh-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '02',
    wert: 1500,
    einheit: 'bp',
    gebiete: HH_GEBIETE,
    gueltigAb: '2023-09-01',
    gueltigBis: '2028-08-31',
    rechtsgrundlage:
      'Hamburgische Kappungsgrenzenverordnung vom 08.08.2023, HmbGVBl. 2023 S. 267, § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-hb-hh-nds-sh-mv',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: 'Ganzes Stadtgebiet.',
  },
  {
    id: 'hh-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    land: '02',
    wert: 10,
    einheit: 'jahre',
    gebiete: HH_GEBIETE,
    gueltigAb: '2023-09-01',
    gueltigBis: '2033-08-31',
    rechtsgrundlage:
      'Hamburgische Kündigungsschutzfristverordnung, § 577a Abs. 2 BGB, Fundstelle nicht belegt',
    quelleId: 'recherche-laender-2026-11-29',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: `Ganzes Stadtgebiet. ${SPERRFRIST_SUCHE}`,
  },
  {
    id: 'hh-umwandlung250',
    thema: 'umwandlung250',
    land: '02',
    wert: 6,
    einheit: 'anzahl',
    gebiete: HH_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2030-12-31',
    rechtsgrundlage:
      'Hamburgische Verordnung nach § 250 BauGB, verlängert am 16.12.2025: Genehmigungspflicht bei Gebäuden mit mehr als 5 Wohnungen',
    quelleId: 'haufe-250-laender',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Ganzes Stadtgebiet. ${BEGINN_AUS_ZEITRAUM}`,
  },
  // Brandenburg
  {
    id: 'bb-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '12',
    wert: 1,
    einheit: 'flag',
    gebiete: BB_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage:
      'Mietpreisbegrenzungsverordnung Brandenburg (MietbegrenzV) vom 03.12.2025, GVBl. II/25 Nr. 95, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-be-bb-sn-st',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `${HAUFE_LISTE} ${BEGINN_AUS_ZEITRAUM}`,
  },
  {
    id: 'bb-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '12',
    wert: 1500,
    einheit: 'bp',
    gebiete: BB_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: 'Brandenburger Verordnung nach § 558 Abs. 3 BGB',
    quelleId: 'haufe-mpb-be-bb-sn-st',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse, Zeitraum von dort übernommen. ${HAUFE_LISTE}`,
  },
  // Mecklenburg-Vorpommern
  {
    id: 'mv-mietpreisbremse-staedte',
    thema: 'mietpreisbremse',
    land: '13',
    wert: 1,
    einheit: 'flag',
    gebiete: MV_GEBIETE_STAEDTE,
    gueltigAb: '2023-10-01',
    gueltigBis: '2028-09-30',
    rechtsgrundlage: MV_VO_STAEDTE,
    quelleId: 'haufe-mpb-hb-hh-nds-sh-mv',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: HAUFE_LISTE,
  },
  {
    id: 'mv-kappungsgrenze-staedte',
    thema: 'kappungsgrenze',
    land: '13',
    wert: 1500,
    einheit: 'bp',
    gebiete: MV_GEBIETE_STAEDTE,
    gueltigAb: '2023-10-01',
    gueltigBis: '2028-09-30',
    rechtsgrundlage: MV_VO_STAEDTE,
    quelleId: 'haufe-kappung-hb-hh-nds-sh-mv',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse. ${HAUFE_LISTE}`,
  },
  {
    id: 'mv-mietpreisbremse-kueste',
    thema: 'mietpreisbremse',
    land: '13',
    wert: 1,
    einheit: 'flag',
    gebiete: MV_GEBIETE_KUESTE,
    gueltigAb: '2026-03-18',
    gueltigBis: '2029-12-31',
    rechtsgrundlage: MV_VO_KUESTE,
    quelleId: 'haufe-mpb-hb-hh-nds-sh-mv',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: MV_KUESTE_ENDE,
  },
  {
    id: 'mv-kappungsgrenze-kueste',
    thema: 'kappungsgrenze',
    land: '13',
    wert: 1500,
    einheit: 'bp',
    gebiete: MV_GEBIETE_KUESTE,
    gueltigAb: '2026-03-18',
    gueltigBis: '2031-03-18',
    rechtsgrundlage: MV_VO_KUESTE,
    quelleId: 'haufe-kappung-hb-hh-nds-sh-mv',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND_LAENDER,
    hinweis: MV_KUESTE_ENDE,
  },
  // Sachsen
  {
    id: 'sn-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '14',
    wert: 1,
    einheit: 'flag',
    gebiete: SN_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2027-06-30',
    rechtsgrundlage:
      'Sächsische Mietpreisbegrenzungsverordnung (SächsMPBVO) vom 02.12.2025, SächsGVBl. 2025 Nr. 17 S. 454, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-be-bb-sn-st',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `${HAUFE_LISTE} ${BEGINN_AUS_ZEITRAUM}`,
  },
  {
    id: 'sn-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '14',
    wert: 1500,
    einheit: 'bp',
    gebiete: SN_GEBIETE,
    gueltigAb: '2026-01-01',
    gueltigBis: '2027-06-30',
    rechtsgrundlage: 'Sächsische Verordnung nach § 558 Abs. 3 BGB',
    quelleId: 'haufe-mpb-be-bb-sn-st',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse, Zeitraum von dort übernommen. ${HAUFE_LISTE}`,
  },
  // Thüringen
  {
    id: 'th-mietpreisbremse',
    thema: 'mietpreisbremse',
    land: '16',
    wert: 1,
    einheit: 'flag',
    gebiete: TH_GEBIETE,
    gueltigAb: '2021-02-01',
    gueltigBis: '2027-12-31',
    rechtsgrundlage:
      'Thüringer Mietpreisbegrenzungsverordnung (ThürMietBegrVO) vom 14.01.2021, GVBl. 2021 S. 13, zuletzt geändert am 09.12.2025, nach § 556d Abs. 2 BGB',
    quelleId: 'haufe-mpb-bw-by-th',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: HAUFE_LISTE,
  },
  {
    id: 'th-kappungsgrenze',
    thema: 'kappungsgrenze',
    land: '16',
    wert: 1500,
    einheit: 'bp',
    gebiete: TH_GEBIETE,
    gueltigAb: '2021-02-01',
    gueltigBis: '2027-12-31',
    rechtsgrundlage: 'Thüringer Verordnung nach § 558 Abs. 3 BGB',
    quelleId: 'haufe-kappung-bw-by-th',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND_LAENDER,
    hinweis: `Dieselben Gemeinden wie bei der Mietpreisbremse, Zeitraum von dort übernommen. ${HAUFE_LISTE}`,
  },
];

export const bundesregeln: readonly Bundesregel[] = [
  {
    id: 'bund-mietpreisbremse',
    thema: 'mietpreisbremse',
    wert: 0,
    einheit: 'flag',
    gueltigAb: GUELTIG_AB_UNBEKANNT,
    rechtsgrundlage: '§ 556d Abs. 2 BGB: gilt nur in Gebieten, die eine Landesverordnung festlegt',
    quelleId: 'bgb-556d',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
    hinweis: 'Ohne Landesverordnung keine Mietpreisbremse.',
  },
  {
    id: 'bund-kappungsgrenze',
    thema: 'kappungsgrenze',
    wert: 2000,
    einheit: 'bp',
    gueltigAb: GUELTIG_AB_UNBEKANNT,
    rechtsgrundlage: '§ 558 Abs. 3 Satz 1 BGB: 20 Prozent in drei Jahren',
    quelleId: 'bgb-558',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
  },
  {
    id: 'bund-kuendigungssperrfrist',
    thema: 'kuendigungssperrfrist',
    wert: 3,
    einheit: 'jahre',
    gueltigAb: GUELTIG_AB_UNBEKANNT,
    rechtsgrundlage: '§ 577a Abs. 1 BGB: drei Jahre',
    quelleId: 'bgb-577a',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
  },
  {
    id: 'bund-umwandlung250',
    thema: 'umwandlung250',
    wert: 0,
    einheit: 'flag',
    gueltigAb: GUELTIG_AB_UNBEKANNT,
    rechtsgrundlage: '§ 250 BauGB: Genehmigungspflicht nur in Gebieten, die eine Landesverordnung festlegt',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
    hinweis: 'Ohne Landesverordnung keine Genehmigungspflicht. Gesetzestext nicht selbst als Quelle geführt.',
  },
  {
    id: 'bund-zweckentfremdung',
    thema: 'zweckentfremdung',
    wert: 0,
    einheit: 'flag',
    gueltigAb: GUELTIG_AB_UNBEKANNT,
    rechtsgrundlage: 'Kein Bundesrecht: Zweckentfremdung regeln Länder und Gemeinden',
    quelleId: 'plan-09-fokuslaender',
    sicherheit: 'A',
    status: 'BELEGT',
    stand: STAND,
  },
];

/**
 * Prüfstand je Land und Thema. erfasst: Landesregeln sind eingetragen, wo keine greift, gilt Bundesrecht.
 * keine-verordnung: belegt, dass das Land keine Verordnung hat. ungeprueft: nicht recherchiert oder nur ein Suchtreffer.
 */
export type MietrechtAbdeckung = 'erfasst' | 'keine-verordnung' | 'ungeprueft';

function abdeckungZeile(
  mietpreisbremse: MietrechtAbdeckung,
  kappungsgrenze: MietrechtAbdeckung,
  kuendigungssperrfrist: MietrechtAbdeckung,
  umwandlung250: MietrechtAbdeckung,
  zweckentfremdung: MietrechtAbdeckung,
): Record<MietrechtThema, MietrechtAbdeckung> {
  return { mietpreisbremse, kappungsgrenze, kuendigungssperrfrist, umwandlung250, zweckentfremdung };
}

const E = 'erfasst';
const K = 'keine-verordnung';
const U = 'ungeprueft';

/**
 * Reihenfolge: Mietpreisbremse, Kappungsgrenze, Sperrfrist, § 250 BauGB, Zweckentfremdung.
 * keine-verordnung nur mit Beleg (Haufe): Mietpreisbremse in SH, SL, ST; Kappungsgrenze in SL; § 250 in BB, SN, ST, TH.
 * Sperrfrist in RP, SL, SH nur mit Suchtreffer „keine“, daher ungeprüft. Zweckentfremdung nur in NDS, HB, NRW erfasst.
 */
export const LAND_ABDECKUNG: Readonly<Record<string, Record<MietrechtThema, MietrechtAbdeckung>>> = {
  '01': abdeckungZeile(K, E, U, U, U),
  '02': abdeckungZeile(E, E, E, E, U),
  '03': abdeckungZeile(E, E, E, E, E),
  '04': abdeckungZeile(E, E, E, E, E),
  '05': abdeckungZeile(E, E, E, E, E),
  '06': abdeckungZeile(E, E, E, U, U),
  '07': abdeckungZeile(E, E, U, U, U),
  '08': abdeckungZeile(E, E, E, U, U),
  '09': abdeckungZeile(E, E, E, U, U),
  '10': abdeckungZeile(K, K, U, U, U),
  '11': abdeckungZeile(E, E, E, E, U),
  '12': abdeckungZeile(E, E, U, K, U),
  '13': abdeckungZeile(E, E, U, U, U),
  '14': abdeckungZeile(E, E, U, K, U),
  '15': abdeckungZeile(K, U, U, K, U),
  '16': abdeckungZeile(E, E, U, K, U),
};

/** Länder, deren Mietrecht in dieser Datei geführt wird (alle 16, Abdeckung je Thema in LAND_ABDECKUNG). */
export const ERFASSTE_LAENDER: readonly Land[] = LAENDER;

function abdeckungFuer(landArs: string, thema: MietrechtThema): MietrechtAbdeckung {
  return LAND_ABDECKUNG[landArs]?.[thema] ?? 'ungeprueft';
}

export interface MietrechtThemaLage {
  /** Wahr, wenn eine Landes- oder Gemeinderegel greift. Beim Rückfall auf das Bundesrecht falsch. */
  gilt: boolean;
  wert: number;
  einheit: RegelEinheit;
  regel: RegionalRegel | Bundesregel;
  gueltigAb: string;
  gueltigBis?: string;
  /** Wie weit das Land für dieses Thema geprüft ist (aus LAND_ABDECKUNG). */
  abdeckung: MietrechtAbdeckung;
}

export type MietrechtLage = Record<MietrechtThema, MietrechtThemaLage>;

/** Eintrag trifft, wenn die 12-stellige ARS selbst, ihr 9-stelliger Gemeindeverband oder ihr 5-stelliger Kreis gefuehrt wird. */
function gebietTrifft(gebiet: RegionalesGebiet, gemeindeArs: string): boolean {
  if (gebiet.ars === gemeindeArs) return true;
  const n = gebiet.ars.length;
  return (n === 9 || n === 5) && gebiet.ars === gemeindeArs.slice(0, n);
}

/** Gueltigkeit inklusive Ende, offen wenn kein Ende. Datumsvergleich ueber ISO-Zeichenketten. */
function gueltigAm(regel: { gueltigAb: string; gueltigBis?: string }, stichtag: string): boolean {
  if (regel.gueltigAb > stichtag) return false;
  return regel.gueltigBis === undefined || regel.gueltigBis >= stichtag;
}

function trefferRegel(
  thema: MietrechtThema,
  gemeindeArs: string,
  stichtag: string,
): { regel: RegionalRegel; gebiet: RegionalesGebiet } | undefined {
  let best: { regel: RegionalRegel; gebiet: RegionalesGebiet } | undefined;
  for (const regel of regionaleRegeln) {
    if (regel.thema !== thema || !gueltigAm(regel, stichtag)) continue;
    const gebiet = regel.gebiete.find((g) => gebietTrifft(g, gemeindeArs));
    if (gebiet === undefined) continue;
    if (best === undefined || regel.gueltigAb > best.regel.gueltigAb) best = { regel, gebiet };
  }
  return best;
}

function lage(thema: MietrechtThema, gemeindeArs: string, stichtag: string): MietrechtThemaLage {
  const abdeckung = abdeckungFuer(gemeindeArs.slice(0, 2), thema);
  const treffer = trefferRegel(thema, gemeindeArs, stichtag);
  if (treffer !== undefined) {
    const { regel } = treffer;
    return {
      gilt: true,
      wert: regel.wert,
      einheit: regel.einheit,
      regel,
      gueltigAb: regel.gueltigAb,
      ...(regel.gueltigBis !== undefined ? { gueltigBis: regel.gueltigBis } : {}),
      abdeckung,
    };
  }
  const bund = bundesregeln.find((b) => b.thema === thema);
  if (bund === undefined) throw new Error(`Bundesregel fehlt für ${thema}`);
  return {
    gilt: false,
    wert: bund.wert,
    einheit: bund.einheit,
    regel: bund,
    gueltigAb: bund.gueltigAb,
    ...(bund.gueltigBis !== undefined ? { gueltigBis: bund.gueltigBis } : {}),
    abdeckung,
  };
}

/** Mietrechtliche Lage einer Gemeinde (12-stellige ARS) am Stichtag (ISO-Datum). */
export function mietrechtFuerGemeinde(gemeindeArs: string, stichtag: string): MietrechtLage {
  return {
    mietpreisbremse: lage('mietpreisbremse', gemeindeArs, stichtag),
    kappungsgrenze: lage('kappungsgrenze', gemeindeArs, stichtag),
    kuendigungssperrfrist: lage('kuendigungssperrfrist', gemeindeArs, stichtag),
    umwandlung250: lage('umwandlung250', gemeindeArs, stichtag),
    zweckentfremdung: lage('zweckentfremdung', gemeindeArs, stichtag),
  };
}

export interface MietrechtGebietsLage {
  /** Anzahl der Gemeinden, für die eine Landes- oder Gemeinderegel greift. */
  betroffen: number;
  gesamt: number;
  /** Bis zu drei Namen betroffener Gemeinden (amtliche Namen der Regel). */
  beispiele: string[];
}

export type MietrechtGebietsUebersicht = Record<MietrechtThema, MietrechtGebietsLage>;

const MAX_BEISPIELE = 3;

/** Aggregiert die Lage über die Gemeinden eines Kreises oder Landes (Liste 12-stelliger ARS). */
export function mietrechtFuerGebiet(
  gemeindenArs: readonly string[],
  stichtag: string,
): MietrechtGebietsUebersicht {
  const ergebnis = {} as MietrechtGebietsUebersicht;
  for (const thema of MIETRECHT_THEMEN) {
    const beispiele: string[] = [];
    let betroffen = 0;
    for (const ars of gemeindenArs) {
      const treffer = trefferRegel(thema, ars, stichtag);
      if (treffer === undefined) continue;
      betroffen += 1;
      if (beispiele.length < MAX_BEISPIELE) beispiele.push(treffer.gebiet.name);
    }
    ergebnis[thema] = { betroffen, gesamt: gemeindenArs.length, beispiele };
  }
  return ergebnis;
}
