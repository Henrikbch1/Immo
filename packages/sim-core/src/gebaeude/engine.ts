/**
 * Gebäude-Engine (02 §1.5 A04, §2.11, Z11): legt das Gebäude beim ersten Monat nach dem Nutzen-Lasten-Wechsel an, altert die
 * Bauteile und würfelt den Ausfall (Strom `BUILDING`, Schlüssel Monat, Objekt, Bauteil). Heizung, Dach und Leitungen können
 * ausfallen; die Folgen tragen die Ereignis-Engine (E-26) und die Versicherungs-Engine (Schadenfall). Projekte laufen in
 * `projekte.ts` (B-Schritt der Abnahme und Abschläge).
 */
import type { Draft } from 'immer';
import type { Angebot } from '../angebote/typen.ts';
import { istAlleineigentum } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { cents } from '../kern/geld.ts';
import { wegIdFuer } from '../weg/hausgeld.ts';
import type { Weg } from '../weg/typen.ts';
import { spielerAnteilCent } from '../weg/versammlung.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { altere, type BauteilMangel, gebaeudeErzeugen, notreparatur } from './bauteile.ts';
import { hazard } from './hazard.ts';
import { projekteA04 } from './projekte.ts';
import type { Gebaeude } from './typen.ts';

const EINS = 10_000;

/**
 * Bauteilmängel des Objekts mit den Kosten, die sie auslösen. Bei einer Sonderumlage zahlt die Gemeinschaft zuerst aus der
 * Rücklage und legt nur den Rest um. Damit bei dir der Betrag des Mangels ankommt, kommt dein Anteil an der Rücklage dazu.
 */
function bauteilMaengel(o: Objekt, weg: Weg | undefined): BauteilMangel[] {
  const liste: BauteilMangel[] = [];
  for (const m of o.maengel ?? []) {
    if (!m.bauteil || m.status === 'ERLEDIGT') continue;
    const ruecklage = m.code === 'SONDERUMLAGE' && weg ? spielerAnteilCent(weg, weg.ruecklageCent) : 0;
    liste.push({ bauteil: m.bauteil, kostenCent: cents(m.kostenCent + ruecklage) });
  }
  return liste;
}

function gebaeudeA04(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const geaendert: Gebaeude[] = [];
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    const a = s.angebote[o.angebotId] as Angebot | undefined;
    if (!a || monat < o.nlw) continue;
    const vorhanden = Object.hasOwn(s.gebaeude, o.id) ? s.gebaeude[o.id] : undefined;
    const g =
      vorhanden ??
      gebaeudeErzeugen({
        objektId: o.id,
        angebot: a,
        baujahr: a.wahr.baujahr,
        zustand: a.wahr.zustand,
        flaecheM2x100: a.wahr.flaecheM2x100,
        monat,
        rng: ctx.rng,
        alleineigentum: istAlleineigentum(o),
        ...(o.maengel ? { maengel: bauteilMaengel(o, s.weg[wegIdFuer(o.id)]) } : {}),
      });
    let veraendert = vorhanden === undefined;
    const bauteile = g.bauteile.map((b0) => {
      let b = altere(b0, monat);
      // Dach und Leitungen behebt die Gemeinschaft im Folgemonat (Notreparatur); die Heizung wartet auf deine Entscheidung.
      if (
        (b.typ === 'DACH' || b.typ === 'LEITUNGEN') &&
        b.ausgefallenSeit !== undefined &&
        b.ausgefallenSeit < monat
      ) {
        b = notreparatur(b, monat);
      }
      const h = hazard(b, monat);
      if (h > 0 && ctx.rng('BUILDING', monat, o.id, b.typ).ganz(0, EINS - 1, 0) < h) {
        b = { ...b, ausgefallenSeit: monat };
      }
      if (
        b.zustandWahr !== b0.zustandWahr ||
        b.restnutzungWahrMonate !== b0.restnutzungWahrMonate ||
        b.ausgefallenSeit !== b0.ausgefallenSeit
      ) {
        veraendert = true;
      }
      return b;
    });
    if (veraendert) geaendert.push({ ...g, bauteile });
  }
  if (geaendert.length === 0) return;
  ctx.aendere((d) => {
    for (const g of geaendert) d.gebaeude[g.objektId] = g as Draft<Gebaeude>;
  });
}

export const gebaeudeEngine: Engine = {
  id: 'gebaeude',
  // Zweiter A04-Schritt der Engine: Projekte sehen das gealterte Gebäude dieses Monats.
  schritte: [
    { id: 'A04', lauf: gebaeudeA04 },
    { id: 'A04', lauf: projekteA04 },
  ],
};
