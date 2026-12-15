/**
 * Glossar (Z20 T1): Lader mit Schema und Linter, Suche über Wort und Synonyme. Ein Glossar, eine Quelle
 * (`daten/glossar.json`); das alte Glossar im Datenpaket ist nur IC-Exportformat.
 */
import roh from '../daten/glossar.json' with { type: 'json' };
import { lintInhalt } from './linter.ts';
import { Begriff } from './schema/glossar.ts';

export class InhaltFehler extends Error {
  readonly meldungen: string[];
  constructor(was: string, meldungen: string[]) {
    super(`${was} verletzt den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'InhaltFehler';
    this.meldungen = meldungen;
  }
}

/** Normalform für Suche und Eindeutigkeit: klein, ohne Akzente, ß als ss, Bindestriche und Leerzeichen gleich. */
export function normalisiere(t: string): string {
  return t
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[-\s]+/g, ' ')
    .trim();
}

function saetze(t: string): number {
  return t.split(/[.!?](\s|$)/).filter((x) => x && x.trim().length > 1).length;
}

export function lintGlossar(begriffe: readonly Begriff[]): string[] {
  const m: string[] = [];
  const ids = new Set(begriffe.map((b) => b.id));
  const woerter = new Map<string, string>();
  for (const b of begriffe) {
    const p = (t: string) => m.push(`${b.id}: ${t}`);
    for (const w of [b.wort, ...b.synonyme]) {
      const n = normalisiere(w);
      const schon = woerter.get(n);
      if (schon && schon !== b.id) p(`„${w}“ gehört schon zu ${schon}`);
      woerter.set(n, b.id);
    }
    if (saetze(b.kurz) > 3) p('kurz hat mehr als drei Sätze');
    for (const v of b.verwandt) {
      if (v === b.id) p('verwandt mit sich selbst');
      else if (!ids.has(v)) p(`verwandter Begriff ${v} existiert nicht`);
    }
    const texte: Array<[string, string]> = [
      ['wort', b.wort],
      ['kurz', b.kurz],
      ...b.synonyme.map((s, i): [string, string] => [`synonyme.${i}`, s]),
      ...(b.formel
        ? ([
            ['formel.text', b.formel.text],
            ['formel.beispiel', b.formel.beispiel],
          ] as Array<[string, string]>)
        : []),
    ];
    for (const [pfad, t] of texte) for (const f of lintInhalt(t)) p(`${pfad}: ${f}`);
  }
  if (ids.size !== begriffe.length) m.push('Begriff-ID doppelt');
  return m;
}

export function ladeGlossar(daten: readonly unknown[]): Begriff[] {
  const meldungen: string[] = [];
  const begriffe: Begriff[] = [];
  daten.forEach((d, i) => {
    const r = Begriff.safeParse(d);
    if (r.success) begriffe.push(r.data);
    else for (const x of r.error.issues) meldungen.push(`glossar[${i}]/${x.path.join('.')}: ${x.message}`);
  });
  meldungen.push(...lintGlossar(begriffe));
  if (meldungen.length > 0) throw new InhaltFehler('Glossar', meldungen);
  return begriffe.sort((a, b) => normalisiere(a.wort).localeCompare(normalisiere(b.wort), 'de'));
}

export const GLOSSAR: readonly Begriff[] = ladeGlossar(roh);
const PER_ID = new Map(GLOSSAR.map((b) => [b.id, b]));

export function begriffPerId(id: string): Begriff | undefined {
  return PER_ID.get(id);
}

/**
 * Suche über Wort und Synonyme (S-34: „NKA“ findet die Nebenkostenabrechnung). Treffer am Wortanfang zuerst, dann Teiltreffer;
 * leere Suche liefert alle Begriffe.
 */
export function sucheBegriffe(suche: string, begriffe: readonly Begriff[] = GLOSSAR): Begriff[] {
  const q = normalisiere(suche);
  if (!q) return [...begriffe];
  const rang = (b: Begriff): number => {
    const w = [b.wort, ...b.synonyme].map(normalisiere);
    if (w.some((x) => x === q)) return 0;
    if (w.some((x) => x.startsWith(q))) return 1;
    if (w.some((x) => x.includes(q))) return 2;
    return normalisiere(b.kurz).includes(q) ? 3 : -1;
  };
  return begriffe
    .map((b) => ({ b, r: rang(b) }))
    .filter((x) => x.r >= 0)
    .sort((a, c) => a.r - c.r)
    .map((x) => x.b);
}
