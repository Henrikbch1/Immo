import { describe, expect, it } from 'vitest';
import { anwenden, BefehlFehler, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { spielstandHash } from '../speichern/spielstand.ts';
import { welt } from '../welt/testwelt.ts';
import { weiter } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { gemerkteIds, istGemerkt, NOTIZ_MAX } from './merkliste.ts';

function spiel() {
  const s = neuesSpiel({ profilId: 'S1', seed: 'abc123', welt: welt() });
  const id = Object.keys(s.angebote).sort()[0] as string;
  return { s, id };
}

describe('Merkliste (S-16)', () => {
  it('merken, dann entmerken ergibt den Ausgangszustand (bis auf Befehlslog und -zähler)', () => {
    const { s, id } = spiel();
    const a = anwenden(s, befehl(s, { typ: 'merken', angebotId: id }));
    expect(istGemerkt(a, id)).toBe(true);
    expect(a.merkliste[id]).toEqual({ seit: s.uhr.monat, preisBeimMerkenCent: s.angebote[id]?.preisCent });
    const b = anwenden(a, befehl(a, { typ: 'entmerken', angebotId: id }));
    expect(b.merkliste).toEqual(s.merkliste);
    expect({ ...b, befehlslog: [], uhr: s.uhr }).toEqual({ ...s, befehlslog: [], uhr: s.uhr });
  });

  it('merken auf ein unbekanntes Angebot ist ein Fehler', () => {
    const { s } = spiel();
    expect(() => anwenden(s, befehl(s, { typ: 'merken', angebotId: 'A-X-0-0' }))).toThrow(BefehlFehler);
  });

  it('doppelt merken und entmerken ohne Stern sind Fehler', () => {
    const { s, id } = spiel();
    const a = anwenden(s, befehl(s, { typ: 'merken', angebotId: id }));
    expect(() => anwenden(a, befehl(a, { typ: 'merken', angebotId: id }))).toThrow(BefehlFehler);
    expect(() => anwenden(s, befehl(s, { typ: 'entmerken', angebotId: id }))).toThrow(BefehlFehler);
  });

  it('Notiz setzen, überschreiben, leer löschen; zu lang ist ein Fehler', () => {
    const { s, id } = spiel();
    let a = anwenden(s, befehl(s, { typ: 'merken', angebotId: id }));
    a = anwenden(a, befehl(a, { typ: 'merkNotiz', angebotId: id, text: 'Balkon prüfen' }));
    expect(a.merkliste[id]?.notiz).toBe('Balkon prüfen');
    a = anwenden(a, befehl(a, { typ: 'merkNotiz', angebotId: id, text: '' }));
    expect(a.merkliste[id]).not.toHaveProperty('notiz');
    expect(() =>
      anwenden(a, befehl(a, { typ: 'merkNotiz', angebotId: id, text: 'x'.repeat(NOTIZ_MAX + 1) })),
    ).toThrow(BefehlFehler);
    expect(gemerkteIds(a)).toEqual([id]);
  });

  it('gemerkte Angebote bleiben im Zustand, auch wenn sie weggekauft oder zurückgezogen werden', () => {
    const { s, id } = spiel();
    let a = anwenden(s, befehl(s, { typ: 'merken', angebotId: id }));
    for (let i = 0; i < 24; i++) a = weiter(a, { typ: 'MONAT' }, welt()).stand;
    expect(a.angebote[id]).toBeDefined();
    expect(a.merkliste[id]).toBeDefined();
    expect(pruefeInvarianten(a)).toEqual([]);
    expect(spielstandHash(a)).toBe(spielstandHash(a));
  });
});
