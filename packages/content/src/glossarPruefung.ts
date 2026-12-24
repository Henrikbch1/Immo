/** Schema und Linter des Glossars. Läuft in den Tests (`pnpm verify` vor jedem Deploy), nicht beim Start der App. */
import { normalisiere } from './glossar.ts';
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
    if (b.vault.length === 0 && !b.web?.length && b.status !== 'GESCHÄTZT')
      p('Quelle fehlt: Vault-Notiz, Web-Quelle oder Status GESCHÄTZT');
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
