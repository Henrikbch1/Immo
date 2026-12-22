/** Frei erfundene Namen der Kontakte, nur mit Initiale (neutral, keine echten Personen oder Firmen): fest je Spiel (Seed) und Kontakt, nicht gespeichert. */
import { strom } from '../kern/zufall.ts';

const INITIALEN = 'ABCDEFGHIJKLMNOPRSTUVW';
const NACHNAMEN = [
  'Ahlers',
  'Behrens',
  'Cordes',
  'Dierks',
  'Ehlers',
  'Feldmann',
  'Gerdes',
  'Hagen',
  'Imhoff',
  'Janssen',
  'Kruse',
  'Lindner',
  'Meinert',
  'Nolte',
  'Ohlsen',
  'Petersen',
  'Reimers',
  'Seidel',
  'Thomsen',
  'Wendt',
] as const;

export function kontaktName(seed: string, id: string): string {
  const z = strom(seed, 'NETZWERK', 'name', id);
  const vor = INITIALEN.charAt(z.ganz(0, INITIALEN.length - 1, 0));
  const nach = NACHNAMEN[z.ganz(0, NACHNAMEN.length - 1, 1)] as string;
  return `${vor}. ${nach}`;
}
