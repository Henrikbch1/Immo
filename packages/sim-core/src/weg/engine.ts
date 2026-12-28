/**
 * WEG-Engine (02 §1.5 A03, A15, §2.10, Z8, Z10): Hausgeld je Objekt und Monat ab Nutzen-Lasten-Wechsel, aufgeteilt nach den
 * Positionen des Wirtschaftsplans (umlagefähige Positionen mit `betrkvNr`, nicht umlagefähige und Rücklage je als eine
 * Buchung). Der Eigentümer trägt es voll, unabhängig vom Vermietungsstatus (INV-36). Die WEG eines Objekts kommt beim
 * ersten Hausgeld in den Spielstand; fest steht sie schon mit dem Angebot (`wegVorKauf`, Z25). Im Dezember bucht A15 die Abrechnungsspitze der WEG-Jahresabrechnung.
 */
import type { Draft } from 'immer';
import type { Angebot } from '../angebote/typen.ts';
import { objektArt } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { BETRKV_KATALOG } from '../betriebskosten/katalog.ts';
import { bauteilplan } from '../gebaeude/bauteile.ts';
import { gebaeudeOrNull } from '../gebaeude/select.ts';
import type { Gebaeude } from '../gebaeude/typen.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { hausgeld, ruecklageZufuehrungMonat, wegIdFuer, wegVorKauf } from './hausgeld.ts';
import type { Weg, WegAbrechnungsPosten } from './typen.ts';
import { versammlungA09 } from './versammlung.ts';

const EINS = 10_000;

function bezug(objektId: string, schritt: string) {
  return {
    objektId,
    einheitId: einheitIdFuer(objektId),
    ursache: { typ: 'SCHRITT', id: schritt } as const,
  };
}

