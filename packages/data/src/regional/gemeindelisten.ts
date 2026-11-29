/**
 * Gemeindelisten der Mieterschutzverordnungen (docs/research/25 §2.1, §2.2, §2.3), abgebildet auf amtliche
 * Regionalschluessel (VG250-EW, Stand 31.12.2025). Namen sind die amtlichen Namen der VG250.
 * Erzeugt aus den Listen in Datei 25 (Zeile 48 NDS, Zeile 61 NRW) und geprueft am Gebietsstand.
 */
import type { RegionalesGebiet } from './typen.ts';

const SAMTGEMEINDE = 'Samtgemeinde als Ganzes, Abgrenzung unsicher';
const BIENENBUETTEL =
  'Im Gebietsstand eine Einheitsgemeinde, in der Quelle als Samtgemeinde genannt, Abgrenzung unsicher';

/** 57 Einheits- und Samtgemeinden (Haufe, Sicherheit B; Primaerliste nicht lesbar). */
export const NDS_GEBIETE: readonly RegionalesGebiet[] = [
  { ars: '033610001001', name: 'Achim' },
  { ars: '033550001001', name: 'Adendorf' },
  { ars: '034590006006', name: 'Bad Rothenfelde' },
  { ars: '034510002002', name: 'Bad Zwischenahn' },
  { ars: '034520002002', name: 'Baltrum' },
  { ars: '033555402', name: 'Bardowick', zuordnung: SAMTGEMEINDE },
  { ars: '033600004004', name: 'Bienenbüttel', zuordnung: BIENENBUETTEL },
  { ars: '033550009009', name: 'Bleckede' },
  { ars: '034570002002', name: 'Borkum' },
  { ars: '031590007007', name: 'Bovenden' },
  { ars: '031010000000', name: 'Braunschweig' },
  { ars: '033530005005', name: 'Buchholz in der Nordheide' },
  { ars: '033590010010', name: 'Buxtehude' },
  { ars: '033520011011', name: 'Cuxhaven' },
  { ars: '034540010010', name: 'Emsbüren' },
  { ars: '032410005005', name: 'Garbsen' },
  { ars: '033555404', name: 'Gellersen', zuordnung: SAMTGEMEINDE },
  { ars: '031590016016', name: 'Göttingen' },
  { ars: '033535402', name: 'Hanstedt', zuordnung: SAMTGEMEINDE },
  { ars: '032410001001', name: 'Hannover' },
  { ars: '034580009009', name: 'Hatten' },
  { ars: '032410007007', name: 'Hemmingen' },
  { ars: '032540021021', name: 'Hildesheim' },
  { ars: '033555405', name: 'Ilmenau', zuordnung: SAMTGEMEINDE },
  { ars: '032410008008', name: 'Isernhagen' },
  { ars: '034520013013', name: 'Juist' },
  { ars: '032410009009', name: 'Laatzen' },
  { ars: '034620007007', name: 'Langeoog' },
  { ars: '032410010010', name: 'Langenhagen' },
  { ars: '034570013013', name: 'Leer (Ostfriesland)' },
  { ars: '033560005005', name: 'Lilienthal' },
  { ars: '034540032032', name: 'Lingen (Ems)' },
  { ars: '033550022022', name: 'Lüneburg' },
  { ars: '033530026026', name: 'Neu Wulmstorf' },
  { ars: '034520019019', name: 'Norden' },
  { ars: '034520020020', name: 'Norderney' },
  { ars: '034560015015', name: 'Nordhorn' },
  { ars: '034030000000', name: 'Oldenburg (Oldb)' },
  { ars: '034040000000', name: 'Osnabrück' },
  { ars: '033555406', name: 'Ostheide', zuordnung: SAMTGEMEINDE },
  { ars: '033610009009', name: 'Oyten' },
  { ars: '034510005005', name: 'Rastede' },
  { ars: '033570039039', name: 'Rotenburg (Wümme)' },
  { ars: '033530031031', name: 'Seevetal' },
  { ars: '032410015015', name: 'Seelze' },
  { ars: '034620014014', name: 'Spiekeroog' },
  { ars: '033590038038', name: 'Stade' },
  { ars: '032510037037', name: 'Stuhr' },
  { ars: '033535406', name: 'Tostedt', zuordnung: SAMTGEMEINDE },
  { ars: '033600025025', name: 'Uelzen' },
  { ars: '034550021021', name: 'Wangerooge' },
  { ars: '032410019019', name: 'Wedemark' },
  { ars: '032510047047', name: 'Weyhe' },
  { ars: '033510024024', name: 'Winsen (Aller)' },
  { ars: '033530040040', name: 'Winsen (Luhe)' },
  { ars: '031030000000', name: 'Wolfsburg' },
  { ars: '032410021021', name: 'Wunstorf' },
];

