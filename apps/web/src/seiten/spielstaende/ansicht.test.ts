import { describe, expect, it } from 'vitest';
import type { SlotZeile } from '../../spiel/spielstaende.ts';
import { darfLoeschen, IMPORT_TEXT, nameBestaetigt, tageText, teileZeilen } from './ansicht.ts';

const zeile = (slot: string, am: string, geloescht: string | null = null): SlotZeile =>
  ({
    slot,
    name: slot,
    seed: 'x',
    gespeichertMonat: 1,
    gespeichertAm: am,
    geloeschtAm: geloescht,
    typ: slot === 'auto' ? 'AUTOSAVE' : 'MANUELL',
    stand: null,
    ladeGrund: null,
  }) as SlotZeile;

describe('Spielstände-Ansicht', () => {
  it('trennt Papierkorb von aktiven Ständen, jüngster zuerst', () => {
    const t = teileZeilen([
      zeile('manuell-1', '2026-12-01'),
      zeile('auto', '2026-12-03'),
      zeile('manuell-2', '2026-12-02', '2026-12-04'),
    ]);
    expect(t.aktiv.map((z) => z.slot)).toEqual(['auto', 'manuell-1']);
    expect(t.papierkorb.map((z) => z.slot)).toEqual(['manuell-2']);
  });
  it('nur manuelle Stände sind löschbar', () => {
    expect(darfLoeschen(zeile('auto', 'a'))).toBe(false);
    expect(darfLoeschen(zeile('manuell-1', 'a'))).toBe(true);
  });
  it('Namenseingabe: Groß- und Kleinschreibung egal, Leerzeichen am Rand egal, leerer Name nie', () => {
    expect(nameBestaetigt('  vor dem kauf ', 'Vor dem Kauf')).toBe(true);
    expect(nameBestaetigt('vor', 'Vor dem Kauf')).toBe(false);
    expect(nameBestaetigt('', '')).toBe(false);
  });
  it('Texte: Tage, und jeder Importgrund hat eine Meldung ohne Gedankenstrich', () => {
    expect(tageText(1)).toBe('noch 1 Tag');
    expect(tageText(29)).toBe('noch 29 Tage');
    for (const t of Object.values(IMPORT_TEXT)) {
      expect(t).not.toMatch(/[–—]| · /);
      expect(t.length).toBeGreaterThan(40);
    }
  });
});
