/** Makro-Engine (02 §2.1): Schritt B02, Strom `MACRO`, ein Wurfvektor je Monat. Unabhängig vom Spieler (INV-18). */
import type { Engine } from '../zeit/engine.ts';
import { makroSchritt, makroStart } from './logik.ts';
import { makroParameter } from './parameter.ts';

export const makroEngine: Engine = {
  id: 'makro',
  schritte: [
    {
      id: 'B02',
      lauf: ({ s, monat, rng, aendere }) => {
        const p = makroParameter();
        const neu = makroSchritt(s.makro ?? makroStart(p), p, rng('MACRO', monat), monat);
        aendere((e) => {
          e.makro = neu;
        });
      },
    },
  ],
};