function hausgeldA03(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const neu: Weg[] = [];
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    const a = s.angebote[o.angebotId] as Angebot | undefined;
    if (!a || monat < o.nlw || objektArt(o) === 'MFH') continue;
    const vorhanden = Object.hasOwn(s.weg, wegIdFuer(o.id)) ? s.weg[wegIdFuer(o.id)] : undefined;
    const weg = vorhanden ?? wegVorKauf(a, s.meta.seed, monat, o.id);
    const b = bezug(o.id, 'A03');
    let nicht = 0;
    let ruecklage = 0;
    for (const { position, anteilCent } of hausgeld(weg)) {
      const k = BETRKV_KATALOG[position.art];
      if (k.umlagefaehig && k.nr !== null) {
        if (anteilCent !== 0) {
          ctx.buche({ art: 'HAUSGELD_UMLAGEF', betragCent: -anteilCent, betrkvNr: k.nr, ...b });
        }
      } else if (position.art === 'RUECKLAGE') ruecklage += anteilCent;
      else nicht += anteilCent;
    }
    if (nicht !== 0) ctx.buche({ art: 'HAUSGELD_NICHT_UMLAGEF', betragCent: -nicht, ...b });
    if (ruecklage !== 0) ctx.buche({ art: 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG', betragCent: -ruecklage, ...b });
    // Die Rücklage der Gemeinschaft wächst um die Zuführung aller Eigentümer.
    neu.push({ ...weg, ruecklageCent: cents(weg.ruecklageCent + ruecklageZufuehrungMonat(weg)) });
  }
  if (neu.length === 0) return;
  ctx.aendere((d) => {
    for (const w of neu) d.weg[w.id] = w as Draft<Weg>;
  });
}

/**
 * Dezember: Abrechnungsspitze. Die Ist-Kosten je Position weichen vom Wirtschaftsplan ab (Strom `WEG`, Schlüssel WEG, Jahr,
 * Position); die Differenz zur Zahlung des Jahres bucht die Gemeinschaft als Nachschuss oder Guthaben. Vereinfachung: im
 * Dezember vorgezogen, die Abrechnung der WEG kommt in Wirklichkeit im Folgejahr. Die Rücklage hat keine Spitze.
 */
function jahresabrechnungA15(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  if (monatVon(monat) !== 12) return;
  const jahr = jahrVon(monat);
  const streu = pw('weg.abrechnung.streuung');
  const geaendert: Weg[] = [];
  for (const id of Object.keys(s.weg).sort()) {
    const weg = s.weg[id] as Weg;
    const o = s.objekte[weg.objektId];
    if (!o || Object.hasOwn(weg.abrechnungen, String(jahr))) continue;
    // Monate dieses Jahres, in denen Hausgeld gebucht wurde (ab Nutzen-Lasten-Wechsel).
    const ersterMonat = Math.max(o.nlw, monat - 11);
    const monate = monat - ersterMonat + 1;
    const b = bezug(o.id, 'A15');
    const posten: WegAbrechnungsPosten[] = [];
    let nicht = 0;
    for (const { position, anteilCent } of hausgeld(weg)) {
      if (position.art === 'RUECKLAGE') continue;
      const plan = anteilCent * monate;
      const dev = ctx.rng('WEG', weg.id, jahr, position.id).ganz(-streu, streu, 0);
      const ist = Math.max(0, plan + roundHalfAwayFromZero((plan * dev) / EINS));
      posten.push({ id: position.id, art: position.art, planCent: cents(plan), istCent: cents(ist) });
      const spitze = ist - plan;
      const k = BETRKV_KATALOG[position.art];
      if (k.umlagefaehig && k.nr !== null) {
        if (spitze !== 0) ctx.buche({ art: 'HAUSGELD_SPITZE', betragCent: -spitze, betrkvNr: k.nr, ...b });
      } else nicht += spitze;
    }
    if (nicht !== 0) ctx.buche({ art: 'HAUSGELD_SPITZE', betragCent: -nicht, ...b });
    geaendert.push({
      ...weg,
      // Z11: Das Rücklagen-Soll folgt dem Bauteilplan (Gemeinschaftseigentum der ganzen WEG mal Planungszeitraum).
      ruecklageSollCent: ruecklageSoll(s.gebaeude, weg, monat),
      abrechnungen: { ...weg.abrechnungen, [String(jahr)]: { jahr, posten } },
    });
  }
  if (geaendert.length === 0) return;
  ctx.aendere((d) => {
    for (const w of geaendert) d.weg[w.id] = w as Draft<Weg>;
  });
}

/** Soll der Instandhaltungsrücklage aus dem Bauteilplan (A15); ohne Gebäude bleibt das bisherige Soll. */
function ruecklageSoll(gebaeude: Record<string, Gebaeude>, weg: Weg, monat: MonthIndex): Cents {
  const g = gebaeudeOrNull({ gebaeude }, weg.objektId);
  const mea = weg.einheiten.find((e) => e.eigentuemer === 'SPIELER')?.meaBp ?? 0;
  if (!g || mea <= 0) return weg.ruecklageSollCent;
  const jahr = bauteilplan(g, monat).jahresbedarfGeCent;
  return cents(roundHalfAwayFromZero((jahr * EINS * pw('weg.ruecklage.sollJahre')) / mea));
}

export const wegEngine: Engine = {
  id: 'weg',
  schritte: [
    { id: 'A03', lauf: hausgeldA03 },
    { id: 'A09', lauf: versammlungA09 },
    { id: 'A15', lauf: jahresabrechnungA15 },
  ],
  invarianten: [
    {
      id: 'weg-mea-100',
      pruefe: (s) => {
        for (const id of Object.keys(s.weg).sort()) {
          const w = s.weg[id] as Weg;
          const summe = w.einheiten.reduce((a, e) => a + e.meaBp, 0);
          if (summe !== EINS) return `${w.id}: Miteigentumsanteile ergeben ${summe} statt ${EINS}`;
        }
        return null;
      },
    },
  ],
};

export type { Cents };
