/**
 * Ergebnis aus Vermietung und Verpachtung je Objekt und Jahr, gerechnet allein aus dem Hauptbuch (INV-04, 02 §2.13, Z12):
 * `Ergebnis = Einnahmen − Werbungskosten − AfA`. Zufluss und Abfluss zählen nach dem Buchungsmonat (Ledger-Monat gleich
 * Steuerjahr). Tilgung und Rücklagenzuführung stehen nur in der Brücke zum Cashflow, nie im Ergebnis. Eine Erhaltung im
 * Fenster der 15-%-Grenze wird bei Überschreitung zu Herstellungskosten (Tranchen der AfA) und fehlt dann in den Werbungskosten.
 */
import { buchungenVonBis } from '../buch/journal.ts';
import { abgeleitet, aus, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import { type Cents, cents } from '../kern/geld.ts';
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { selbstBewohnt } from '../wohnen/select.ts';
import {
  type AfaBasis,
  afa,
  afaErklaerung,
  afaMonate,
  afaSatzBp,
  type HerstellungsTranche,
  pausenMonate,
} from './afa.ts';
import { type Fenster15Stand, fenster15Stand } from './fenster15.ts';
import { STEUER_KLASSE } from './klassen.ts';
import { aufteilungVon, objektBaujahr, objekteImJahr, objektOrNull, verkauftIm } from './select.ts';
import type { ObjektErgebnis } from './typen.ts';

type Quelle = Pick<Spielstand, 'journal' | 'objekte' | 'einheiten' | 'angebote' | 'steuer' | 'verkauf'>;

/** AfA-Basis des Objekts mit den bis `bisMonat` bekannten Herstellungskosten aus der 15-%-Grenze. */
export function afaBasisVon(s: Quelle, objektId: string, bisMonat: MonthIndex): AfaBasis | undefined {
  const o = objektOrNull(s, objektId);
  const auf = aufteilungVon(s, objektId);
  if (!o || !auf) return undefined;
  const f = fenster15Stand(s, objektId, bisMonat);
  const tranchen: HerstellungsTranche[] = f?.ueberschritten
    ? f.buchungen.map((b) => ({ monat: b.monat, betragCent: b.kostenCent }))
    : [];
  return {
    gebaeudeAkCent: auf.gebaeudeAkCent,
    bodenAkCent: auf.bodenAkCent,
    satzBp: afaSatzBp(objektBaujahr(s, o)),
    methode: 'LINEAR',
    start: o.nlw,
    quelleAufteilung: auf.quelle,
    tranchen,
    ...(o.eigennutzung ? { pausen: o.eigennutzung } : {}),
    ...(verkauftIm(s, objektId) !== undefined ? { ende: verkauftIm(s, objektId) as MonthIndex } : {}),
  };
}

/**
 * Ergebnis eines Objekts im Jahr nach dem Wissen bis `bisMonat` (Standard: Ende des Jahres). Ein späteres Wissen (die Grenze
 * wird im Folgejahr überschritten) rechnet das Jahr rückwirkend neu: genau das ist der Anlass für den Änderungsbescheid.
 */
export function ergebnisObjektJahr(
  s: Quelle,
  objektId: string,
  jahr: number,
  bisMonat: MonthIndex = monthIndex(jahr, 12),
): ObjektErgebnis | undefined {
  const basis = afaBasisVon(s, objektId, bisMonat);
  if (!basis) return undefined;
  const fenster: Fenster15Stand | undefined = fenster15Stand(s, objektId, bisMonat);
  const herstellung = fenster?.ueberschritten === true;
  let einnahmen = 0;
  let wk = 0;
  let erhaltung = 0;
  let hk = 0;
  let tilgung = 0;
  let ruecklage = 0;
  let privat = 0;
  const o = objektOrNull(s, objektId);
  const selbst = (m: MonthIndex): boolean => o !== undefined && selbstBewohnt(o, m);
  const posten: ObjektErgebnis['posten'] = {};
  for (const b of buchungenVonBis(s.journal, monthIndex(jahr, 1), monthIndex(jahr, 12))) {
    if (b.objektId !== objektId) continue;
    const klasse = STEUER_KLASSE[b.art];
    // Kosten aus Monaten, in denen du selbst dort wohnst, sind privat. Eine späte Zahlung des Mieters bleibt Einnahme.
    if (selbst(b.monat) && (klasse === 'WK_SOFORT' || klasse === 'ERHALTUNG')) {
      privat -= b.betragCent;
      continue;
    }
    if (b.art === 'TILGUNG') tilgung -= b.betragCent;
    if (klasse === 'EINNAHME') {
      einnahmen += b.betragCent;
      posten[b.art] = (posten[b.art] ?? 0) + b.betragCent;
    } else if (klasse === 'WK_SOFORT') {
      wk -= b.betragCent;
      posten[b.art] = (posten[b.art] ?? 0) - b.betragCent;
    } else if (klasse === 'ERHALTUNG') {
      const imFenster = fenster !== undefined && b.monat >= fenster.start && b.monat <= fenster.ende;
      if (herstellung && imFenster) {
        hk -= b.betragCent;
      } else {
        wk -= b.betragCent;
        erhaltung -= b.betragCent;
        posten[b.art] = (posten[b.art] ?? 0) - b.betragCent;
      }
    } else if (klasse === 'NICHT_SOFORT') {
      ruecklage -= b.betragCent;
    }
  }
  const afaCent = afa(basis, jahr);
  return {
    objektId,
    einnahmenCent: cents(einnahmen),
    werbungskostenCent: cents(wk),
    erhaltungCent: cents(erhaltung),
    afaCent,
    ergebnisCent: cents(einnahmen - wk - afaCent),
    posten,
    tilgungCent: cents(tilgung),
    ruecklageCent: cents(ruecklage),
    herstellungCent: cents(hk),
    afaBasisCent: cents(basis.gebaeudeAkCent + basis.tranchen.reduce((x, t) => x + t.betragCent, 0)),
    afaSatzBp: basis.satzBp,
    afaMonate: Math.max(0, afaMonate(basis.start, jahr) - pausenMonate(basis, basis.start, jahr)),
    ...(privat !== 0 || pausenMonate(basis, basis.start, jahr) > 0
      ? { selbstgenutzt: { monate: pausenMonate(basis, basis.start, jahr), kostenCent: cents(privat) } }
      : {}),
    quelleAufteilung: basis.quelleAufteilung,
  };
}

/** Ergebnis aller Objekte, die im Jahr schon dir gehörten. */
export function ergebnisJahr(
  s: Quelle,
  jahr: number,
  bisMonat: MonthIndex = monthIndex(jahr, 12),
): ObjektErgebnis[] {
  return objekteImJahr(s, jahr).flatMap((o) => {
    const e = ergebnisObjektJahr(s, o.id, jahr, bisMonat);
    return e ? [e] : [];
  });
}

export function summeVv(ergebnisse: readonly ObjektErgebnis[]): Cents {
  return cents(ergebnisse.reduce((x, e) => x + e.ergebnisCent, 0));
}

/**
 * AfA-Basis, mit der das gespeicherte Ergebnis `e` entstand. Ein Ergebnis kennt nur den Wissensstand seiner Berechnung
 * (Jahresende, Abgabe oder ein späterer Bescheid); die Erklärung muss dieselbe Basis nehmen, sonst addiert sie sich
 * nicht zur gezeigten Zahl. Gewählt wird der erste Wissensmonat in `bisMonate`, dessen AfA zum Ergebnis passt.
 */
export function afaBasisZu(
  s: Quelle,
  e: ObjektErgebnis,
  jahr: number,
  bisMonate: readonly MonthIndex[] = [],
): AfaBasis | undefined {
  let erste: AfaBasis | undefined;
  for (const m of [...bisMonate, monthIndex(jahr, 12)]) {
    const b = afaBasisVon(s, e.objektId, m);
    if (!b) continue;
    if (afa(b, jahr) === e.afaCent) return b;
    erste ??= b;
  }
  return erste;
}

/** Erklärung des Ergebnisses eines Objekts: Einnahmen − Werbungskosten − AfA (jede Zahl über die Erklär-Karte antippbar). */
export function ergebnisErklaerung(
  s: Quelle,
  e: ObjektErgebnis,
  jahr: number,
  bisMonate: readonly MonthIndex[] = [],
): Kennzahl {
  return ergebnisErklaerungMit(e, jahr, afaBasisZu(s, e, jahr, bisMonate));
}

function ergebnisErklaerungMit(e: ObjektErgebnis, jahr: number, basis: AfaBasis | undefined): Kennzahl {
  const afaK = basis ? afaErklaerung(basis, jahr).kennzahl : undefined;
  const herleitung: Posten[] = [
    eingabe('einnahmenVv', e.einnahmenCent, 'EUR'),
    eingabe('werbungskostenVv', e.werbungskostenCent, 'EUR', '−'),
    afaK ? aus(afaK, '−') : eingabe('afaVv', e.afaCent, 'EUR', '−'),
  ];
  const vereinfachungen = ['VEREINFACHUNG_OHNE_UST', 'VEREINFACHUNG_RUECKLAGE'];
  return abgeleitet({
    schluessel: 'steuer.ergebnisVv',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung,
    ...(afaK ? { aus: [afaK] } : {}),
    vereinfachungen: [...vereinfachungen, ...(afaK?.vereinfachungen ?? [])],
  });
}

/** Ergebnis, AfA und deren Teile als Nachschlagewerk für die Erklär-Karte (jede Zahl der Herleitung ist antippbar). */
export function ergebnisKennzahlen(
  s: Quelle,
  e: ObjektErgebnis,
  jahr: number,
  bisMonate: readonly MonthIndex[] = [],
): Record<string, Kennzahl> {
  const basis = afaBasisZu(s, e, jahr, bisMonate);
  const k = ergebnisErklaerungMit(e, jahr, basis);
  return { [k.schluessel]: k, ...(basis ? afaErklaerung(basis, jahr).teile : {}) };
}
