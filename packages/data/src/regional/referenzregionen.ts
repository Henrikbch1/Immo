/**
 * Kuratierte Referenzregionen: 23 in den Fokusländern (docs/plan/09 §6, Vorschlag, Status DESIGN) mit Marktwerten, soweit
 * Plan 09 §4 Zahlen nennt, und 37 in den übrigen Ländern (`referenzregionenLaender.ts`, Sprint ZL). Archetyp ist ein
 * Lernschwerpunkt, keine Marktaussage.
 */
import type { StatusFlag } from '../schema.ts';
import { referenzregionenLaender } from './referenzregionenLaender.ts';
import type { RegionalesGebiet, SicherheitsStufe } from './typen.ts';

/** Land einer Referenzregion. Die drei Fokusländer behalten ihre Kürzel aus Z3 (NDS, NRW, HB). */
export type ReferenzLand =
  | 'NDS'
  | 'NRW'
  | 'HB'
  | 'SH'
  | 'HH'
  | 'MV'
  | 'BE'
  | 'BB'
  | 'ST'
  | 'SN'
  | 'TH'
  | 'HE'
  | 'RP'
  | 'SL'
  | 'BW'
  | 'BY';

export interface Referenzregion {
  id: string;
  name: string;
  land: ReferenzLand;
  lageklasse: string;
  archetyp: string;
  gebiete: readonly RegionalesGebiet[];
  status: 'DESIGN';
  quelleId: string;
}

const Q = 'plan-09-fokuslaender';

