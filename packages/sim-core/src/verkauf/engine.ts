/**
 * Verkaufs-Engine A08 (02 §2.16, Z16): Vorbereitung, Interessenten und Gebote (Strom `SALE`), Verhandlung, Beurkundung, Vollzug
 * mit Darlehensablösung. Der wahre Wert fließt nur in die Gebote der Käufer ein (INV-17), nie in eine Sicht des Spielers. Ein
 * Käufer kann vor der Beurkundung abspringen oder seine Finanzierung verlieren; dann ist das Objekt wieder im Verkauf.
 * Gutachten melden hier ihr Ergebnis im Fertigmonat (`GUTACHTEN_FERTIG`).
 */
import { sichtWahr } from '../bewertung/sichten.ts';
import { cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import { regionStatisch } from '../welt/typen.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { interessentenImMonat } from './logik.ts';
import type { Kaufgebot, Verkaufsvorgang } from './typen.ts';
import { vollzieheVerkauf } from './vollzug.ts';

const EINS = 10_000;

function meldeGebote(ctx: SchrittKontext, v: Verkaufsvorgang, neue: Kaufgebot[]): void {
  if (neue.length === 0) return;
  const bestes = neue.reduce((a, g) => (g.preisCent > a.preisCent ? g : a));
  ctx.melde({
    id: `VERKAUF_GEBOT-${v.id}-${ctx.monat}`,
    code: 'VERKAUF_GEBOT',
    monat: ctx.monat,
    params: {
      objektId: v.objektId,
      vorgangId: v.id,
      anzahl: neue.length,
      preisCent: bestes.preisCent,
      listenpreisCent: v.listenpreisCent,
    },
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  });
}

function schritt(ctx: SchrittKontext): void {
  const { s, monat } = ctx;

  for (const id of Object.keys(s.verkauf.gutachten).sort()) {
    const g = s.verkauf.gutachten[id];
    if (g && g.fertig === monat) {
      ctx.melde({
        id: `GUTACHTEN_FERTIG-${g.id}`,
        code: 'GUTACHTEN_FERTIG',
        monat,
        params: {
          objektId: g.objektId,
          gutachtenId: g.id,
          wertCent: g.wertCent,
          genauigkeitBp: g.genauigkeitBp,
        },
        gelesen: false,
        stoppt: false,
        status: 'INFO',
      });
    }
  }

  for (const id of Object.keys(s.verkauf.vorgaenge).sort()) {
    const alt = s.verkauf.vorgaenge[id];
    if (!alt) continue;
    const o = Object.hasOwn(s.objekte, alt.objektId) ? s.objekte[alt.objektId] : undefined;
    if (!o) continue;
    let v: Verkaufsvorgang = alt;

    if (v.status === 'VORBEREITUNG' && monat >= v.beginn) v = { ...v, status: 'VERMARKTUNG' };

    if (v.status === 'VERMARKTUNG') {
      const gueltig = pw('sale.gebot.gueltig');
      const gebote: Kaufgebot[] = v.gebote.map((g) =>
        g.status === 'OFFEN' && monat - g.monat >= gueltig ? { ...g, status: 'ZURUECKGEZOGEN' } : g,
      );
      let neue: Kaufgebot[] = [];
      if (ctx.welt && o.regionId in s.regionen) {
        const wert = sichtWahr(s, regionStatisch(ctx.welt, o.regionId), o.id);
        neue = interessentenImMonat(
          (...k) => ctx.rng('SALE', ...k),
          v.id,
          monat,
          wert,
          v.listenpreisCent,
          v.kanal,
          gebote.length + 1,
        );
      }
      const mindest = v.mindestpreisCent;
      if (mindest !== undefined)
        neue = neue.map((g) => (g.preisCent < mindest ? { ...g, status: 'ABGELEHNT' } : g));
      v = { ...v, gebote: [...gebote, ...neue] };
      meldeGebote(
        ctx,
        v,
        neue.filter((g) => g.status === 'OFFEN'),
      );
    } else if (v.status === 'VERHANDLUNG' && v.beurkundet !== undefined && monat >= v.beurkundet) {
      // Notverkauf und Versteigerung stehen fest: kein Absprung, kein Finanzierungsrisiko.
      const springt =
        v.notlage === undefined &&
        ctx.rng('SALE', v.id, monat, 'absprung').zahl() * EINS < pw('sale.absprung');
      if (springt) {
        const { angenommen: _a, beurkundet: _b, vollzugMonat: _c, ...rest } = v;
        void _a;
        void _b;
        void _c;
        v = {
          ...rest,
          status: 'VERMARKTUNG',
          gebote: v.gebote.map((g) => (g.status === 'ANGENOMMEN' ? { ...g, status: 'ZURUECKGEZOGEN' } : g)),
        };
        ctx.melde({
          id: `VERKAUF_ABSPRUNG-${v.id}-${monat}`,
          code: 'VERKAUF_ABSPRUNG',
          monat,
          params: { objektId: v.objektId, vorgangId: v.id },
          gelesen: false,
          stoppt: false,
          status: 'INFO',
        });
      } else {
        v = { ...v, status: 'BEURKUNDET' };
      }
    } else if (v.status === 'BEURKUNDET' && v.vollzugMonat !== undefined && monat >= v.vollzugMonat) {
      const scheitert =
        ctx.rng('SALE', v.id, monat, 'finanzierung').zahl() * EINS < pw('sale.finanzierung.ausfall');
      if (scheitert) {
        const { angenommen: _a, beurkundet: _b, vollzugMonat: _c, ...rest } = v;
        void _a;
        void _b;
        void _c;
        v = {
          ...rest,
          status: 'VERMARKTUNG',
          gebote: v.gebote.map((g) => (g.status === 'ANGENOMMEN' ? { ...g, status: 'ZURUECKGEZOGEN' } : g)),
        };
        ctx.melde({
          id: `VERKAUF_FINANZIERUNG_GESCHEITERT-${v.id}-${monat}`,
          code: 'VERKAUF_FINANZIERUNG_GESCHEITERT',
          monat,
          params: { objektId: v.objektId, vorgangId: v.id },
          gelesen: false,
          stoppt: false,
          status: 'INFO',
        });
      } else {
        const preis = v.angenommen?.preisCent;
        if (preis !== undefined) {
          vollzieheVerkauf(s, v, cents(preis), monat, ctx);
          continue;
        }
      }
    }

    if (v !== alt) {
      const neu = v;
      ctx.aendere((d) => {
        d.verkauf.vorgaenge[neu.id] = neu;
      });
    }
  }
}

export const verkaufEngine: Engine = {
  id: 'verkauf',
  schritte: [{ id: 'A08', lauf: schritt }],
  invarianten: [
    {
      id: 'vorgang-objekt',
      pruefe: (s) => {
        const seen = new Set<string>();
        for (const v of Object.values(s.verkauf.vorgaenge)) {
          if (v.status === 'VOLLZOGEN' || v.status === 'ABGEBROCHEN') continue;
          if (!Object.hasOwn(s.objekte, v.objektId))
            return `${v.id}: laufender Verkauf ohne Objekt ${v.objektId}`;
          if (seen.has(v.objektId)) return `${v.id}: zwei laufende Verkäufe für ${v.objektId}`;
          seen.add(v.objektId);
          if ((v.status === 'VERHANDLUNG' || v.status === 'BEURKUNDET') && !v.angenommen)
            return `${v.id}: ${v.status} ohne angenommenes Kaufgebot`;
        }
        return null;
      },
    },
    {
      id: 'vollzogen-nicht-im-bestand',
      pruefe: (s) => {
        for (const id of Object.keys(s.verkauf.vollzogen)) {
          if (Object.hasOwn(s.objekte, id)) return `${id}: verkauft und noch im Bestand`;
        }
        return null;
      },
    },
  ],
};
