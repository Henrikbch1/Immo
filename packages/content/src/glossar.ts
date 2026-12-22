/**
 * Glossar (Z20 T1): Begriffe und Suche über Wort und Synonyme. Ein Glossar, eine Quelle (`daten/glossar.json`); das alte
 * Glossar im Datenpaket ist nur IC-Exportformat. Schema und Linter liegen in `glossarPruefung.ts` und laufen in den Tests:
 * Die Datei ist Teil des Builds, eine Prüfung bei jedem Start kostete nur Ladezeit (P-03).
 */
import roh from '../daten/glossar.json' with { type: 'json' };
import type { Begriff } from './schema/glossar.ts';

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

export const GLOSSAR: readonly Begriff[] = [...(roh as Begriff[])].sort((a, b) =>
  normalisiere(a.wort).localeCompare(normalisiere(b.wort), 'de'),
);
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
