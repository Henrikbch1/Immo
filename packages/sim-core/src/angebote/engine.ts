/**
 * Angebots-Engine (02 §2.3, §1.5 Schritt B07): Verfall und Wegkauf (Strom `COMPETITION`), neue Angebote je Region
 * (`OFFERS`, `OFFER_TRUTH`, `EXPOSE`). Läuft nach der Region (B03) auf dem neuen Regionszustand.
 * Ohne Welt oder Regionen passiert nichts. Ist der Bestand leer (Schema-1-Stand, Spiel ohne Welt gestartet), wird
 * zuerst der Anfangsbestand bis zum Vormonat erzeugt, wie in `neuesSpiel`.
 */
import { istEnde } from '../akquise/deal.ts';
import type { Deal } from '../akquise/typen.ts';
import { wegkaufFaktorBp } from '../akquise/verkaeufer.ts';
import { gueltigeBestaetigungen } from '../bank/bestaetigung.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { plusMonate } from '../kern/kalender.ts';
import type { Engine } from '../zeit/engine.ts';
import { angeboteVorlauf, angebotsMonat } from './logik.ts';
import { angebotParameter } from './parameter.ts';

const EINS = 10_000;

/**
 * Weiß der Verkäufer, dass du zahlen kannst (Z24)? Ja mit einer Bestätigung, die deinen Preis deckt, oder mit einem angenommenen Darlehen
 * für diesen Kauf. Das zweite braucht es, weil ein neues Darlehen die Bestätigung überholt.
 */
export function finanzierungBelegt(d: Deal, bestaetigtBisCent: number): boolean {
  const preis = d.einigungCent ?? d.gebote.at(-1)?.preisCent ?? 0;
  return d.darlehenId !== undefined || preis <= bestaetigtBisCent;
}

export const angebotEngine: Engine = {
  id: 'angebote',
  schritte: [
    {
      id: 'B07',
      lauf: ({ s, monat, welt, rng, aendere }) => {
        if (!welt || Object.keys(s.regionen).length === 0) return;
        const p = angebotParameter();
        const pb = bewertungParameter();
        const bestand =
          Object.keys(s.angebote).length > 0
            ? s.angebote
            : angeboteVorlauf(welt, s.regionen, rng, plusMonate(monat, -1), p, pb);
        const behalten = new Set([
          ...Object.keys(s.merkliste),
          ...Object.values(s.deals).map((d) => d.angebotId),
          // Objekte ohne Kauf im Spiel (geerbte Wohnung): ihr Angebot trägt die Wahrheit, auch nach einem Verkauf.
          ...Object.values(s.objekte).map((o) => o.angebotId),
          ...Object.values(s.verkauf.vollzogen).map((v) => v.objekt.angebotId),
        ]);
        const laufend = Object.values(s.deals).filter((d) => !istEnde(d.status));
        const gesperrt = new Set(laufend.filter((d) => d.status === 'BEURKUNDUNG').map((d) => d.angebotId));
        const mitGebot = laufend.filter((d) => d.gebote.length > 0 && d.status !== 'BEURKUNDUNG');
        // Der höchste Kaufpreis, den dir eine Bank heute bestätigt (Z24): Deckt er dein Gebot, weiß der Verkäufer davon.
        const bestaetigtBis =
          mitGebot.length > 0 ? (gueltigeBestaetigungen(s, welt)[0]?.ergebnis.kaufpreisBisCent ?? 0) : 0;
        const verhandelt = new Map(
          mitGebot.map(
            (d) =>
              [
                d.angebotId,
                wegkaufFaktorBp(d.gebote.length, undefined, finanzierungBelegt(d, bestaetigtBis)),
              ] as const,
          ),
        );
        const neu = angebotsMonat(
          bestand,
          welt,
          s.regionen,
          s.wissen,
          monat,
          rng,
          p,
          pb,
          behalten,
          gesperrt,
          verhandelt,
        );
        aendere((e) => {
          e.angebote = neu;
        });
      },
    },
  ],
  invarianten: [
    {
      id: 'max-aktiv',
      pruefe: (s) => {
        const max = angebotParameter().maxAktiv;
        const je: Record<string, number> = {};
        for (const a of Object.values(s.angebote)) {
          if (a.status === 'AKTIV' && a.kontaktId === undefined) je[a.regionId] = (je[a.regionId] ?? 0) + 1;
        }
        const zuViel = Object.entries(je).find(([, n]) => n > max);
        return zuViel ? `${zuViel[0]}: ${zuViel[1]} aktive Angebote, höchstens ${max}` : null;
      },
    },
    {
      id: 'expose-grenzen',
      pruefe: (s) => {
        const p = angebotParameter();
        for (const a of Object.values(s.angebote)) {
          const { wahr, expose } = a;
          if (expose.flaecheM2x100 < wahr.flaecheM2x100) return `${a.id}: Exposé-Fläche unter der wahren`;
          if (expose.flaecheM2x100 * EINS > wahr.flaecheM2x100 * (EINS + p.schoenungFlaecheMaxBp))
            return `${a.id}: Exposé-Fläche über der Schönungsgrenze`;
          if (expose.istMieteCent < wahr.istMieteCent) return `${a.id}: Exposé-Miete unter der Ist-Miete`;
          if (expose.istMieteCent * EINS > wahr.istMieteCent * (EINS + p.schoenungMieteMaxBp))
            return `${a.id}: Exposé-Miete über der Schönungsgrenze`;
          if (!(a.preisCent > 0)) return `${a.id}: Preis nicht positiv`;
        }
        return null;
      },
    },
  ],
};
