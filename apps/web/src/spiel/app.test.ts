// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => {
  vi.doUnmock('./maschine.ts');
});

describe('Store vor und nach dem Laden des Rechenkerns (P-03)', () => {
  it('zeigt bis dahin „laedt“, nimmt keinen Zug an und reicht danach alles weiter', async () => {
    const { spielStore } = await import('./app.ts');
    let rufe = 0;
    spielStore.subscribe(() => {
      rufe += 1;
    });
    expect(spielStore.get()).toMatchObject({ ladezustand: 'laedt', stand: null });
    expect(spielStore.starte('S1')).toBeNull();
    expect(spielStore.weiter({ typ: 'MONAT' })).toBeNull();
    await spielStore.initialisiere();
    expect(spielStore.get()).toMatchObject({ ladezustand: 'bereit', stand: null });
    expect(rufe).toBeGreaterThan(0);
    expect(spielStore.starte('S1')?.meta.profilId).toBe('S1');
    const { liesMerkzettel } = await import('./merkzettel.ts');
    expect(liesMerkzettel()?.profilId).toBe('S1');
    await spielStore.gespeichert();
    expect(await spielStore.loesche()).toBe(true);
    expect(liesMerkzettel()).toBeNull();
  });

  it('kommt der Kern nicht an, bleibt der gespeicherte Stand unberührt und der Fehler sichtbar', async () => {
    vi.doMock('./maschine.ts', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    const { spielStore } = await import('./app.ts');
    localStorage.setItem('immo.merkzettel', '{"profilId":"S1","monat":322,"giroCent":1}');
    await spielStore.initialisiere();
    expect(spielStore.get()).toMatchObject({ ladezustand: 'fehler', ladefehler: 'PROGRAMM', stand: null });
    expect(await spielStore.loesche()).toBe(false);
    expect(localStorage.getItem('immo.merkzettel')).not.toBeNull();
  });
});