/** 57 Gemeinden der Anlage zur MietSchVO NRW (Sicherheit A). */
export const NRW_GEBIETE: readonly RegionalesGebiet[] = [
  { ars: '053340002002', name: 'Aachen' },
  { ars: '053820004004', name: 'Alfter' },
  { ars: '057740008008', name: 'Bad Lippspringe' },
  { ars: '053620008008', name: 'Bergheim' },
  { ars: '053780004004', name: 'Bergisch Gladbach' },
  { ars: '057110000000', name: 'Bielefeld' },
  { ars: '053140000000', name: 'Bonn' },
  { ars: '053820012012', name: 'Bornheim' },
  { ars: '053620012012', name: 'Brühl' },
  { ars: '051620004004', name: 'Dormagen' },
  { ars: '059130000000', name: 'Dortmund' },
  { ars: '053580008008', name: 'Düren' },
  { ars: '051110000000', name: 'Düsseldorf' },
  { ars: '053620016016', name: 'Elsdorf' },
  { ars: '053620020020', name: 'Erftstadt' },
  { ars: '051580004004', name: 'Erkrath' },
  { ars: '053620024024', name: 'Frechen' },
  { ars: '055660012012', name: 'Greven' },
  { ars: '051620008008', name: 'Grevenbroich' },
  { ars: '057540016016', name: 'Harsewinkel' },
  { ars: '053820020020', name: 'Hennef (Sieg)' },
  { ars: '051580016016', name: 'Hilden' },
  { ars: '053620028028', name: 'Hürth' },
  { ars: '051620016016', name: 'Kaarst' },
  { ars: '051660012012', name: 'Kempen' },
  { ars: '053620032032', name: 'Kerpen' },
  { ars: '051620020020', name: 'Korschenbroich' },
  { ars: '053150000000', name: 'Köln' },
  { ars: '053820024024', name: 'Königswinter' },
  { ars: '051140000000', name: 'Krefeld' },
  { ars: '051580020020', name: 'Langenfeld (Rhld.)' },
  { ars: '053780016016', name: 'Leichlingen (Rhld.)' },
  { ars: '053160000000', name: 'Leverkusen' },
  { ars: '053820028028', name: 'Lohmar' },
  { ars: '055660048048', name: 'Lotte' },
  { ars: '053820032032', name: 'Meckenheim' },
  { ars: '051620022022', name: 'Meerbusch' },
  { ars: '051580026026', name: 'Monheim am Rhein' },
  { ars: '055150000000', name: 'Münster' },
  { ars: '051620024024', name: 'Neuss' },
  { ars: '053820044044', name: 'Niederkassel' },
  { ars: '055700032032', name: 'Ostbevern' },
  { ars: '053780024024', name: 'Overath' },
  { ars: '057740032032', name: 'Paderborn' },
  { ars: '053620036036', name: 'Pulheim' },
  { ars: '051580028028', name: 'Ratingen' },
  { ars: '053820048048', name: 'Rheinbach' },
  { ars: '053780028028', name: 'Rösrath' },
  { ars: '051620028028', name: 'Rommerskirchen' },
  { ars: '053820056056', name: 'Sankt Augustin' },
  { ars: '053820060060', name: 'Siegburg' },
  { ars: '053820064064', name: 'Swisttal' },
  { ars: '055700044044', name: 'Telgte' },
  { ars: '053820068068', name: 'Troisdorf' },
  { ars: '053820072072', name: 'Wachtberg' },
  { ars: '053660040040', name: 'Weilerswist' },
  { ars: '053620040040', name: 'Wesseling' },
];
/** Stadtgemeinde Bremen, ohne Bremerhaven (Datei 25 §2.3). */
export const HB_GEBIETE: readonly RegionalesGebiet[] = [{ ars: '040110000000', name: 'Bremen' }];

/** Namen, die sich nicht ohne Annahme einem Gebiet zuordnen lassen. Hier nicht geraten, sondern offen gefuehrt. */
export interface OffeneZuordnung {
  name: string;
  land: '03' | '04' | '05';
  grund: string;
  gewaehlt?: string;
}

export const offeneZuordnungen: readonly OffeneZuordnung[] = [
  {
    name: 'Hanstedt',
    land: '03',
    grund:
      'Im Gebietsstand gibt es die Samtgemeinde Hanstedt (Landkreis Harburg) und zwei Gemeinden Hanstedt. Die Quelle nennt Hanstedt als Samtgemeinde im Landkreis Lüneburg oder Harburg.',
    gewaehlt: '033535402',
  },
  {
    name: 'Bienenbüttel',
    land: '03',
    grund:
      'Die Quelle zählt Bienenbüttel zu den Samtgemeinden. Im Gebietsstand 31.12.2025 gibt es nur die Einheitsgemeinde im Landkreis Uelzen.',
    gewaehlt: '033600004004',
  },
  {
    name: 'Bardowick, Gellersen, Ilmenau, Ostheide, Tostedt',
    land: '03',
    grund:
      'Samtgemeinde als Ganzes geführt. Ob die Verordnung alle Mitgliedsgemeinden erfasst, ist nicht am Primärtext belegt.',
  },
];
