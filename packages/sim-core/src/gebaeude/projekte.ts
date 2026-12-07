/**
 * Projektfortschritt (02 §2.11, A04 nach der Alterung): Ankündigungsfrist, Baubeginn mit dem Wurf der verdeckten Mehrkosten
 * (Strom `BUILDING`, Schlüssel Projekt), Abschläge je Bauzeitmonat, Abnahme mit Restzahlung, Förderzuschuss und Austausch des
 * Bauteils. Ein Projekt braucht keine Zustimmung; die Duldung des Mieters (§ 555d BGB) wird nicht gewürfelt.
 */
import type { Draft } from 'immer';
import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { BuchungsArt } from '../speichern/spielstand.ts';
import type { SchrittKontext } from '../zeit/engine.ts';
import { bauteilVon, ersetze } from './bauteile.ts';
import { abnahmeMonatPlan, abschlagCent, gesamtkostenCent, wuerfleMehrkosten } from './massnahmen.ts';
import { gebaeudeOrNull } from './select.ts';
import type { Bauprojekt, Gebaeude } from './typen.ts';

function buchungsArt(p: Bauprojekt): BuchungsArt {
  return p.umfang === 'MODERNISIERUNG' ? 'MODERNISIERUNG' : 'INSTANDHALTUNG';
}

/** Frühester Baubeginn eines beauftragten Projekts. */
export function fruehesterBaubeginn(p: Bauprojekt): MonthIndex | undefined {
  if (p.status === 'ANGEKUENDIGT' && p.angekuendigtMonat !== undefined)
    return plusMonate(p.angekuendigtMonat, pw('building.ankuendigung.frist'));
  if (p.status === 'BEAUFTRAGT' && p.beauftragtMonat !== undefined)
    return plusMonate(p.beauftragtMonat, pw('building.vorlauf'));
  return undefined;
}

export function projekteA04(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const projekte: Bauprojekt[] = [];
  const gebaeude = new Map<string, Gebaeude>();
  for (const id of Object.keys(s.projekte).sort()) {
    let p = s.projekte[id] as Bauprojekt;
    if (p.status !== 'ANGEKUENDIGT' && p.status !== 'BEAUFTRAGT' && p.status !== 'BAU') continue;
    const g = gebaeude.get(p.objektId) ?? gebaeudeOrNull(s, p.objektId);
    const angebot = p.gewaehlt === undefined ? undefined : p.angebote.find((a) => a.nr === p.gewaehlt);
    if (!g || !angebot) continue;
    const bezug = { objektId: p.objektId, ursache: { typ: 'SCHRITT', id: 'A04' } as const };
    const beginn = fruehesterBaubeginn(p);
    if (beginn !== undefined && monat >= beginn) {
      const mehr = wuerfleMehrkosten(angebot, ctx.rng('BUILDING', 'mehrkosten', p.id));
      p = { ...p, status: 'BAU', baubeginn: monat, mehrkostenCent: mehr };
    }
    if (p.status === 'BAU' && p.baubeginn !== undefined) {
      if (monat < abnahmeMonatPlan(p.baubeginn, p.dauerMonate)) {
        const abschlag = abschlagCent(p);
        ctx.buche({ art: buchungsArt(p), betragCent: -abschlag, ...bezug });
        p = { ...p, bezahltCent: (p.bezahltCent + abschlag) as Bauprojekt['bezahltCent'] };
      } else {
        const rest = gesamtkostenCent(p) - p.bezahltCent;
        if (rest > 0) ctx.buche({ art: buchungsArt(p), betragCent: -rest, ...bezug });
        if (p.foerderungCent > 0)
          ctx.buche({ art: 'FOERDERZUSCHUSS', betragCent: p.foerderungCent, ...bezug });
        p = { ...p, status: 'ABGENOMMEN', abnahmeMonat: monat, bezahltCent: gesamtkostenCent(p) };
        const alt = bauteilVon(g, p.bauteil);
        const wissen = { ...g.wissen };
        delete wissen[p.bauteil];
        const heizung =
          p.bauteil === 'HEIZUNG' && p.umfang === 'MODERNISIERUNG'
            ? { traeger: 'WP' as const, einbauJahr: ersetze(alt, monat).einbauJahr }
            : g.heizung;
        gebaeude.set(g.objektId, {
          ...g,
          heizung,
          wissen,
          bauteile: g.bauteile.map((b) => (b.typ === p.bauteil ? ersetze(b, monat) : b)),
        });
      }
    }
    projekte.push(p);
  }
  if (projekte.length === 0) return;
  ctx.aendere((d) => {
    for (const p of projekte) d.projekte[p.id] = p as Draft<Bauprojekt>;
    for (const [id, g] of gebaeude) d.gebaeude[id] = g as Draft<Gebaeude>;
  });
}
