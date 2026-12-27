/**
 * Akquise-Engine, Aufdeckungsteil (02 §2.4). Schritt B08 (Posteingang, 02 §1.5): läuft nach dem Angebotsmarkt
 * (B07), damit ein Wegkauf im selben Übergang die laufende Prüfung beendet. Fertige Prüfaufträge (`fertig` ≤ Monat)
 * werden nach Matrix aufgedeckt (Strom `INSPECTION`, Schlüssel Beauftragungsmonat, Angebot, Art) und als Nachricht
 * gemeldet. Ist das Angebot nicht mehr aktiv, enden alle laufenden Aufträge mit „Angebot nicht mehr verfügbar“;
 * die gebuchten Kosten bleiben.
 */
import type { Draft } from 'immer';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Nachricht, NachrichtCode } from '../speichern/spielstand.ts';
import type { Engine } from '../zeit/engine.ts';
import { aufdecken, einarbeiten, ergebnisParams } from './aufdeckung.ts';
import { kaufprozessSchritte } from './kaufprozess.ts';
import { akquiseParameter } from './parameter.ts';
import type { AngebotsWissen, PruefArt } from './typen.ts';

const ERGEBNIS_CODE: Readonly<Record<PruefArt, NachrichtCode>> = {
  BESICHTIGUNG: 'BESICHTIGUNG_ERGEBNIS',
  UNTERLAGEN: 'UNTERLAGEN_ERGEBNIS',
  GUTACHTER: 'GUTACHTER_ERGEBNIS',
};

function info(
  code: NachrichtCode,
  monat: MonthIndex,
  angebotId: string,
  params: Nachricht['params'],
): Nachricht {
  return {
    id: `${code}-${monat}-${angebotId}`,
    code,
    monat,
    params,
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  };
}

export const akquiseEngine: Engine = {
  id: 'akquise',
  schritte: [
    ...kaufprozessSchritte,
    {
      id: 'B08',
      lauf: ({ s, monat, rng, melde, aendere }) => {
        const geaendert: [string, AngebotsWissen][] = [];
        for (const id of Object.keys(s.wissen).sort()) {
          const w = s.wissen[id] as AngebotsWissen;
          if (w.laufend.length === 0) continue;
          const a = s.angebote[id];
          if (a?.status !== 'AKTIV') {
            let kosten = 0;
            for (const l of w.laufend) kosten += l.kostenCent;
            melde(
              info('ANGEBOT_NICHT_VERFUEGBAR', monat, id, {
                angebotId: id,
                status: a?.status ?? 'UNBEKANNT',
                arten: w.laufend.map((l) => l.art).join(','),
                kostenCent: kosten,
                ...(a ? { EXPOSE_WOHNFLAECHE: a.expose.flaecheM2x100 } : {}),
              }),
            );
            geaendert.push([
              id,
              {
                ...w,
                laufend: [],
                erledigt: [
                  ...w.erledigt,
                  ...w.laufend.map((l) => ({ ...l, ergebnis: 'ABGEBROCHEN' as const })),
                ],
              },
            ]);
            continue;
          }
          const faellig = w.laufend.filter((l) => l.fertig <= monat);
          if (faellig.length === 0) continue;
          const p = akquiseParameter();
          let neu = w;
          for (const l of faellig) {
            const erg = aufdecken(
              a,
              l.art,
              monat,
              rng('INSPECTION', l.beauftragt, id, l.art),
              s.meta.seed,
              p,
            );
            neu = einarbeiten(neu, erg, l);
            melde(info(ERGEBNIS_CODE[l.art], monat, id, ergebnisParams(a, l.art, erg)));
          }
          geaendert.push([id, neu]);
        }
        if (geaendert.length === 0) return;
        aendere((e) => {
          for (const [id, w] of geaendert) e.wissen[id] = w as Draft<AngebotsWissen>;
        });
      },
    },
  ],
  invarianten: [
    {
      id: 'wissen-zu-angebot',
      pruefe: (s) => {
        const ohne = Object.keys(s.wissen).find((id) => !Object.hasOwn(s.angebote, id));
        return ohne ? `Wissen zu ${ohne} ohne Angebot` : null;
      },
    },
    {
      id: 'merkliste-und-kaeufe-zu-angebot',
      pruefe: (s) => {
        const ohne = [...Object.keys(s.merkliste), ...Object.values(s.deals).map((d) => d.angebotId)].find(
          (id) => !Object.hasOwn(s.angebote, id),
        );
        return ohne ? `Merkliste oder Kauf zu ${ohne} ohne Angebot` : null;
      },
    },
    {
      id: 'deal-konsistent',
      pruefe: (s) => {
        for (const d of Object.values(s.deals)) {
          const t = d.termine;
          const endet = d.status === 'ABGELEHNT' || d.status === 'VERLOREN';
          if (endet !== (d.ende !== undefined)) return `${d.id}: Ende und Status passen nicht zusammen`;
          if (d.unter !== 'OFFEN' && d.einigungCent === undefined)
            return `${d.id}: Unterzustand ohne Einigung`;
          if (d.status === 'BEURKUNDUNG' || d.status === 'BESTAND') {
            if (t.beurkundet === undefined || t.kaufpreisFaellig === undefined || t.nlw === undefined)
              return `${d.id}: beurkundet ohne Termine`;
            if (t.nlw !== t.kaufpreisFaellig + 1)
              return `${d.id}: Nutzen-Lasten-Wechsel nicht am Monat nach der Fälligkeit`;
          }
          if (
            d.status === 'BESTAND' &&
            !Object.values(s.objekte).some((o) => o.dealId === d.id) &&
            !Object.values(s.verkauf.vollzogen).some((a) => a.objekt.dealId === d.id)
          )
            return `${d.id}: Bestand ohne Objekt`;
        }
        return null;
      },
    },
    {
      id: 'laufend-nur-aktiv',
      pruefe: (s) => {
        for (const [id, w] of Object.entries(s.wissen)) {
          if (w.laufend.length > 0 && s.angebote[id]?.status !== 'AKTIV')
            return `${id}: Prüfung läuft, Angebot nicht aktiv`;
        }
        return null;
      },
    },
  ],
};
