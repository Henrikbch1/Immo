import { describe, expect, it } from 'vitest';
import { mitEntwurf } from './entwurf.ts';

describe('mitEntwurf (U-10)', () => {
  const start = { betrag: '1', eigen: false, banken: ['B1'], monate: 3 };

  it('übernimmt bekannte Felder mit passendem Typ', () => {
    expect(mitEntwurf(start, { betrag: '2', eigen: true, banken: [], monate: 5 })).toEqual({
      betrag: '2',
      eigen: true,
      banken: [],
      monate: 5,
    });
  });

  it.each([
    null,
    7,
    'text',
    { betrag: 9, banken: 'B1', eigen: 'ja', monate: ['3'], fremd: 1 },
    { banken: [1] },
  ])('lässt Unpassendes weg: %j', (roh) => {
    expect(mitEntwurf(start, roh)).toEqual(start);
  });
});
