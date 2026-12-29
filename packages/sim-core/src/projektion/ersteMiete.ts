/**
 * Die erste Miete eines Objekts (Z27 T5): der Monat, in dem zum ersten Mal Kaltmiete eingeht, und was davon nach Kosten und Rate
 * bleibt. Reine Sicht auf Journal und Darlehen; je Objekt gibt es diesen Monat genau einmal. Was du schon zu Spielbeginn hattest,
 * zählt nicht.
 */
import { gehoertZu, TEIL_DER_BUCHUNG } from '../aufloesung/zerlegung.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';

const EINS = 10_000;
const MONATE = 12;

export interface ErsteMiete {
  objektId: string;
  /** Kaltmiete und Vorauszahlungen der Mieter in diesem Monat. */
  mieteCent: Cents;
  /** Hausgeld, Betriebskosten, Verwaltung und Versicherung (negativ). */
  kostenCent: Cents;
  /** Erste Rate an die Bank (negativ, 0 ohne Darlehen). Sie geht oft erst im Folgemonat ab und zählt hier trotzdem mit. */
  rateCent: Cents;
  /** Teil der Rate, der deine Schuld senkt (negativ). */
  tilgungCent: Cents;
  /** Die Rate ist in diesem Monat noch nicht abgegangen. */
  rateFolgt: boolean;
  bleibtCent: Cents;
}

/** Erste Rate: gebucht im Mietmonat oder im Folgemonat, sonst aus den Darlehen gerechnet, die sie ab dann fordern. */
function ersteRate(
  s: Spielstand,
  darlehenIds: readonly string[],
  eigene: readonly Buchung[],
  monat: MonthIndex,
) {
  for (const m of [monat, monat + 1]) {
    const rate = eigene.filter(
      (b) =>
        b.monat === m && b.ursache?.typ !== 'BEFEHL' && (b.art === 'ZINS_DARLEHEN' || b.art === 'TILGUNG'),
    );
    if (rate.length === 0) continue;
    const summe = (x: readonly Buchung[]) => x.reduce((n, b) => n + b.betragCent, 0);
    return { rate: summe(rate), tilgung: summe(rate.filter((b) => b.art === 'TILGUNG')), folgt: m !== monat };
  }
  let rate = 0;
  let zins = 0;
  for (const id of darlehenIds) {
    const d = s.darlehen[id];
    if (d?.status !== 'AUSGEZAHLT') continue;
    rate += d.rateCent;
    zins += roundHalfAwayFromZero((d.restschuldCent * d.sollzinsBp) / (EINS * MONATE));
  }
  return { rate: 0 - rate, tilgung: 0 - Math.max(0, rate - zins), folgt: rate > 0 };
}

export function ersteMieten(s: Spielstand, monat: MonthIndex): ErsteMiete[] {
  const beginn = s.journal[0]?.monat;
  if (beginn === undefined) return [];
  const aus: ErsteMiete[] = [];
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id];
    if (!o || o.nlw < beginn || o.nlw > monat) continue;
    const eigene = s.journal.filter(gehoertZu(o));
    if (eigene.find((b) => b.art === 'MIETE_KALT')?.monat !== monat) continue;
    let miete = 0;
    let kosten = 0;
    for (const b of eigene) {
      // Einmaliges durch deine Entscheidungen (Inserat, Sondertilgung) gehört nicht zum laufenden Monat.
      if (b.monat !== monat || b.ursache?.typ === 'BEFEHL') continue;
      if (b.art === 'MIETE_KALT' || b.art === 'BK_VORAUSZAHLUNG') miete += b.betragCent;
      else if (TEIL_DER_BUCHUNG[b.art] === 'KOSTEN') kosten += b.betragCent;
    }
    const r = ersteRate(s, o.darlehenIds, eigene, monat);
    aus.push({
      objektId: id,
      mieteCent: cents(miete),
      kostenCent: cents(kosten),
      rateCent: cents(r.rate),
      tilgungCent: cents(r.tilgung),
      rateFolgt: r.folgt,
      bleibtCent: cents(miete + kosten + r.rate),
    });
  }
  return aus;
}
