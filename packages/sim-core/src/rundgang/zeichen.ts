/**
 * Zeichen an den Stellen (ZR, 02 §2.4). Liest die verdeckte Wahrheit und darf deshalb nur von Befehlen und Engines benutzt werden; die
 * Oberfläche bekommt das Ergebnis erst, wenn du hingesehen hast (INV-09). Zufall aus `INSPECTION` mit Schlüssel Angebot,
 * `rundgang`, Stelle: Reihenfolge, Monat und Neuladen ändern nichts.
 */
import type { Angebot, Mangel } from '../angebote/typen.ts';
import { bauteilVorKauf } from '../gebaeude/bauteile.ts';
import { strom } from '../kern/zufall.ts';
import { bauteilZu } from '../maengel/bauteil.ts';
import { pw } from '../parameter/parameter.ts';
import { feuchteOrte, istMessung, merkmalZu, STELLE_BAUTEIL } from './stellen.ts';
import type { Blick, Stelle, ZeichenStufe } from './typen.ts';

const EINS = 10_000;

/** Wo sich ein Feuchteschaden zeigen kann: an einer oder zwei Stellen, fest je Angebot. */
export function feuchteStellen(a: Pick<Angebot, 'id' | 'objektart'>, seed: string): Stelle[] {
  const z = strom(seed, 'INSPECTION', a.id, 'rundgang', 'feuchte');
  const orte = feuchteOrte(a.objektart);
  const n = orte.length;
  const erste = z.ganz(0, n - 1, 0);
  const liste: Stelle[] = [orte[erste] as Stelle];
  if (z.ganz(0, EINS - 1, 1) < pw('rundgang.feuchte.zweiteStelle'))
    liste.push(orte[(erste + 1 + z.ganz(0, n - 2, 2)) % n] as Stelle);
  return liste;
}

/** Mangel, der hinter einem Zeichen an dieser Stelle stecken kann. */
export function mangelAn(
  a: Pick<Angebot, 'id' | 'objektart' | 'wahr'>,
  stelle: Stelle,
  seed: string,
): Mangel | undefined {
  const feucht = a.wahr.maengel.find((m) => m.code === 'FEUCHTE');
  if (feucht && feuchteStellen(a, seed).includes(stelle)) return feucht;
  const typ = STELLE_BAUTEIL[stelle];
  return typ && a.wahr.maengel.find((m) => bauteilZu(m) === typ);
}

/** Was du an der Stelle siehst. */
export function blickAuf(
  a: Pick<Angebot, 'id' | 'eingestellt' | 'objektart' | 'wahr'>,
  stelle: Stelle,
  seed: string,
): Blick {
  const z = strom(seed, 'INSPECTION', a.id, 'rundgang', stelle);
  const variante = z.ganz(0, pw('rundgang.varianten') - 1, 1);
  if (istMessung(stelle)) return { stufe: 'UNAUFFAELLIG', variante };
  const mangel = mangelAn(a, stelle, seed);
  const u = z.ganz(0, EINS - 1, 0);
  // Wo kein großer Posten möglich ist, gibt es höchstens einen Hinweis.
  const deutlich = mangel
    ? pw('rundgang.mangel.deutlich')
    : merkmalZu(stelle, a.objektart) === null
      ? 0
      : pw('rundgang.harmlos.deutlich');
  const hinweis = pw(mangel ? 'rundgang.mangel.hinweis' : 'rundgang.harmlos.hinweis');
  const stufe: ZeichenStufe = u < deutlich ? 'DEUTLICH' : u < deutlich + hinweis ? 'HINWEIS' : 'UNAUFFAELLIG';
  // In der Wohnung gehört beides der Gemeinschaft: Undichte Leitungen zeigen sich am Rohr oder als nasse Wand, der Ort verrät also nichts.
  // Im eigenen Haus gäbe es zu harmlosen Rohren keinen Mangel, dort sitzt ein harmloses Zeichen immer an der Wand.
  const etw = a.objektart === 'ETW';
  const rohre = etw ? z.ganz(0, 1, 2) === 1 : mangel !== undefined && mangel.code !== 'FEUCHTE';
  return {
    stufe,
    variante,
    ...(stelle === 'HEIZUNG' ? { einbauJahr: bauteilVorKauf(a, seed, 'HEIZUNG').einbauJahr } : {}),
    ...(stelle === 'KELLER' && stufe !== 'UNAUFFAELLIG' ? { wo: rohre ? 'ROHRE' : 'WAND' } : {}),
  };
}

/** Zweiter Blick auf ein Zeichen: Er liegt meistens richtig (`rundgang.genauer.treffer`). */
export function genauerHinsehen(
  a: Pick<Angebot, 'id' | 'objektart' | 'wahr'>,
  stelle: Stelle,
  blick: Blick,
  seed: string,
): Blick {
  if (blick.stufe === 'UNAUFFAELLIG') return blick;
  const richtig =
    strom(seed, 'INSPECTION', a.id, 'rundgang', stelle, 'genauer').ganz(0, EINS - 1, 0) <
    pw('rundgang.genauer.treffer');
  const schaden = mangelAn(a, stelle, seed) !== undefined;
  return { ...blick, genauer: schaden === richtig ? 'SCHADEN' : 'HARMLOS' };
}
