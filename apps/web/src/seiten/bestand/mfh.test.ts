import { objektDetail } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import {
  MPB_GILT,
  startMitObjekt,
  weltMit,
} from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { objektBeschreibung } from '../../spiel/namen.ts';
import { vermietetZeile } from './ansicht.ts';

const welt = weltMit(MPB_GILT);

describe('Objekt-Detail Mehrfamilienhaus', () => {
  const s = startMitObjekt(welt, undefined, 'MFH');
  const d = objektDetail(s, welt, 'O1');

  it('Art, Titel und „x von n vermietet“ als Text', () => {
    expect(d.art).toBe('MFH');
    expect(objektBeschreibung(s, 'O1')).toMatch(/^Mehrfamilienhaus, [\d.,]+\sm², Baujahr \d{4}$/);
    const zeile = vermietetZeile(d);
    expect(zeile).toMatch(/^\d\u00a0von\u00a0\d Einheiten vermietet$/);
    const n = d.einheiten.length;
    expect(zeile).toContain(`von ${n}`);
  });

  it('eine Wohnung hat keine Zeile „x von n“', () => {
    const stand = startMitObjekt(welt);
    const w = objektDetail(stand, welt, 'O1');
    expect(w.art).toBe('ETW');
    expect(vermietetZeile(w)).toBeNull();
    expect(objektBeschreibung(stand, 'O1')).toMatch(/^Eigentumswohnung, /);
  });
});
