import { KAPITEL } from '@immo/content';
import { describe, expect, it } from 'vitest';
import type { LernpfadFortschritt } from '../../lernpfad/fortschritt.ts';
import { fadingFuer, kapitelStatus, lernpfadAnsicht } from './ansicht.ts';

const leer: LernpfadFortschritt = { kapitel: {}, gesehenStufe: 1 };
const k = (id: string) => {
  const x = KAPITEL.find((c) => c.id === id);
  if (!x) throw new Error(id);
  return x;
};

describe('Lernpfad-Ansicht', () => {
  it('zeigt K1 bis K9 in dieser Reihenfolge, K4 bis K9 als geplant mit Sprint-Hinweis', () => {
    const a = lernpfadAnsicht(KAPITEL, leer, null);
    expect(a.map((x) => x.id)).toEqual(['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8', 'K9']);
    for (const x of a.slice(3)) {
      expect(x.status).toBe('geplant');
      expect(x.sprint).toMatch(/^Dieses Kapitel kommt in /);
    }
    expect(a[3]?.sprint).toContain('Z19');
    expect(a[4]?.sprint).toContain('Z19');
    expect(a[5]?.sprint).not.toContain('Z19');
  });

  it('nennt Lernziele und Dauer je aktivem Kapitel', () => {
    const a = lernpfadAnsicht(KAPITEL, leer, null);
    for (const x of a.slice(0, 3)) {
      expect(x.lernziele.length).toBeGreaterThanOrEqual(1);
      expect(x.lernziele.length).toBeLessThanOrEqual(2);
      expect(x.dauer).toMatch(/^\d+ bis \d+ Minuten$/);
    }
  });

  it('sperrt Kapitel mit offener Voraussetzung sichtbar und nennt sie', () => {
    const a = lernpfadAnsicht(KAPITEL, leer, null);
    const gesperrt = a.filter((x) => x.status === 'gesperrt');
    expect(gesperrt.length).toBeGreaterThan(0);
    for (const x of gesperrt) expect(x.voraussetzung).toMatch(/^Baut auf K\d/);
  });

  it('Status folgt dem Fortschritt', () => {
    const f: LernpfadFortschritt = {
      kapitel: { K1: { abgeschlossen: true, erreicht: ['HAUSHALTSPLAN', 'KREDITRAHMEN'], versuche: 2 } },
      gesehenStufe: 1,
    };
    expect(kapitelStatus(k('K1'), f, null)).toBe('abgeschlossen');
    expect(kapitelStatus(k('K1'), f, 'K1')).toBe('laeuft');
    expect(kapitelStatus(k('K1'), f, 'K1', true)).toBe('geschafft');
    expect(kapitelStatus(k('K2'), f, null)).toBe('offen');
    const a = lernpfadAnsicht(KAPITEL, f, null);
    expect(a[0]?.ergebnis).toBe('2 von 2 Lernzielen, 2 Versuche');
  });

  it('Texte ohne Gedankenstriche und ohne Mittelpunkte', () => {
    for (const x of lernpfadAnsicht(KAPITEL, leer, null)) {
      const text = [x.titel, x.beschreibung, x.sprint ?? '', x.voraussetzung ?? ''].join(' ');
      expect(text).not.toMatch(/[–—]| · /);
    }
  });

  it('Fading: voll, kurz, ausgeblendet', () => {
    expect(fadingFuer(0)).toBe('voll');
    expect(fadingFuer(1)).toBe('kurz');
    expect(fadingFuer(2)).toBe('aus');
    expect(fadingFuer(5)).toBe('aus');
  });
});
