import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { MPB_GILT, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { nettovermoegen } from './nettovermoegen.ts';
import { objektDetail } from './objektDetail.ts';

describe('nettovermoegen', () => {
  const welt = weltMit(MPB_GILT);
  it('ohne Objekte gleich dem Girokonto', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: '0123456789abcdef0123456789abcdef' });
    expect(nettovermoegen(s, welt).wert).toBe(s.konten.giroCent);
  });
  it('mit Objekt: Girokonto plus Mitte des Marktwertbands minus Restschuld, mit Herleitung', () => {
    const s = startMitObjekt(welt);
    const d = objektDetail(s, welt, 'O1');
    const k = nettovermoegen(s, welt);
    expect(k.wert).toBe(
      s.konten.giroCent + Math.round((d.marktwert.vonCent + d.marktwert.bisCent) / 2) - d.restschuldCent,
    );
    expect(k.herleitung.map((p) => p.schluessel)).toEqual([
      'eingabe.girokonto',
      'eingabe.marktwerte',
      'eingabe.restschulden',
    ]);
  });
});
