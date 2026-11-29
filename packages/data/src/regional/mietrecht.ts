/**
 * Landes- und Gemeinderegeln im Mietrecht (Sprint Z4, docs/research/25, docs/plan/09 §2).
 * Gueltigkeit wird ueber ISO-Zeichenketten verglichen (kein Date). Keine Rechtsberatung: nur Fakten mit Quelle.
 * Fachzahlen stehen nur in den Datentabellen dieser Datei.
 */
import type { StatusFlag } from '../schema.ts';
import { HB_GEBIETE, NDS_GEBIETE, NRW_GEBIETE } from './gemeindelisten.ts';
import { GUELTIG_AB_UNBEKANNT, type Land, type RegionalesGebiet, type SicherheitsStufe } from './typen.ts';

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
    gueltigBis: '2031-12-31',
    rechtsgrundlage: 'Niedersächsische Mieterschutzverordnung, § 577a Abs. 2 BGB',
    quelleId: 'haufe-nds-gemeindeliste',
    sicherheit: 'B',
    status: 'ABGELEITET',
    stand: STAND,
    hinweis: `Beginn aus dem Inkrafttreten der Verordnung abgeleitet. Die zehn Jahre aus dem Gesetz sind nur die Höchstdauer. ${SG_HINWEIS}`,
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
    rechtsgrundlage: 'Mietenbegrenzungsverordnung, Brem.GBl. 2025 Nr. 127, nach § 556d Abs. 2 BGB',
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
    sicherheit: 'C',
    status: 'GESCHAETZT',
    stand: STAND,
    hinweis:
      'Laufzeit aus Sekundärquelle, Ausfertigungsdatum offen (6. oder 16. August 2024). Nur die Stadtgemeinde Bremen.',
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

export interface MietrechtThemaLage {
  /** Wahr, wenn eine Landes- oder Gemeinderegel greift. Beim Rückfall auf das Bundesrecht falsch. */
  gilt: boolean;
  wert: number;
  einheit: RegelEinheit;
  regel: RegionalRegel | Bundesregel;
  gueltigAb: string;
  gueltigBis?: string;
}

export type MietrechtLage = Record<MietrechtThema, MietrechtThemaLage>;

/** Eintrag trifft, wenn die 12-stellige ARS selbst oder ihr 9-stelliger Gemeindeverband gefuehrt wird. */
function gebietTrifft(gebiet: RegionalesGebiet, gemeindeArs: string): boolean {
  return gebiet.ars === gemeindeArs || (gebiet.ars.length === 9 && gebiet.ars === gemeindeArs.slice(0, 9));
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
