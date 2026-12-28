/**
 * Suchaufträge im Monatslauf (Schritt B08, nach dem Angebotsmarkt B07): je Auftrag höchstens eine Nachricht im Monat (AK-S12-1). Kein
 * Zufall, kein eigener Zustand: Ohne Aufträge passiert nichts.
 */
import type { Engine } from '../zeit/engine.ts';
import { landVonRegion, suchauftraege, trefferImMonat } from './logik.ts';

/** So viele Angebote nennt eine Nachricht einzeln, die übrigen zeigt der Markt. */
const EINZELN = 5;

export const suchauftragEngine: Engine = {
  id: 'suchauftrag',
  schritte: [
    {
      id: 'B08',
      lauf: ({ s, monat, welt, melde }) => {
        const aktiv = suchauftraege(s).filter((q) => !q.pausiert);
        if (!welt || aktiv.length === 0) return;
        const landVon = landVonRegion(welt);
        for (const q of aktiv) {
          const { neu, gesenkt } = trefferImMonat(s.angebote, q.kriterien, monat, landVon);
          if (neu.length + gesenkt.length === 0) continue;
          melde({
            id: `SUCHAUFTRAG_TREFFER-${monat}-${q.id}`,
            code: 'SUCHAUFTRAG_TREFFER',
            monat,
            // Die Kriterien stehen in der Nachricht, damit sie auch nach dem Löschen des Auftrags lesbar bleibt.
            params: {
              ...q.kriterien,
              ...(q.kriterien.regionId
                ? { regionName: welt.regionen.find((r) => r.id === q.kriterien.regionId)?.name ?? '' }
                : {}),
              neu: neu.length,
              gesenkt: gesenkt.length,
              angebotIds: [...gesenkt, ...neu].slice(0, EINZELN).join(','),
            },
            gelesen: false,
            stoppt: false,
            status: 'INFO',
          });
        }
      },
    },
  ],
};
