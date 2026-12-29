/**
 * Region-Engine (02 §2.2, §1.5 Schritt B03, Strom `REGION`): je Referenzregion der Welt ein Monatsschritt.
 * Ohne Welt oder ohne Makro-Zustand passiert nichts. Fehlende Regionen (Schema-1-Spielstand, neue Welt)
 * werden hier beim ersten Schritt aus der Welt angelegt, weil die Migration keine Welt kennt.
 * Bewusst offen (Abschlussreview Z6): `meta.weltHash` wird nur gesetzt, nicht mit `welt.hash` verglichen. Ändert
 * sich das Datenpaket, laufen alte Regionszustände weiter und neue Regionen kommen dazu. Prüfung beim Laden mit
 * Hinweis an den Spieler folgt, sobald echte Marktwerte nachgeliefert werden (Z3-Restumfang).
 */
import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import type { Engine } from '../zeit/engine.ts';
import { regionSchritt, regionStart } from './logik.ts';
import { regionParameter } from './parameter.ts';
import type { RegionVerlauf, RegionZustand } from './typen.ts';
import { verlaufWeiter } from './verlauf.ts';

export const regionEngine: Engine = {
  id: 'region',
  schritte: [
    {
      id: 'B03',
      lauf: ({ s, monat, welt, rng, aendere, melde }) => {
        const makro = s.makro;
        if (!welt || !makro) return;
        const p = regionParameter();
        const neu: Record<string, RegionZustand> = {};
        const verlauf: Record<string, RegionVerlauf> = {};
        for (const r of welt.regionen) {
          const z = s.regionen[r.id] ?? regionStart(r, p, makro.preisIdxNat);
          const danach = regionSchritt(z, r, makro, p, rng('REGION', monat, r.ars), monat);
          neu[r.id] = danach;
          const alt = s.marktverlauf?.[r.id];
          const weiter = verlaufWeiter(alt, z, danach, monat);
          if (weiter !== alt) verlauf[r.id] = weiter;
        }
        // „Region kippt“ (02 §2.2): der Phasenwechsel der Heimatregion erscheint mit Verzug als Zeitungsmeldung.
        const heim = neu[s.spieler.regionId];
        if (
          heim?.phaseSeit !== undefined &&
          plusMonate(heim.phaseSeit as MonthIndex, p.kipptVerzugMonate) === monat
        ) {
          melde({
            id: `REGION_KIPPT-${monat}`,
            code: 'REGION_KIPPT',
            monat,
            params: {
              regionId: s.spieler.regionId,
              name: s.spieler.regionName,
              phase: heim.phase,
              seit: heim.phaseSeit,
            },
            gelesen: false,
            stoppt: false,
            status: 'INFO',
          });
        }
        aendere((e) => {
          Object.assign(e.regionen, neu);
          if (Object.keys(verlauf).length > 0) e.marktverlauf = { ...e.marktverlauf, ...verlauf };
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
