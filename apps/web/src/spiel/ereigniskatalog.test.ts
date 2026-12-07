import { type Ereignis, KATALOG_DATEIEN, sortiereKatalog } from '@immo/data';
import { describe, expect, it } from 'vitest';
import { EREIGNIS_OPTION_TEXTE, EREIGNIS_TEXTE } from '../texte/ereignisse.ts';
import { ladeEreigniskatalog } from './ereigniskatalog.ts';

describe('Ereigniskatalog der App', () => {
  const katalog = ladeEreigniskatalog();

  it('lädt mindestens 25 Einträge und besteht den Linter', () => {
    expect(katalog.length).toBeGreaterThanOrEqual(25);
  });

  it('deckt alle Kategorien außer Politik und Steuer ab', () => {
    const kategorien = new Set(katalog.map((e) => e.kategorie));
    for (const k of ['VERMIETUNG', 'GEBAEUDE', 'WEG', 'VERSICHERUNG', 'BETRIEB', 'MARKT', 'PERSON'])
      expect(kategorien.has(k as never)).toBe(true);
  });

  it('hat für jede Option eine Beschriftung und nirgends einen Gedankenstrich', () => {
    for (const e of katalog) {
      for (const o of e.optionen)
        expect(EREIGNIS_OPTION_TEXTE[`${e.id}/${o.id}`], `${e.id}/${o.id}`).toBeDefined();
    }
    for (const t of [...Object.values(EREIGNIS_TEXTE), ...Object.values(EREIGNIS_OPTION_TEXTE)])
      expect(t).not.toMatch(/[–—]/);
  });

  it('nennt zu jedem Eintrag Quelle oder Lücke', () => {
    for (const e of katalog) expect(e.quelle ?? e.luecke, e.id).toBeTruthy();
  });

  it('der Produktionsbuild ohne Schema und Linter ergibt dieselbe Liste wie der geprüfte Pfad', () => {
    expect(sortiereKatalog((KATALOG_DATEIEN as readonly Ereignis[][]).flat())).toEqual(katalog);
  });
});
