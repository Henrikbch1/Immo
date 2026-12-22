/** Glossar-Links in Texten. Eigene Datei: Wer nur Text zeigt, braucht die Lektionen nicht. */
import { begriffPerId } from './glossar.ts';

/** Glossar-Link im Text: `[[id]]` oder `[[id|Wort]]`. */
export const LINK = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

export type TextTeil = { text: string } | { begriff: string; text: string | null };

/** Zerlegt einen Text mit Glossar-Links in Teile; die Oberfläche macht aus jedem Link ein `<Begriff>`. */
export function textTeile(text: string): TextTeil[] {
  const teile: TextTeil[] = [];
  let pos = 0;
  for (const m of text.matchAll(LINK)) {
    if ((m.index ?? 0) > pos) teile.push({ text: text.slice(pos, m.index) });
    teile.push({ begriff: m[1] ?? '', text: m[2] ?? null });
    pos = (m.index ?? 0) + m[0].length;
  }
  if (pos < text.length) teile.push({ text: text.slice(pos) });
  return teile;
}

/** Der Text ohne Link-Markup, für Linter und Suche. */
export function klartext(text: string): string {
  return text.replace(LINK, (_, id: string, wort?: string) => wort ?? begriffPerId(id)?.wort ?? id);
}