const FOKUSREGIONEN: readonly Referenzregion[] = [
  {
    id: 'R01',
    name: 'Stadt Bremen',
    land: 'HB',
    lageklasse: 'A',
    archetyp: 'Mietpreisbremse, Mietspiegel, Wohnraumschutz, Bremer Haus',
    gebiete: [{ ars: '04011', name: 'Bremen' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R02',
    name: 'Bremerhaven',
    land: 'HB',
    lageklasse: 'B',
    archetyp: 'Kappung 20 %, Straßenbeiträge, schrumpfende Lagen',
    gebiete: [{ ars: '04012', name: 'Bremerhaven' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R03',
    name: 'Hannover',
    land: 'NDS',
    lageklasse: 'A',
    archetyp: 'Zweckentfremdungssatzung, Mietpreisbremse, Hebesatz hoch',
    gebiete: [
      { ars: '032410001001', name: 'Hannover', zuordnung: 'Kreisangehörige Stadt in der Region Hannover' },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R04',
    name: 'Braunschweig',
    land: 'NDS',
    lageklasse: 'B',
    archetyp: 'Mietpreisbremse, Uni- und Industriestadt',
    gebiete: [{ ars: '03101', name: 'Braunschweig' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R05',
    name: 'Osnabrück',
    land: 'NDS',
    lageklasse: 'B',
    archetyp: 'Uni, Wachstum',
    gebiete: [{ ars: '03404', name: 'Osnabrück', zuordnung: 'Kreisfreie Stadt, nicht der Landkreis' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R06',
    name: 'Oldenburg',
    land: 'NDS',
    lageklasse: 'B',
    archetyp: 'teuer für Größe, Uni',
    gebiete: [{ ars: '03403', name: 'Oldenburg (Oldb)', zuordnung: 'Kreisfreie Stadt, nicht der Landkreis' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R07',
    name: 'Göttingen',
    land: 'NDS',
    lageklasse: 'B',
    archetyp: 'Studentenmarkt, Kleinwohnungen',
    gebiete: [
      { ars: '031590016016', name: 'Göttingen', zuordnung: 'Kreisangehörige Stadt im Landkreis Göttingen' },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R08',
    name: 'Wolfsburg',
    land: 'NDS',
    lageklasse: 'B',
    archetyp: 'Ein-Arbeitgeber-Risiko (VW)',
    gebiete: [{ ars: '03103', name: 'Wolfsburg' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R09',
    name: 'Delmenhorst',
    land: 'NDS',
    lageklasse: 'B/C',
    archetyp: 'ohne Mietpreisbremse im Bremer Umland',
    gebiete: [{ ars: '03401', name: 'Delmenhorst' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R10',
    name: 'Weyhe/Stuhr/Achim (Umland HB)',
    land: 'NDS',
    lageklasse: 'C',
    archetyp: 'Pendlerumland, MPB-Gemeinden',
    gebiete: [
      { ars: '032510047047', name: 'Weyhe' },
      { ars: '032510037037', name: 'Stuhr' },
      { ars: '033610001001', name: 'Achim' },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R11',
    name: 'Emsland (Meppen/Lingen)',
    land: 'NDS',
    lageklasse: 'C/D',
    archetyp: 'ländlich, niedrige Preise, Gewerbe',
    gebiete: [
      {
        ars: '03454',
        name: 'Emsland',
        zuordnung: 'Landkreis als Ganzes, Lernorte sind Meppen und Lingen (Ems)',
      },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R12',
    name: 'Cuxhaven / Küste',
    land: 'NDS',
    lageklasse: 'C',
    archetyp: 'Tourismus, Zweitwohnung',
    gebiete: [
      {
        ars: '033520011011',
        name: 'Cuxhaven',
        zuordnung: 'Stadt Cuxhaven, weitere Küstenorte nicht abgegrenzt',
      },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R13',
    name: 'Köln',
    land: 'NRW',
    lageklasse: 'A',
    archetyp: 'teuer, Wohnraumschutzsatzung, Milieuschutz',
    gebiete: [{ ars: '05315', name: 'Köln' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R14',
    name: 'Düsseldorf',
    land: 'NRW',
    lageklasse: 'A',
    archetyp: 'Spitzenpreise, Kaufpreisfaktoren hoch',
    gebiete: [{ ars: '05111', name: 'Düsseldorf' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R15',
    name: 'Münster',
    land: 'NRW',
    lageklasse: 'A/B',
    archetyp: 'Uni, teuer, Satzung',
    gebiete: [{ ars: '05515', name: 'Münster' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R16',
    name: 'Bonn',
    land: 'NRW',
    lageklasse: 'A/B',
    archetyp: 'einheitlicher Hebesatz, Satzung',
    gebiete: [{ ars: '05314', name: 'Bonn' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R17',
    name: 'Dortmund',
    land: 'NRW',
    lageklasse: 'B',
    archetyp: 'Ruhrgebiet, Umbau, Hebesatzstreit',
    gebiete: [{ ars: '05913', name: 'Dortmund' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R18',
    name: 'Essen',
    land: 'NRW',
    lageklasse: 'B',
    archetyp: 'Nord-Süd-Gefälle, Hebesatzstreit',
    gebiete: [{ ars: '05113', name: 'Essen' }],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R19',
    name: 'Duisburg / Gelsenkirchen',
    land: 'NRW',
    lageklasse: 'B/C',
    archetyp: 'Schrottimmobilien, hohe Rendite, hohes Risiko',
    gebiete: [
      { ars: '05112', name: 'Duisburg' },
      { ars: '05513', name: 'Gelsenkirchen' },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R20',
    name: 'Bielefeld / Paderborn',
    land: 'NRW',
    lageklasse: 'B',
    archetyp: 'Mittelstadt, Uni',
    gebiete: [
      { ars: '05711', name: 'Bielefeld' },
      { ars: '057740032032', name: 'Paderborn', zuordnung: 'Kreisangehörige Stadt im Kreis Paderborn' },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R21',
    name: 'Aachen',
    land: 'NRW',
    lageklasse: 'B',
    archetyp: 'Studentenmarkt, Grenzlage',
    gebiete: [
      { ars: '053340002002', name: 'Aachen', zuordnung: 'Kreisangehörige Stadt in der Städteregion Aachen' },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R22',
    name: 'Sauerland/Siegerland (Hagen, Siegen)',
    land: 'NRW',
    lageklasse: 'C',
    archetyp: 'Bevölkerungsrückgang',
    gebiete: [
      { ars: '05914', name: 'Hagen' },
      {
        ars: '059700040040',
        name: 'Siegen',
        zuordnung: 'Kreisangehörige Stadt im Kreis Siegen-Wittgenstein',
      },
    ],
    status: 'DESIGN',
    quelleId: Q,
  },
  {
    id: 'R23',
    name: 'Eifel / Kreis Euskirchen',
    land: 'NRW',
    lageklasse: 'D',
    archetyp: 'ländlich, Hochwasserrisiko (Ahr/Erft) als Lernfall',
    gebiete: [{ ars: '05366', name: 'Euskirchen', zuordnung: 'Kreis als Ganzes' }],
    status: 'DESIGN',
    quelleId: Q,
  },
];

/** Alle Referenzregionen des Spiels: die Fokusländer (R01 bis R23) und die übrigen 13 Länder (R24 bis R60). */
export const referenzregionen: readonly Referenzregion[] = [...FOKUSREGIONEN, ...referenzregionenLaender];

/** Marktwert einer Referenzregion. Geld in Cent je Quadratmeter (Integer). */
export interface Marktwert {
  regionId: string;
  kennzahl: 'etwKaufpreis' | 'angebotsmiete';
  segment: string;
  /** Wofür der Wert steht. Die Welt rechnet mit Bestandswohnungen, Neubaupreise zeigt nur das Regionsprofil (ZL). */
  gilt: 'BESTAND' | 'NEUBAU';
  /** Cent je m². Bei Spannen die Mitte. */
  wert: number;
  spanne?: { min: number; max: number };
  stand: string;
  bezugsjahr?: number;
  quelleId: string;
  sicherheit: SicherheitsStufe;
  status: StatusFlag;
  luecke?: string;
  hinweis?: string;
}

const STAND = '2026-11-27';
const NRW_BERICHT = 'Grundstücksmarktbericht NRW 2026, Werte laut Plan 09 §4, nicht amtlich geprüft';
const LSA_BERICHT =
  'Aus einer Pressemitteilung des Landes, gelesen nur als Suchauszug. Die Quelle nennt keine Spanne, deshalb Minimum und Maximum gleich dem Wert.';

export const marktwerte: readonly Marktwert[] = [
  {
    regionId: 'R14',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Erstverkauf, mittlere Lage',
    gilt: 'NEUBAU',
    wert: 704000,
    stand: STAND,
    bezugsjahr: 2025,
    quelleId: Q,
    sicherheit: 'B',
    status: 'BELEGT',
    hinweis: NRW_BERICHT,
  },
  {
    regionId: 'R15',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Erstverkauf, mittlere Lage',
    gilt: 'NEUBAU',
    wert: 661500,
    stand: STAND,
    bezugsjahr: 2025,
    quelleId: Q,
    sicherheit: 'B',
    status: 'BELEGT',
    hinweis: NRW_BERICHT,
  },
  {
    regionId: 'R13',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Erstverkauf, mittlere Lage',
    gilt: 'NEUBAU',
    wert: 649000,
    stand: STAND,
    bezugsjahr: 2025,
    quelleId: Q,
    sicherheit: 'B',
    status: 'BELEGT',
    hinweis: NRW_BERICHT,
  },
  {
    regionId: 'R16',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Erstverkauf, mittlere Lage',
    gilt: 'NEUBAU',
    wert: 629500,
    stand: STAND,
    bezugsjahr: 2025,
    quelleId: Q,
    sicherheit: 'B',
    status: 'BELEGT',
    hinweis: NRW_BERICHT,
  },
  {
    regionId: 'R17',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Neubau',
    gilt: 'NEUBAU',
    wert: 455000,
    stand: STAND,
    bezugsjahr: 2025,
    quelleId: Q,
    sicherheit: 'B',
    status: 'BELEGT',
    hinweis: `${NRW_BERICHT}, Quelle nennt etwa 4.550 Euro je m²`,
  },
  {
    regionId: 'R01',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Weiterverkauf, Durchschnitt',
    gilt: 'BESTAND',
    wert: 252000,
    spanne: { min: 252000, max: 252000 },
    stand: STAND,
    quelleId: Q,
    sicherheit: 'C',
    status: 'GESCHAETZT',
    luecke: 'LR-63',
    hinweis:
      'Vault-Wert, Sicherheit C. Die Quelle nennt keine Spanne, deshalb Minimum und Maximum gleich dem Wert.',
  },
  {
    regionId: 'R01',
    kennzahl: 'angebotsmiete',
    segment: 'Angebotsmiete, Mitte der Spanne',
    gilt: 'BESTAND',
    wert: 1150,
    spanne: { min: 1050, max: 1250 },
    stand: STAND,
    quelleId: Q,
    sicherheit: 'C',
    status: 'GESCHAETZT',
    luecke: 'LR-63',
    hinweis: 'Quelle nennt etwa 10,5 bis 12,5 Euro je m². Wert ist die Mitte der Spanne.',
  },
  {
    regionId: 'R35',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Weiterverkauf, Durchschnitt',
    gilt: 'BESTAND',
    wert: 206000,
    spanne: { min: 206000, max: 206000 },
    stand: '2025-06-05',
    quelleId: 'lsa-grundstuecksmarkt-2025',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    luecke: 'LR-63',
    hinweis: LSA_BERICHT,
  },
  {
    regionId: 'R36',
    kennzahl: 'etwKaufpreis',
    segment: 'ETW Weiterverkauf, Durchschnitt',
    gilt: 'BESTAND',
    wert: 170000,
    spanne: { min: 170000, max: 170000 },
    stand: '2025-06-05',
    quelleId: 'lsa-grundstuecksmarkt-2025',
    sicherheit: 'C',
    status: 'GESCHAETZT',
    luecke: 'LR-63',
    hinweis: LSA_BERICHT,
  },
];

/** Referenzregion, in der die ARS liegt. Ein Eintrag trifft auch, wenn er ein Kreis ist und die ARS darunter liegt. */
export function referenzregionFuer(ars: string): Referenzregion | undefined {
  return referenzregionen.find((r) => r.gebiete.some((g) => ars.startsWith(g.ars)));
}
