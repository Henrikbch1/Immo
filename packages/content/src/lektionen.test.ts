import { describe, expect, it } from 'vitest';
import { GLOSSAR } from './glossar.ts';
import { LEKTIONEN, ladeLektionen, lintLektionen, verlinkteBegriffe } from './lektionen.ts';
import { LEKTION_TITEL } from './lektionTitel.ts';
import type { Lektion } from './schema/lektion.ts';
import { klartext, textTeile } from './textteile.ts';

describe('Lektionen der Daten (Z20 T4, T5)', () => {
  it('sind 23, gültig, linterfrei und nach Nummer sortiert (06 6.4)', () => {
    expect(LEKTIONEN).toHaveLength(23);
    expect(lintLektionen(LEKTIONEN)).toEqual([]);
    expect(LEKTIONEN.map((l) => l.nummer)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
  });

  it('die Titelliste für Verweise stimmt mit den Dateien überein', () => {
    expect(LEKTION_TITEL).toEqual(Object.fromEntries(LEKTIONEN.map((l) => [l.id, l.titel])));
  });

  it('jede Lektion: zwei bis vier Minuten, eine Rechnung, Abschlussfrage mit Erklärung, Quelle mit Stand', () => {
    for (const l of LEKTIONEN) {
      expect(l.minuten).toBeGreaterThanOrEqual(2);
      expect(l.minuten).toBeLessThanOrEqual(4);
      expect(l.schritte.some((s) => s.art === 'RECHNUNG')).toBe(true);
      expect(l.schritte.at(-1)?.art).toBe('FRAGE');
      expect(l.quelle.vault.length).toBeGreaterThan(0);
    }
  });

  it('jede Lektion verlinkt ihre Begriffe im Text, und das Glossar verweist zurück', () => {
    for (const l of LEKTIONEN) expect(verlinkteBegriffe(l).length).toBeGreaterThan(0);
    for (const b of GLOSSAR.filter((x) => x.lektion))
      expect(LEKTIONEN.find((l) => l.id === b.lektion)?.begriffe, `${b.id} → ${b.lektion}`).toContain(b.id);
  });
});

describe('Text mit Glossar-Links', () => {
  it('zerlegt Links in Teile und liefert Klartext', () => {
    expect(textTeile('Die [[afa|AfA]] mindert, [[zins]] nicht.')).toEqual([
      { text: 'Die ' },
      { begriff: 'afa', text: 'AfA' },
      { text: ' mindert, ' },
      { begriff: 'zins', text: null },
      { text: ' nicht.' },
    ]);
    expect(klartext('Die [[afa|AfA]] und [[zins]].')).toBe('Die AfA und Sollzins.');
  });
});

describe('Linter der Lektionen', () => {
  const kopie = (): Lektion => JSON.parse(JSON.stringify(LEKTIONEN[0])) as Lektion;
  it('meldet Ratschläge, tote Links, fehlende Frage am Ende', () => {
    const l = kopie();
    l.schritte = [
      { art: 'TEXT', text: 'Du solltest hier kaufen, siehe [[gibt-es-nicht|X]].' },
      { art: 'RECHNUNG', funktion: 'BIERDECKEL', titel: 'Bierdeckel' },
      { art: 'TEXT', text: 'Noch ein Text ohne Frage am Ende.' },
    ];
    const m = lintLektionen([l]).join('\n');
    expect(m).toContain('Ratschlag statt Frage');
    expect(m).toContain('gibt-es-nicht fehlt im Glossar');
    expect(m).toContain('Abschlussfrage');
  });
  it('wirft bei Schemafehlern', () => {
    expect(() => ladeLektionen([{ id: 'l99' }])).toThrow(/Lektionen verletzt den Vertrag/);
  });
});
