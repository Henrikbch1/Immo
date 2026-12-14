/**
 * Makro-Engine (02 §2.1): Schritt B02, Strom `MACRO`, ein Wurfvektor je Monat. Unabhängig vom Spieler (INV-18).
 * Z19: Bis `meta.szenario.replayBis` kommen die Werte aus den historischen Reihen der Welt, danach läuft das Modell
 * ab dem letzten Replay-Zustand weiter (Modus GEMISCHT).
 */
import type { Engine } from '../zeit/engine.ts';
import { makroSchritt, makroStart } from './logik.ts';
import { makroParameter } from './parameter.ts';
import { replayZustand } from './replay.ts';

export const makroEngine: Engine = {
  id: 'makro',
  schritte: [
    {
      id: 'B02',
      lauf: ({ s, monat, rng, aendere, welt }) => {
        const p = makroParameter();
        const alt = s.makro ?? makroStart(p);
        const bis = s.meta.szenario?.replayBis;
        let neu: typeof alt;
        if (bis !== undefined && monat <= bis) {
          const reihen = welt?.marktreihen;
          if (!reihen)
            throw new Error('Historisches Szenario ohne Marktreihen in der Welt (Replay nicht möglich)');
          neu = replayZustand(reihen, monat, s.meta.startMonat, p, alt);
        } else {
          neu = makroSchritt(alt, p, rng('MACRO', monat), monat);
        }
        aendere((e) => {
          e.makro = neu;
        });
      },
    },
  ],
};
