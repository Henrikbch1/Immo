import { type Blick, istMessung, pw, STELLEN, type Stelle } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { STELLEN_NAME, stellenAufzaehlung } from '../../spiel/stellen.ts';
import { BEFUND, befundText, GENAUER, GENAUER_EINDRUCK, genauerText, KELLER, MENTOR_FRAGE } from './texte.ts';

const ZEICHENSTELLEN = STELLEN.filter((s): s is Exclude<Stelle, 'UMGEBUNG' | 'FLAECHE'> => !istMessung(s));

describe('Texte im Rundgang', () => {
  const alle = [
    ...Object.values(BEFUND).flatMap((b) => Object.values(b).flat()),
    ...Object.values(KELLER).flatMap((b) => Object.values(b).flat()),
    ...Object.values(GENAUER).flatMap((b) => Object.values(b)),
    ...Object.values(GENAUER_EINDRUCK),
    ...Object.values(MENTOR_FRAGE),
  ];

  it('keine Gedankenstriche, Mittelpunkte oder doppelten Sätze', () => {
    for (const t of alle) expect(t).not.toMatch(/[–—]| · /);
    const saetze = alle.filter((t) => !Object.values(GENAUER).some((g) => Object.values(g).includes(t)));
    expect(new Set(saetze).size).toBe(saetze.length);
  });

  it('jede Stelle hat für jede Stufe und Variante einen eigenen Satz', () => {
    const varianten = pw('rundgang.varianten');
    for (const s of ZEICHENSTELLEN)
      for (const stufe of ['UNAUFFAELLIG', 'HINWEIS', 'DEUTLICH'] as const) {
        const saetze = Array.from({ length: varianten }, (_, variante) =>
          befundText(s, { stufe, variante, wo: 'WAND' } as Blick),
        );
        expect(new Set(saetze).size, `${s} ${stufe}`).toBe(varianten);
      }
    expect(genauerText('BAD', 'HARMLOS', true)).toContain('harmlos');
  });

  it('kein Schadensurteil bei Kosmetik, keine Entwarnung bei Elektrik', () => {
    expect(genauerText('KUECHE', 'SCHADEN', false)).not.toContain('Schaden');
    expect(genauerText('FASSADE', 'SCHADEN', true)).toContain('Schaden');
    expect(genauerText('SICHERUNGSKASTEN', 'HARMLOS', true)).toMatch(/Elektrofachkraft/);
    expect(genauerText('SICHERUNGSKASTEN', 'HARMLOS', true)).not.toMatch(/harmlos/);
  });

  it('das Baujahr vom Typenschild steht vorn', () => {
    expect(befundText('HEIZUNG', { stufe: 'UNAUFFAELLIG', variante: 0, einbauJahr: 1998 })).toMatch(
      /^Auf dem Typenschild steht 1998\. /,
    );
  });

  it('zählt Stellen mit „und“ auf und lässt Unbekanntes weg', () => {
    expect(stellenAufzaehlung('DACH,HEIZUNG,BAD')).toBe('Dach, Heizung und Bad');
    expect(stellenAufzaehlung('DACH,XYZ')).toBe('Dach');
    expect(stellenAufzaehlung('')).toBe('');
    expect(Object.keys(STELLEN_NAME)).toHaveLength(14);
  });
});
