/**
 * Region-Engine (02 §2.2, §1.5 Schritt B03, Strom `REGION`): je Referenzregion der Welt ein Monatsschritt.
 * Ohne Welt oder ohne Makro-Zustand passiert nichts. Fehlende Regionen (Schema-1-Spielstand, neue Welt)
 * werden hier beim ersten Schritt aus der Welt angelegt, weil die Migration keine Welt kennt.
 */
import type { Engine } from '../zeit/engine.ts';
import { regionSchritt, regionStart } from './logik.ts';
import { regionParameter } from './parameter.ts';

export const regionEngine: Engine = {
  id: 'region',
  schritte: [
    {
      id: 'B03',
      lauf: ({ s, monat, welt, rng, aendere }) => {
        const makro = s.makro;
        if (!welt || !makro) return;
        const p = regionParameter();
        const neu = Object.fromEntries(
          welt.regionen.map((r) => {
            const z = s.regionen[r.id] ?? regionStart(r, p, makro.preisIdxNat);
            return [r.id, regionSchritt(z, r, makro, p, rng('REGION', monat, r.ars))];
          }),
        );
        aendere((e) => {
          Object.assign(e.regionen, neu);
          e.meta.weltHash ??= welt.hash;
        });
      },
    },
  ],
  invarianten: [
    {
      id: 'wertebereich',
      pruefe: (s) => {
        const p = regionParameter();
        for (const [id, z] of Object.entries(s.regionen)) {
          if (z.leerstandBp < 0 || z.leerstandBp > p.leerstandMaxBp)
            return `${id}: Leerstand ${z.leerstandBp} außerhalb`;
          if (!(z.preisIdx > 0) || !(z.mietIdx > 0)) return `${id}: Index nicht positiv`;
        }
        return null;
      },
    },
  ],
};
