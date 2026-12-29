/** Antworten am Telefon (Z27 T2): reine Funktion aus Seed und Angebot, eigener Strom. Ändert kein Angebot und kein Merkmal (INV-16). */
import type { Angebot, VerkaeuferMotiv } from '../angebote/typen.ts';
import { type StromName, strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import {
  type Antwort,
  type Frage,
  GRUND_ANTWORTEN,
  LAGE_ANTWORTEN,
  type LageAntwort,
  type MieteAntwort,
  PREIS_ANTWORTEN,
  type ZustandAntwort,
} from './typen.ts';

const EINS = 10_000;
const STROM: StromName = 'TELEFON';

/** Wahl nach Anteilen in Basispunkten; was durch die Reihe fällt, nimmt den letzten Eintrag. */
function waehle<T>(liste: readonly T[], anteil: (x: T) => number, u: number): T {
  let rest = u * EINS;
  for (const x of liste) {
    rest -= anteil(x);
    if (rest < 0) return x;
  }
  return liste.at(-1) as T;
}

/** Weiß der Gefragte es, nennt er es, und sagt er die Wahrheit? */
function auskunft(
  problem: boolean,
  motiv: VerkaeuferMotiv,
  u: number,
  v: number,
): 'JA' | 'NEIN' | 'UNSICHER' {
  if (u * EINS < pw(motiv === 'ERBE' ? 'acq.telefon.unsicher.erbe' : 'acq.telefon.unsicher'))
    return 'UNSICHER';
  return v * EINS < pw(problem ? 'acq.telefon.nennt' : 'acq.telefon.vorsicht') ? 'JA' : 'NEIN';
}

const hatRueckstand = (a: Angebot): boolean =>
  a.wahr.maengel.some((m) => m.code === 'MIETRUECKSTAND') ||
  (a.wahr.einheiten ?? []).some((e) => e.rueckstandCent > 0);

/** Was ein Verkäufer unter Zustand versteht: Bauteil am Ende, Feuchte oder eine beschlossene Sonderumlage. */
const hatBauproblem = (a: Angebot): boolean =>
  a.wahr.maengel.some((m) => m.code === 'GEWERK' || m.code === 'FEUCHTE' || m.code === 'SONDERUMLAGE');

function lage(a: Angebot, u: number): LageAntwort {
  const abstand = a.wahr.mikrolageBp - EINS;
  const grenze = pw('acq.telefon.lage.abstand');
  const stufe = abstand > grenze ? 0 : abstand < -grenze ? 2 : 1;
  const besser = u * EINS < pw('acq.telefon.lage.geschoent') ? 1 : 0;
  return LAGE_ANTWORTEN[Math.max(0, stufe - besser)] as LageAntwort;
}

export function antwortAuf(a: Angebot, frage: Frage, seed: string): Antwort {
  const z = strom(seed, STROM, a.id, frage);
  const { motiv } = a.verkaeufer;
  switch (frage) {
    case 'GRUND':
      return {
        frage,
        code: waehle(GRUND_ANTWORTEN, (c) => pw(`acq.telefon.grund.${motiv}.${c}`), z.zahl(0)),
      };
    case 'PREIS':
      return {
        frage,
        code: waehle(PREIS_ANTWORTEN, (c) => pw(`acq.telefon.preis.${motiv}.${c}`), z.zahl(0)),
      };
    case 'MIETE': {
      const x = auskunft(hatRueckstand(a), motiv, z.zahl(0), z.zahl(1));
      const code: MieteAntwort = x === 'JA' ? 'SPAETER' : x === 'NEIN' ? 'PUENKTLICH' : 'UNSICHER';
      return { frage, code };
    }
    case 'ZUSTAND': {
      const x = auskunft(hatBauproblem(a), motiv, z.zahl(0), z.zahl(1));
      const code: ZustandAntwort = x === 'JA' ? 'STEHT_AN' : x === 'NEIN' ? 'NICHTS' : 'UNSICHER';
      return { frage, code };
    }
    case 'LAGE':
      return { frage, code: lage(a, z.zahl(0)) };
  }
}

/** Welche Fassung des Satzes du hörst (0 bis `acq.telefon.varianten` − 1). */
export function antwortVariante(a: Pick<Angebot, 'id'>, frage: Frage, seed: string): number {
  return strom(seed, STROM, a.id, frage, 'text').ganz(0, pw('acq.telefon.varianten') - 1);
}
