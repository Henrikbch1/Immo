/**
 * Mängel-Engine (Sprint ZF, A09 nach Gebäude, Versammlung und Verkauf): Verdeckte Mängel zeigen sich, und behobene
 * verschwinden. Die Engine liest nur, was die anderen Engines im Monat getan haben, und führt den Stand am Objekt nach.
 *
 * - Gewerk: bekannt seit der Übergabe; `AKUT`, solange Heizung oder Dach ausgefallen sind, bei Elektrik und Fenstern nach einem
 *   Monatswurf mit Mietminderung; erledigt, sobald das Bauteil ersetzt ist.
 * - Feuchte: Monatswurf (Strom `BUILDING`), danach `AKUT` mit Mietminderung, bis die Sanierung fertig ist.
 * - Sonderumlage: bekannt mit der Einladung, erledigt, sobald die Gemeinschaft das Bauteil ersetzt hat.
 * - Baulast: Ein Kaufinteressent sieht im Baulastenverzeichnis nach.
 */
import type { Draft } from 'immer';
import { einheitenVon } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { papierZu } from '../dokumente/rueckblick.ts';
import { bauteilVon } from '../gebaeude/bauteile.ts';
import { gebaeudeOrNull } from '../gebaeude/select.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { info } from '../vermietung/meldung.ts';
import { wegIdFuer } from '../weg/hausgeld.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { feuchteRateBp, fundNachricht } from './logik.ts';
import type { MangelFund, ObjektMangel } from './typen.ts';

const EINS = 10_000;

/** Projekt, das in diesem Monat für das Bauteil abgenommen wurde. */
function abgenommen(
  s: Pick<Spielstand, 'projekte'>,
  objektId: string,
  bauteil: ObjektMangel['bauteil'],
  monat: MonthIndex,
): string | undefined {
  return Object.keys(s.projekte)
    .sort()
    .find((id) => {
      const p = s.projekte[id];
      return p?.objektId === objektId && p.bauteil === bauteil && p.abnahmeMonat === monat;
    });
}

/** Neuer Stand eines Mangels in diesem Monat, dazu der Fund, falls er gerade herauskam. */
function naechsterStand(
  ctx: SchrittKontext,
  o: Objekt,
  m: ObjektMangel,
): { mangel: ObjektMangel; fund?: MangelFund } {
  const { s, monat } = ctx;
  switch (m.code) {
    case 'GEWERK': {
      const g = gebaeudeOrNull(s, o.id);
      if (!g || !m.bauteil) return { mangel: m };
      const b = bauteilVon(g, m.bauteil);
      if (!b.mangel) {
        const projektId = abgenommen(s, o.id, m.bauteil, monat);
        return { mangel: { ...m, status: 'ERLEDIGT', ...(projektId ? { projektId } : {}) } };
      }
      if (m.bauteil === 'ELEKTRIK' || m.bauteil === 'FENSTER') {
        // Beide fallen nicht ganz aus: Ab dem ersten Ärger mindert der Mieter, bis das Bauteil ersetzt ist (ZR).
        if (m.status === 'AKUT') return { mangel: m };
        const aerger =
          ctx.rng('BUILDING', monat, o.id, 'gewerk').ganz(0, EINS - 1, 0) <
          pw(`mangel.gewerk.rate.${m.bauteil}`);
        if (!aerger) return { mangel: m };
        return { mangel: { ...m, status: 'AKUT' }, fund: istVermietet(s, o.id) ? 'MIETER' : 'SELBST' };
      }
      const status = b.ausgefallenSeit !== undefined ? 'AKUT' : 'BEKANNT';
      return { mangel: m.status === status ? m : { ...m, status } };
    }
    case 'SONDERUMLAGE': {
      const g = gebaeudeOrNull(s, o.id);
      const weg = s.weg[wegIdFuer(o.id)];
      const eingeladen = weg?.beschluesse.some((b) => b.bauteil === m.bauteil) ?? false;
      const fund = m.status === 'VERDECKT' && eingeladen ? ('VERSAMMLUNG' as const) : undefined;
      const erledigt = g !== undefined && m.bauteil !== undefined && !bauteilVon(g, m.bauteil).mangel;
      if (!fund && !erledigt) return { mangel: m };
      return {
        mangel: { ...m, status: erledigt ? 'ERLEDIGT' : 'BEKANNT' },
        ...(fund ? { fund } : {}),
      };
    }
    case 'FEUCHTE': {
      if (m.fertig !== undefined) {
        if (monat < m.fertig) return { mangel: m };
        const { fertig: _f, ...rest } = m;
        void _f;
        return { mangel: { ...rest, status: 'ERLEDIGT' } };
      }
      if (m.status === 'AKUT') return { mangel: m };
      const sichtbar =
        ctx.rng('BUILDING', monat, o.id, 'feuchte').ganz(0, EINS - 1, 0) < feuchteRateBp(monat);
      if (!sichtbar) return { mangel: m };
      const vermietet = istVermietet(s, o.id);
      return {
        mangel: { ...m, status: 'AKUT' },
        // Auch ein bekannter Schaden meldet sich: Ab jetzt mindert der Mieter.
        fund: vermietet ? 'MIETER' : 'SELBST',
      };
    }
    case 'BAULAST': {
      if (m.status !== 'VERDECKT') return { mangel: m };
      const gebot = Object.values(s.verkauf.vorgaenge).some(
        (v) => v.objektId === o.id && v.gebote.length > 0,
      );
      return gebot ? { mangel: { ...m, status: 'BEKANNT' }, fund: 'KAEUFER' } : { mangel: m };
    }
    case 'MIETRUECKSTAND':
      return { mangel: m };
  }
}

