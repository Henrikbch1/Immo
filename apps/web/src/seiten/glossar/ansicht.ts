/**
 * Ansicht des Glossars (03 S-34, Z20 T2): Register A bis Z, Suche über Wort und Synonyme, Detail mit Verwandten.
 * Rechnet nichts; Inhalt kommt aus `@immo/content`.
 */
import { type Begriff, begriffPerId, GLOSSAR, normalisiere, sucheBegriffe } from '@immo/content';
import { formatMonatLang } from '@immo/ui';

export const BUCHSTABEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/** Begriffe, die mit einer Ziffer beginnen (15-Prozent-Grenze), stehen unter „0 bis 9“. */
export const ZIFFERN = '0 bis 9';

export interface Gruppe {
  zeichen: string;
  begriffe: Begriff[];
}

export function anfang(b: Begriff): string {
  const z = normalisiere(b.wort).charAt(0).toUpperCase();
  return /[0-9]/.test(z) ? ZIFFERN : z;
}

export interface GlossarAnsicht {
  gruppen: Gruppe[];
  /** Register: jedes Zeichen mit der Angabe, ob es in der aktuellen Liste Einträge hat. */
  register: Array<{ zeichen: string; belegt: boolean }>;
  treffer: number;
}

export function glossarAnsicht(suche: string, begriffe: readonly Begriff[] = GLOSSAR): GlossarAnsicht {
  const liste = suche.trim() ? sucheBegriffe(suche, begriffe) : [...begriffe];
  const gruppen: Gruppe[] = [];
  // Bei einer Suche bleibt die Rangfolge (exakte Treffer zuerst) und es gibt keine Gruppen nach Buchstaben.
  if (suche.trim()) gruppen.push({ zeichen: '', begriffe: liste });
  else
    for (const b of liste) {
      const z = anfang(b);
      const g = gruppen.find((x) => x.zeichen === z);
      if (g) g.begriffe.push(b);
      else gruppen.push({ zeichen: z, begriffe: [b] });
    }
  const belegt = new Set(liste.map(anfang));
  return {
    gruppen,
    register: [...(belegt.has(ZIFFERN) ? [ZIFFERN] : []), ...BUCHSTABEN].map((zeichen) => ({
      zeichen,
      belegt: belegt.has(zeichen),
    })),
    treffer: liste.length,
  };
}

export function ankerVon(zeichen: string): string {
  return zeichen === ZIFFERN ? 'glossar-ziffern' : `glossar-${zeichen.toLowerCase()}`;
}

export interface DetailAnsicht {
  begriff: Begriff;
  verwandt: Begriff[];
  /** Begriffe, die auf diesen verweisen (Rückverweise), ohne die schon genannten Verwandten. */
  rueckverweise: Begriff[];
}

export function detailAnsicht(id: string, begriffe: readonly Begriff[] = GLOSSAR): DetailAnsicht | null {
  const b = begriffe.find((x) => x.id === id) ?? null;
  if (!b) return null;
  const verwandt = b.verwandt.flatMap((v) => begriffPerId(v) ?? []);
  const schon = new Set([b.id, ...b.verwandt]);
  const rueckverweise = begriffe.filter((x) => !schon.has(x.id) && x.verwandt.includes(b.id));
  return { begriff: b, verwandt, rueckverweise };
}

/** Vault-Wikilink als lesbarer Name: „[[Selbst-abzahlende-Immobilie]]“ wird „Selbst abzahlende Immobilie“. */
export function vaultName(link: string): string {
  return link.replace(/^\[\[|\]\]$/g, '').replace(/-/g, ' ');
}

/** Stand „2026-09“ oder „2026-09-27“ als „September 2026“. */
export function standText(stand: string): string {
  const [j, m] = stand.split('-').map(Number);
  return j && m ? formatMonatLang(j, m) : stand;
}
