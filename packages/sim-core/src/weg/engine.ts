/**
 * WEG-Engine (02 §1.5 A03, §2.10, Z8): Hausgeld je Objekt und Monat ab Nutzen-Lasten-Wechsel, aufgeteilt in
 * umlagefähig, nicht umlagefähig und Rücklage. Der Eigentümer trägt es voll, unabhängig vom Vermietungsstatus (INV-36).
 */
import type { Angebot } from '../angebote/typen.ts';
import type { Objekt } from '../bestand/typen.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import type { Engine } from '../zeit/engine.ts';
import { hausgeldAufteilung } from './hausgeld.ts';

export const wegEngine: Engine = {
  id: 'weg',
  schritte: [
    {
      id: 'A03',
      lauf: ({ s, monat, buche }) => {
        for (const id of Object.keys(s.objekte).sort()) {
          const o = s.objekte[id] as Objekt;
          const a = s.angebote[o.angebotId] as Angebot | undefined;
          if (!a || monat < o.nlw) continue;
          const teile = hausgeldAufteilung(a.wahr.hausgeldCent);
          const bezug = {
            objektId: o.id,
            einheitId: einheitIdFuer(o.id),
            ursache: { typ: 'SCHRITT', id: 'A03' } as const,
          };
          for (const [art, betrag] of [
            ['HAUSGELD_UMLAGEF', teile.UMLAGEF],
            ['HAUSGELD_NICHT_UMLAGEF', teile.NICHT_UMLAGEF],
            ['HAUSGELD_RUECKLAGE_ZUFUEHRUNG', teile.RUECKLAGE],
          ] as const) {
            if (betrag !== 0) buche({ art, betragCent: -betrag, ...bezug });
          }
        }
      },
    },
  ],
};