/**
 * Deckt der Monatswechsel alles auf? Ein fertiges Verkehrswertgutachten nennt Bauschäden und Lasten, und am Ende eines
 * Szenarios oder einer Aufgabe macht der Abschluss Kassensturz: Unwissen soll die Bewertung nicht verbessern.
 */
function aufdeckung(s: Spielstand, objektId: string, naechster: MonthIndex): MangelFund | null {
  const fertig = Object.values(s.verkauf.gutachten).some(
    (g) => g.objektId === objektId && g.fertig === naechster,
  );
  if (fertig) return 'GUTACHTEN';
  const { szenario, challenge } = s.meta;
  const schluss = szenario?.endeMonat === naechster || (challenge && challenge.ende + 1 === naechster);
  return schluss ? 'ABSCHLUSS' : null;
}

function istVermietet(s: Pick<Spielstand, 'einheiten'>, objektId: string): boolean {
  return einheitenVon(s, objektId).some((e) => e.mvId !== undefined);
}

function maengelA09(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const neu = new Map<string, ObjektMangel[]>();
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    if (!o.maengel || o.maengel.length === 0 || monat < o.nlw) continue;
    const alles = aufdeckung(s, id, plusMonate(monat, 1));
    const liste = o.maengel.map((m) => {
      if (m.status === 'ERLEDIGT') return m;
      const stand = naechsterStand(ctx, o, m);
      const { mangel: neuer, fund } =
        alles && stand.mangel.status === 'VERDECKT'
          ? { mangel: { ...stand.mangel, status: 'BEKANNT' as const }, fund: alles }
          : stand;
      const mangel = neuer.status === 'ERLEDIGT' ? { ...neuer, erledigt: monat } : neuer;
      if (mangel.code === 'FEUCHTE' && mangel.status === 'ERLEDIGT')
        ctx.melde(info('MANGEL_BEHOBEN', monat, `${o.id}-${m.code}`, { objektId: o.id, mangel: m.code }));
      if (!fund) return mangel;
      const w = Object.hasOwn(s.wissen, o.angebotId) ? s.wissen[o.angebotId] : undefined;
      const papier = papierZu(w, s.angebote[o.angebotId], s.meta.seed, m.code);
      ctx.melde(fundNachricht(o, mangel, fund, w, monat, istVermietet(s, o.id), papier));
      return mangel.entdeckt ? mangel : { ...mangel, entdeckt: { monat, durch: fund } };
    });
    if (liste.some((m, i) => m !== o.maengel?.[i])) neu.set(id, liste);
  }
  if (neu.size === 0) return;
  ctx.aendere((d) => {
    for (const [id, liste] of neu) {
      const o = d.objekte[id];
      if (o) o.maengel = liste as Draft<ObjektMangel[]>;
    }
  });
}

export const maengelEngine: Engine = {
  id: 'maengel',
  schritte: [{ id: 'A09', lauf: maengelA09 }],
  invarianten: [
    {
      id: 'mangel-entdeckt',
      pruefe: (s) => {
        for (const id of Object.keys(s.objekte).sort())
          for (const m of s.objekte[id]?.maengel ?? [])
            if ((m.status === 'BEKANNT' || m.status === 'AKUT') && !m.entdeckt)
              return `${id}: Mangel ${m.code} ist ${m.status}, aber nie entdeckt`;
        return null;
      },
    },
  ],
};
