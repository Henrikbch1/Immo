/**
 * Nettovermögen nach der verbindlichen Definition (01 §9, 02 §2.18, Z21 T1): Σ Marktwerte (Modellwert mit Bandbreite)
 * − Σ Restschulden + Liquidität, in Euro des Spieljahres; die reale Sicht rechnet über den Verbraucherpreisindex des
 * Spiels in Euro des Spielstarts zurück. Treuhandgelder (Kautionen) zählen nie (INV-24). Der Marktwert kommt aus
 * `wertKern`, nicht aus dem Wissen des Spielers: ein Gutachten verschiebt das Nettovermögen nicht (INV-16).
 * Dazu die Messgrößen der Meilensteine und Ziele, die nur Hauptbuch und Zustand lesen (INV-04).
 */
import { buchungenVonBis } from '../buch/journal.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { marktwertBand } from '../projektion/objektDetail.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';
import { STEUER_KLASSE } from '../steuer/klassen.ts';
import type { Welt } from '../welt/typen.ts';

/** Basis des Verbraucherpreisindex im Spiel (`makro.vpiIdx`, 1 000 000 = Spielstart). */
const VPI_BASIS = 1_000_000;

export interface WertBand {
  vonCent: Cents;
  mitteCent: Cents;
  bisCent: Cents;
}

export interface Nettovermoegen {
  nominal: WertBand;
  real: WertBand;
  explain: Kennzahl;
}

/** Marktwert eines Objekts als WertBand (Modellwert; ohne Welt der Kaufpreis mit Modellband). */
export function marktwertObjekt(
  s: Spielstand,
  welt: Welt | null,
  objektId: string,
): { vonCent: number; bisCent: number } {
  if (welt) return marktwertBand(s, welt, objektId);
  const o = s.objekte[objektId];
  if (!o) throw new RangeError(`Objekt unbekannt: ${objektId}`);
  const band = pw('bewertung.modellband');
  return {
    vonCent: roundHalfAwayFromZero((o.kaufpreisCent * (10_000 - band)) / 10_000),
    bisCent: roundHalfAwayFromZero((o.kaufpreisCent * (10_000 + band)) / 10_000),
  };
}

function mitte(b: { vonCent: number; bisCent: number }): number {
  return roundHalfAwayFromZero((b.vonCent + b.bisCent) / 2);
}

/** Σ Marktwerte aller Objekte (Mitte des Bands) in Cent. */
export function marktwertSumme(s: Spielstand, welt: Welt | null): number {
  let x = 0;
  for (const id of Object.keys(s.objekte).sort()) x += mitte(marktwertObjekt(s, welt, id));
  return x;
}

/** Σ Restschulden der ausgezahlten Darlehen in Cent. */
export function restschuldSumme(s: Pick<Spielstand, 'darlehen'>): number {
  let x = 0;
  for (const d of Object.values(s.darlehen)) if (d.status === 'AUSGEZAHLT') x += d.restschuldCent;
  return x;
}

/** Faktor Nominal → Real als Bruch (Zähler, Nenner): Euro des Spielstarts. */
function realFaktor(s: Pick<Spielstand, 'makro'>): [number, number] {
  return [VPI_BASIS, s.makro?.vpiIdx ?? VPI_BASIS];
}

export function nettovermoegenBand(s: Spielstand, welt: Welt | null): Nettovermoegen {
  let von = 0;
  let mit = 0;
  let bis = 0;
  for (const id of Object.keys(s.objekte).sort()) {
    const b = marktwertObjekt(s, welt, id);
    von += b.vonCent;
    bis += b.bisCent;
    mit += mitte(b);
  }
  const schulden = restschuldSumme(s);
  const giro = s.konten.giroCent;
  const nominal: WertBand = {
    vonCent: cents(giro + von - schulden),
    mitteCent: cents(giro + mit - schulden),
    bisCent: cents(giro + bis - schulden),
  };
  const [z, n] = realFaktor(s);
  const r = (x: number) => cents(roundHalfAwayFromZero((x * z) / n));
  const explain = abgeleitet({
    schluessel: 'wertung.nettovermoegen',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    rundung: 'cent',
    herleitung: [
      eingabe('girokonto', giro, 'EUR'),
      eingabe('marktwerte', mit, 'EUR'),
      eingabe('restschulden', schulden, 'EUR', '−'),
    ],
  });
  return {
    nominal,
    real: { vonCent: r(nominal.vonCent), mitteCent: r(nominal.mitteCent), bisCent: r(nominal.bisCent) },
    explain,
  };
}

/** Cashflow der Bewirtschaftung vor Steuern (Einnahmen und Kosten der Objekte einschließlich Tilgung und Rücklage). */
function istBewirtschaftung(b: Buchung): boolean {
  const k = STEUER_KLASSE[b.art];
  return (
    k === 'EINNAHME' || k === 'WK_SOFORT' || k === 'ERHALTUNG' || k === 'NICHT_SOFORT' || b.art === 'TILGUNG'
  );
}

/** Steuerwirkung im Hauptbuch (Bescheide, Steuer auf Veräußerungsgewinne). */
function istSteuer(b: Buchung): boolean {
  return b.art === 'EST_BESCHEID' || b.art === 'SPEK_STEUER';
}

export interface CashflowFenster {
  /** Erster und letzter Monat des Fensters (einschließlich). */
  von: MonthIndex;
  bis: MonthIndex;
  monate: number;
  vorSteuernCent: number;
  nachSteuernCent: number;
}

/** Cashflow der letzten `monate` abgeschlossenen Monate vor `bis` (Standard: aktueller Monat ausgeschlossen). */
export function cashflowFenster(
  s: Pick<Spielstand, 'journal' | 'uhr'>,
  monate: number = pw('wertung.fenster.monate'),
  bisExklusiv: MonthIndex = s.uhr.monat,
): CashflowFenster {
  const von = (bisExklusiv - monate) as MonthIndex;
  let vor = 0;
  let steuer = 0;
  for (const b of buchungenVonBis(s.journal, von, bisExklusiv - 1)) {
    if (istBewirtschaftung(b)) vor += b.betragCent;
    else if (istSteuer(b)) steuer += b.betragCent;
  }
  return {
    von,
    bis: (bisExklusiv - 1) as MonthIndex,
    monate,
    vorSteuernCent: vor,
    nachSteuernCent: vor + steuer,
  };
}

/** Durchschnitt je Monat (gerundet) eines Fensterwerts. */
export function jeMonat(summeCent: number, monate: number): number {
  return monate > 0 ? roundHalfAwayFromZero(summeCent / monate) : 0;
}

/** Angebote, für die vor dem Kaufangebot Besichtigung und Unterlagen gebucht waren (vollständige Prüfung). */
export function vollstaendigGepruefteKaeufe(s: Spielstand): string[] {
  const aus: string[] = [];
  for (const o of Object.values(s.objekte).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const angebot = o.angebotId;
    const angebotNr = s.befehlslog.findIndex(
      (b) => b.typ === 'kaufangebot' && s.deals[b.dealId]?.angebotId === angebot,
    );
    const grenze = angebotNr === -1 ? s.befehlslog.length : angebotNr;
    const vor = s.befehlslog.slice(0, grenze);
    const sicht = vor.some((b) => b.typ === 'besichtigungBuchen' && b.angebotId === angebot);
    const unterlagen = vor.some((b) => b.typ === 'unterlagenAnfordern' && b.angebotId === angebot);
    if (sicht && unterlagen) aus.push(o.id);
  }
  return aus;
}
