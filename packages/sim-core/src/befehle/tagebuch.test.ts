import { describe, expect, it } from 'vitest';
import { MPB_GILT, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { befehl, validieren } from './befehle.ts';

const WELT = weltMit(MPB_GILT);
const s0 = startMitObjekt(WELT);

describe('Tagebuch und Annahmen (Z20 T8)', () => {
  it('tagebuchNotiz hängt einen Eintrag mit Spielmonat an', () => {
    const s = tue(s0, WELT, { typ: 'tagebuchNotiz', text: '  Leerstand unterschätzt.  ', objektId: 'O1' });
    expect(s.tagebuch).toEqual([{ monat: s0.uhr.monat, text: 'Leerstand unterschätzt.', objektId: 'O1' }]);
    const t = tue(s, WELT, { typ: 'tagebuchNotiz', text: 'Zweite Notiz' });
    expect(t.tagebuch).toHaveLength(2);
  });

  it('lehnt leere, zu lange und fremde Notizen ab', () => {
    expect(validieren(s0, befehl(s0, { typ: 'tagebuchNotiz', text: '   ' }))?.code).toBe('NOTIZ_LEER');
    expect(validieren(s0, befehl(s0, { typ: 'tagebuchNotiz', text: 'x'.repeat(501) }))?.code).toBe(
      'NOTIZ_ZU_LANG',
    );
    expect(validieren(s0, befehl(s0, { typ: 'tagebuchNotiz', text: 'a', objektId: 'O9' }))?.code).toBe(
      'OBJEKT_UNBEKANNT',
    );
  });

  it('annahmenUebernehmen ergänzt die eigenen Annahmen, prüft Grenzen', () => {
    const s = tue(s0, WELT, { typ: 'annahmenUebernehmen', annahmen: { mietausfallBp: 400 as never } });
    const t = tue(s, WELT, { typ: 'annahmenUebernehmen', annahmen: { nichtUmlagefJeM2Cent: 120 as never } });
    expect(t.einstellungen.annahmen).toEqual({ mietausfallBp: 400, nichtUmlagefJeM2Cent: 120 });
    expect(
      validieren(s0, befehl(s0, { typ: 'annahmenUebernehmen', annahmen: { mietausfallBp: 9_000 as never } }))
        ?.code,
    ).toBe('ANNAHME_UNGUELTIG');
  });
});
