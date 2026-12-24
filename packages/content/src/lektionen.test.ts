import { beispielBild, sucheRaeume } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { GLOSSAR } from './glossar.ts';
import {
  LEKTIONEN,
  LEKTIONEN_JE_BEREICH,
  ladeLektionen,
  lintLektionen,
  verlinkteBegriffe,
} from './lektionen.ts';
import { LEKTION_TITEL } from './lektionTitel.ts';
import type { Lektion } from './schema/lektion.ts';
import { klartext, textTeile } from './textteile.ts';

describe('Lektionen der Daten (Z20 T4, T5)', () => {
  it('sind 34, gültig, linterfrei und nach Nummer sortiert (06 6.4)', () => {
    expect(LEKTIONEN).toHaveLength(34);
    expect(lintLektionen(LEKTIONEN)).toEqual([]);
    expect(LEKTIONEN.map((l) => l.nummer)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1));
  });

  it('die Titelliste für Verweise stimmt mit den Dateien überein', () => {
    expect(LEKTION_TITEL).toEqual(Object.fromEntries(LEKTIONEN.map((l) => [l.id, l.titel])));
  });

  it('jede Lektion: zwei bis vier Minuten, etwas zum Üben, Abschlussfrage mit Erklärung, Quelle mit Stand', () => {
    for (const l of LEKTIONEN) {
      expect(l.minuten).toBeGreaterThanOrEqual(2);
      expect(l.minuten).toBeLessThanOrEqual(4);
      expect(
        l.schritte.some((s) => ['RECHNUNG', 'TABELLE', 'PLAN', 'SUCHBILD', 'VERGLEICH'].includes(s.art)),
      ).toBe(true);
      expect(l.schritte.at(-1)?.art).toBe('FRAGE');
      expect(l.quelle.vault.length + (l.quelle.web?.length ?? 0)).toBeGreaterThan(0);
    }
  });

  it('jede Lektion verlinkt ihre Begriffe im Text, und das Glossar verweist zurück', () => {
    for (const l of LEKTIONEN) expect(verlinkteBegriffe(l).length).toBeGreaterThan(0);
    for (const b of GLOSSAR.filter((x) => x.lektion))
      expect(LEKTIONEN.find((l) => l.id === b.lektion)?.begriffe, `${b.id} → ${b.lektion}`).toContain(b.id);
  });
});

describe('Zeichnungen in den Lektionen', () => {
  const schritte = LEKTIONEN.flatMap((l) =>
    l.schritte.map((s, i) => ({ s, wo: `${l.id} Schritt ${i + 1}` })),
  );

  it('jeder Vergleich hat bei seinem Kriterium eine deutliche und richtige Antwort', () => {
    for (const { s, wo } of schritte) {
      if (s.art !== 'VERGLEICH') continue;
      const [a, b] = [beispielBild(s.a), beispielBild(s.b)];
      const wert = (x: typeof a) =>
        s.kriterium === 'GESAMT'
          ? x.schnitt.punkte
          : s.kriterium === 'ZIMMER'
            ? x.grundriss.zimmer
            : (x.schnitt.merkmale.find((m) => m.code === s.kriterium)?.punkte ?? 0);
      const abstand = s.richtig === 'A' ? wert(a) - wert(b) : wert(b) - wert(a);
      expect(abstand, wo).toBeGreaterThanOrEqual(s.kriterium === 'ZIMMER' ? 1 : 20);
      expect(s.a.flaecheM2x100, `${wo}: gleiche Fläche`).toBe(s.b.flaecheM2x100);
      // Bei einem Vergleich nach Zimmern zählt jedes nur mit eigener Tür zum Flur.
      if (s.kriterium === 'ZIMMER') expect(sucheRaeume(a.grundriss, 'GEFANGEN'), wo).toEqual([]);
      if (s.kriterium === 'ZIMMER') expect(sucheRaeume(b.grundriss, 'GEFANGEN'), wo).toEqual([]);
    }
  });

  it('jedes Suchbild hat genau eine Lösung, jeder hervorgehobene Raum steht im Plan', () => {
    for (const { s, wo } of schritte) {
      if (s.art === 'SUCHBILD')
        expect(sucheRaeume(beispielBild(s.plan).grundriss, s.suche), wo).toHaveLength(1);
      if (s.art === 'PLAN' && s.hervor)
        expect(
          beispielBild(s.plan).grundriss.raeume.map((r) => r.id),
          wo,
        ).toContain(s.hervor);
    }
  });

  it('die Sätze zu den Beispielen stimmen mit der Zeichnung überein', () => {
    const merkmal = (id: string, flaecheM2x100: number, baujahr: number, code: string) =>
      beispielBild({ id, flaecheM2x100, baujahr }).schnitt.merkmale.find((m) => m.code === code)?.werte;
    // l24: Schlafzimmer hinter dem Wohnzimmer, ein Zimmer lang und schmal.
    expect(merkmal('p11', 7_800, 1968, 'WEGE')).toMatchObject({ raum: 'schlafen', durch: 'wohnen' });
    expect(merkmal('p11', 7_800, 1968, 'FORM')).toMatchObject({ grund: 'LANG' });
    // l26: alle Fenster von A nach Norden, von B nach Süden.
    expect(merkmal('p10', 4_800, 1958, 'LICHT')).toMatchObject({ richtung: 0, quer: 0 });
    expect(merkmal('p0', 4_800, 1958, 'LICHT')).toMatchObject({ richtung: 4, quer: 0 });
    // l27: Flur mehr als ein Viertel gegen etwa ein Zehntel; im ersten Plan keine gefangenen Zimmer.
    expect(Number(merkmal('p9', 7_200, 1995, 'FLUR')?.anteilBp)).toBeGreaterThan(2_500);
    expect(Number(merkmal('p7', 7_200, 1995, 'FLUR')?.anteilBp)).toBeLessThan(1_100);
    expect(merkmal('p6', 6_500, 2016, 'WEGE')).toMatchObject({ gefangen: 0 });
    // l28: Bad innen. l32: Weg durch das Wohnzimmer.
    expect(merkmal('p5', 3_200, 1972, 'BAD')).toMatchObject({ fenster: 0 });
    expect(merkmal('p13', 8_600, 1908, 'WEGE')).toMatchObject({ raum: 'zimmer1', durch: 'wohnen' });
  });

  it('jede Lektion steht in genau einem Bereich', () => {
    expect(LEKTIONEN_JE_BEREICH.flatMap((b) => b.lektionen)).toHaveLength(LEKTIONEN.length);
    for (const b of LEKTIONEN_JE_BEREICH) expect(b.lektionen.length, b.bereich).toBeGreaterThan(0);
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
