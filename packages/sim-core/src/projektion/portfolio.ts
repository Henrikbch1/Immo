/**
 * Portfolio-Projektion (03 S-20, Z14): der ganze Bestand als Zeilen mit Kennzahlen je Linse (Cashflow, Finanzierung,
 * Risiko, Steuern, Wert), eine Summenleiste und Klumpen. Reine Lesesicht (INV-08): sie liest nur Spielstand und Welt und
 * gibt vom Marktwert nur die Mitte des Modellbands aus (INV-09). Die Summenleiste ist die Summe der Zeilen (AK-S20-2),
 * jede Linse liefert eine Einstufung mit Code (AK-S20-3); die Oberfläche formuliert Text und wählt das Icon.
 * Der Journal-Lauf ist einmalig: der letzte abgeschlossene Monat wird von hinten gelesen und je Objekt aufgeteilt.
 */
import { darlehenSicht } from '../bank/antrag.ts';
import { einheitenVon, objektArt } from '../bestand/select.ts';
import { einstandCent, type Objekt, type Objektart } from '../bestand/typen.ts';
import type { BuchungsArt } from '../buch/arten.ts';
import { bauteilSichten } from '../gebaeude/select.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { bp, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { ergebnisObjektJahr } from '../steuer/ergebnis.ts';
import type { Einheit } from '../vermietung/typen.ts';
import type { Welt } from '../welt/typen.ts';
import { marktwertBand } from './objektDetail.ts';

const EINS = 10_000;

export const LINSEN = ['CASHFLOW', 'FINANZIERUNG', 'RISIKO', 'STEUERN', 'WERT'] as const;
export type Linse = (typeof LINSEN)[number];
export type PortfolioGruppe = 'REGION' | 'OBJEKTART' | 'BANK';
export type Stufe = 'GUT' | 'ACHTUNG' | 'KRITISCH';

/** Bewertung einer Linse: Stufe (Icon und Text in der Oberfläche, nie nur Farbe) und Code des Grundes. */
export interface Einstufung {
  stufe: Stufe;
  code: string;
}

export interface PortfolioZeile {
  objekt: string;
  regionId: string;
  art: Objektart;
  /** Banken der Darlehen (leer = schuldenfrei). */
  banken: readonly string[];
  einheiten: number;
  vermietet: number;
  werte: Record<Linse, readonly Kennzahl[]>;
  bewertung: Record<Linse, Einstufung>;
}

export interface Summenleiste {
  objekte: number;
  einheiten: number;
  vermietet: number;
  leer: number;
  marktwert: Kennzahl;
  restschuld: Kennzahl;
  beleihung: Kennzahl;
  cashflowNachFinanzierung: Kennzahl;
  cashflowNachSteuern: Kennzahl;
  /** Entgangene Miete und laufende Kosten der leeren Einheiten je Monat. */
  leerstandskosten: Kennzahl;
}

/** Konzentration des Bestands: Anteil der größten Gruppe (bp) mit Rechenweg und Einstufung. */
export interface Klumpen {
  art: 'REGION' | 'BANK' | 'BINDUNGSENDE';
  kennzahl: Kennzahl;
  /** Gruppe mit dem größten Anteil (Region, Bank) oder `null` bei Bindungsende. */
  gruppe: string | null;
  bewertung: Einstufung;
}

export interface GruppeSumme {
  gruppe: string;
  objekte: number;
  marktwertCent: number;
  restschuldCent: number;
  cashflowCent: number;
}

export interface Portfolio {
  summe: Summenleiste;
  zeilen: readonly PortfolioZeile[];
  gruppen: readonly GruppeSumme[] | null;
  klumpen: readonly Klumpen[];
}

type Teile = { mieten: number; kosten: number; zinsen: number; tilgung: number };

/** Journal des letzten abgeschlossenen Monats je Objekt (Darlehen über `darlehenId` dem Objekt zugeordnet). */
function cashflowJeObjekt(s: Spielstand, monat: MonthIndex): Map<string, Teile> {
  const darlehenZuObjekt = new Map<string, string>();
  for (const d of Object.values(s.darlehen)) if (d.objektId) darlehenZuObjekt.set(d.id, d.objektId);
  const ergebnis = new Map<string, Teile>();
  const MIETE: ReadonlySet<BuchungsArt> = new Set(['MIETE_KALT', 'BK_VORAUSZAHLUNG', 'NKA_SALDO']);
  const KOSTEN: ReadonlySet<BuchungsArt> = new Set([
    'HAUSGELD_UMLAGEF',
    'HAUSGELD_NICHT_UMLAGEF',
    'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
    'HAUSGELD_SPITZE',
    'GRUNDSTEUER',
    'SONDERUMLAGE',
    // Laufende Eigentümerkosten außerhalb des Hausgelds: Hauspolice des MFH, eigene Policen, Verwaltung (Z13/Z14).
    'VERSICHERUNG_PRAEMIE',
    'VERWALTER_HONORAR',
  ]);
  for (let i = s.journal.length - 1; i >= 0; i--) {
    const b = s.journal[i];
    if (!b || b.monat < monat) break;
    if (b.monat !== monat) continue;
    const objekt = b.objektId ?? (b.darlehenId ? darlehenZuObjekt.get(b.darlehenId) : undefined);
    if (!objekt) continue;
    const t = ergebnis.get(objekt) ?? { mieten: 0, kosten: 0, zinsen: 0, tilgung: 0 };
    if (MIETE.has(b.art)) t.mieten += b.betragCent;
    else if (KOSTEN.has(b.art)) t.kosten += b.betragCent;
    else if (b.art === 'ZINS_DARLEHEN') t.zinsen += b.betragCent;
    else if (b.art === 'TILGUNG') t.tilgung += b.betragCent;
    else continue;
    ergebnis.set(objekt, t);
  }
  return ergebnis;
}

function summe(
  schluessel: string,
  einheit: Kennzahl['einheit'],
  zeitbezug: Kennzahl['zeitbezug'],
  teile: [string, number][],
): Kennzahl {
  return abgeleitet({
    schluessel,
    einheit,
    zeitbezug,
    rechenart: 'summe',
    rundung: 'cent',
    herleitung: teile.map(([n, w]) => eingabe(n, w, einheit)),
  });
}

function quote(
  schluessel: string,
  [zaehlerName, zaehler]: [string, number],
  [nennerName, nenner]: [string, number],
): Kennzahl {
  return abgeleitet({
    schluessel,
    einheit: 'BP',
    zeitbezug: 'EINMALIG',
    rechenart: 'quotient',
    rundung: 'cent',
    herleitung: [
      eingabe(zaehlerName, zaehler, 'EUR'),
      eingabe(nennerName, nenner > 0 ? nenner : 1, 'EUR', '÷'),
    ],
  });
}

/** Du wohnst selbst darin: weder vermietet noch leer (Z29). */
const selbst = (e: Einheit): boolean => e.status === 'SELBST';
const vermietet = (e: Einheit): boolean =>
  e.status === 'AKTIV' || e.status === 'KUENDIGUNG' || e.status === 'VERTRAG';

function stufeAus(punkte: number): Stufe {
  return punkte >= pw('portfolio.linse.risiko.kritisch') ? 'KRITISCH' : punkte >= 1 ? 'ACHTUNG' : 'GUT';
}

/** Zeile eines Objekts mit allen Linsen. */
function zeile(
  s: Spielstand,
  welt: Welt,
  o: Objekt,
  teile: Teile,
  jahr: number,
): { zeile: PortfolioZeile; roh: Roh } {
  const einheiten = einheitenVon(s, o.id);
  const nVermietet = einheiten.filter(vermietet).length;
  const leer = einheiten.length - nVermietet - einheiten.filter(selbst).length;
  const band = marktwertBand(s, welt, o.id);
  const mitte = roundHalfAwayFromZero((band.vonCent + band.bisCent) / 2);
  const darlehen = o.darlehenIds
    .filter((id) => Object.hasOwn(s.darlehen, id))
    .map((id) => darlehenSicht(s, id));
  const restschuld = darlehen.reduce((a, d) => a + d.restschuldCent, 0);
  const rate = darlehen.reduce((a, d) => a + d.rateCent, 0);
  const sollzinsBp =
    restschuld > 0
      ? roundHalfAwayFromZero(darlehen.reduce((a, d) => a + d.sollzinsBp * d.restschuldCent, 0) / restschuld)
      : 0;
  const bindungsende = darlehen.length > 0 ? Math.min(...darlehen.map((d) => d.bindungEnde)) : null;
  const monateBisBindung = bindungsende === null ? null : Math.max(0, bindungsende - s.uhr.monat);
  const beleihungBp = mitte > 0 ? roundHalfAwayFromZero((restschuld * EINS) / mitte) : 0;
  const cf = teile.mieten + teile.kosten + teile.zinsen + teile.tilgung;
  const rueckstand = einheiten.reduce(
    (a, e) =>
      a +
      (e.mvId && Object.hasOwn(s.mietvertraege, e.mvId) ? (s.mietvertraege[e.mvId]?.rueckstandCent ?? 0) : 0),
    0,
  );
  const leerQuoteBp = einheiten.length > 0 ? roundHalfAwayFromZero((leer * EINS) / einheiten.length) : 0;
  const ergebnis = ergebnisObjektJahr(s, o.id, jahr);
  const vv = ergebnis?.ergebnisCent ?? 0;
  const afa = ergebnis?.afaCent ?? 0;
  const g = Object.hasOwn(s.gebaeude, o.id) ? s.gebaeude[o.id] : undefined;
  const sichten = g ? bauteilSichten(g, s.uhr.monat, o) : [];
  const zustaende = sichten.flatMap((b) => (b.wissen ? [b.wissen.zustandGeschaetzt] : []));
  const zustandMin = zustaende.length > 0 ? Math.min(...zustaende) : null;
  const ausgefallen = sichten.some((b) => b.ausgefallen);
  const einstand = einstandCent(o);
  const deltaBp = einstand > 0 ? roundHalfAwayFromZero(((mitte - einstand) * EINS) / einstand) : 0;
  const ek = mitte - restschuld;

  // Risikopunkte: je ein Punkt für jede erfüllte Bedingung (Rechenweg in der Kennzahl).
  const flags: [string, boolean][] = [
    ['leerstand', leerQuoteBp >= pw('portfolio.linse.leerstand.achtung')],
    ['rueckstand', rueckstand > 0],
    ['beleihung', restschuld > 0 && beleihungBp >= pw('portfolio.linse.beleihung.achtung')],
    [
      'bindungsende',
      monateBisBindung !== null && monateBisBindung <= pw('portfolio.linse.bindungsende.monate'),
    ],
    ['bauteil', ausgefallen || (zustandMin !== null && zustandMin < pw('portfolio.linse.zustand.achtung'))],
  ];
  const punkte = flags.filter(([, x]) => x).length;
  const risikoPunkte = abgeleitet({
    schluessel: 'portfolio.risikopunkte',
    einheit: 'ANZAHL',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: flags.map(([n, x]) => eingabe(n, x ? 1 : 0, 'ANZAHL')),
  });

  const cashflow = abgeleitet({
    schluessel: 'portfolio.cashflowNachFinanzierung',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    rundung: 'cent',
    herleitung: [
      eingabe('mieten', teile.mieten, 'EUR'),
      eingabe('kosten', teile.kosten, 'EUR'),
      eingabe('zinsen', teile.zinsen, 'EUR'),
      eingabe('tilgung', teile.tilgung, 'EUR'),
    ],
  });

  // Übergeben, aber noch kein ganzer Monat gebucht: 0 € ist dann kein Ergebnis und kein Plus.
  const cfOffen =
    s.uhr.monat <= o.nlw &&
    teile.mieten === 0 &&
    teile.kosten === 0 &&
    teile.zinsen === 0 &&
    teile.tilgung === 0;
  const cfCode = cfOffen
    ? 'cashflow.offen'
    : cf >= 0
      ? leer > 0
        ? 'cashflow.leerstand'
        : 'cashflow.positiv'
      : cf > -pw('portfolio.linse.cashflow.kritisch')
        ? 'cashflow.knapp'
        : 'cashflow.negativ';
  const cfStufe: Stufe =
    cf >= 0
      ? leer > 0
        ? 'ACHTUNG'
        : 'GUT'
      : cf > -pw('portfolio.linse.cashflow.kritisch')
        ? 'ACHTUNG'
        : 'KRITISCH';

  const finStufe: Stufe =
    darlehen.length === 0
      ? 'GUT'
      : beleihungBp >= pw('portfolio.linse.beleihung.kritisch')
        ? 'KRITISCH'
        : beleihungBp >= pw('portfolio.linse.beleihung.achtung') ||
            (monateBisBindung !== null && monateBisBindung <= pw('portfolio.linse.bindungsende.monate'))
          ? 'ACHTUNG'
          : 'GUT';
  const finCode =
    darlehen.length === 0
      ? 'finanzierung.schuldenfrei'
      : beleihungBp >= pw('portfolio.linse.beleihung.kritisch')
        ? 'finanzierung.beleihungHoch'
        : beleihungBp >= pw('portfolio.linse.beleihung.achtung')
          ? 'finanzierung.beleihungErhoeht'
          : monateBisBindung !== null && monateBisBindung <= pw('portfolio.linse.bindungsende.monate')
            ? 'finanzierung.bindungEndet'
            : 'finanzierung.solide';

  const steuerStufe: Stufe = vv > pw('portfolio.linse.steuer.ueberschuss.achtung') ? 'ACHTUNG' : 'GUT';
  const steuerCode =
    vv < 0
      ? 'steuern.verlust'
      : vv > pw('portfolio.linse.steuer.ueberschuss.achtung')
        ? 'steuern.ueberschuss'
        : 'steuern.klein';

  const unterWasser = restschuld > mitte;
  const wertStufe: Stufe =
    unterWasser || deltaBp <= -pw('portfolio.linse.wert.rueckgang.kritisch')
      ? 'KRITISCH'
      : deltaBp < 0
        ? 'ACHTUNG'
        : 'GUT';
  const wertCode = unterWasser
    ? 'wert.unterWasser'
    : deltaBp < 0
      ? wertStufe === 'KRITISCH'
        ? 'wert.rueckgang'
        : 'wert.leichtRueckgang'
      : 'wert.gestiegen';

  const werte: Record<Linse, Kennzahl[]> = {
    CASHFLOW: [
      cashflow,
      summe('portfolio.rate', 'EUR', 'MONAT', [['zinsUndTilgung', rate]]),
      summe('portfolio.leereEinheiten', 'ANZAHL', 'EINMALIG', [['leer', leer]]),
    ],
    FINANZIERUNG: [
      summe('portfolio.restschuld', 'EUR', 'EINMALIG', [['restschuld', restschuld]]),
      summe('portfolio.sollzins', 'BP', 'EINMALIG', [['sollzins', sollzinsBp]]),
      summe('portfolio.monateBisBindungsende', 'ANZAHL', 'EINMALIG', [['monate', monateBisBindung ?? -1]]),
      summe('portfolio.beleihung', 'BP', 'EINMALIG', [['beleihung', beleihungBp]]),
    ],
    RISIKO: [
      risikoPunkte,
      summe('portfolio.leerstandsquote', 'BP', 'EINMALIG', [['leerstand', leerQuoteBp]]),
      summe('portfolio.rueckstand', 'EUR', 'EINMALIG', [['rueckstand', rueckstand]]),
      summe('portfolio.zustandGeschaetzt', 'ANZAHL', 'EINMALIG', [['zustand', zustandMin ?? -1]]),
    ],
    STEUERN: [
      summe('portfolio.ergebnisVv', 'EUR', 'JAHR', [['ergebnis', vv]]),
      summe('portfolio.afa', 'EUR', 'JAHR', [['afa', afa]]),
    ],
    WERT: [
      summe('portfolio.marktwert', 'EUR', 'EINMALIG', [['mitte', mitte]]),
      summe('portfolio.deltaSeitKauf', 'BP', 'EINMALIG', [['delta', deltaBp]]),
      summe('portfolio.eigenkapitalImObjekt', 'EUR', 'EINMALIG', [['eigenkapital', ek]]),
    ],
  };
  const bewertung: Record<Linse, Einstufung> = {
    CASHFLOW: { stufe: cfStufe, code: cfCode },
    FINANZIERUNG: { stufe: finStufe, code: finCode },
    RISIKO: { stufe: stufeAus(punkte), code: `risiko.punkte${Math.min(punkte, 3)}` },
    STEUERN: { stufe: steuerStufe, code: steuerCode },
    WERT: { stufe: wertStufe, code: wertCode },
  };
  const banken = [...new Set(darlehen.map((d) => d.bankId))].sort();
  return {
    zeile: {
      objekt: o.id,
      regionId: o.regionId,
      art: objektArt(o),
      banken,
      einheiten: einheiten.length,
      vermietet: nVermietet,
      werte,
      bewertung,
    },
    roh: {
      marktwert: mitte,
      restschuld,
      cashflow: cf,
      ergebnisVv: vv,
      leerstandskosten: leer > 0 ? leerstandskosten(einheiten, teile) : 0,
      bindungsendeInZwoelf: monateBisBindung !== null && monateBisBindung <= 12 ? restschuld : 0,
      jeBank: Object.fromEntries(
        darlehen.reduce(
          (m, d) => m.set(d.bankId, (m.get(d.bankId) ?? 0) + d.restschuldCent),
          new Map<string, number>(),
        ),
      ),
    },
  };
}

interface Roh {
  marktwert: number;
  restschuld: number;
  cashflow: number;
  ergebnisVv: number;
  leerstandskosten: number;
  bindungsendeInZwoelf: number;
  jeBank: Record<string, number>;
}

/** Entgangene Miete der leeren Einheiten (Inserat oder Vormiete) und ihr Anteil an den laufenden Kosten (nach Fläche). */
function leerstandskosten(einheiten: readonly Einheit[], teile: Teile): number {
  const gesamt = einheiten.reduce((a, e) => a + e.flaecheM2x100, 0);
  let summeCent = 0;
  for (const e of einheiten) {
    if (vermietet(e) || selbst(e)) continue;
    const miete = e.inserat?.kaltmieteCent ?? e.vormieteCent ?? 0;
    const kosten = gesamt > 0 ? roundHalfAwayFromZero((-teile.kosten * e.flaecheM2x100) / gesamt) : 0;
    summeCent += miete + kosten;
  }
  return summeCent;
}

function groessterAnteil(teile: Map<string, number>): {
  gruppe: string | null;
  anteilBp: number;
  summe: number;
  groesster: number;
} {
  let summeAlle = 0;
  let groesster = 0;
  let gruppe: string | null = null;
  for (const [k, v] of [...teile.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    summeAlle += v;
    if (v > groesster) {
      groesster = v;
      gruppe = k;
    }
  }
  return {
    gruppe,
    anteilBp: summeAlle > 0 ? roundHalfAwayFromZero((groesster * EINS) / summeAlle) : 0,
    summe: summeAlle,
    groesster,
  };
}

/** Steuer-Folge des Bestands je Jahr (positiv = Mehrbelastung) aus Ergebnis V+V und Grenzsteuersatz (vereinfacht). */
function steuerJahr(s: Spielstand, vv: number): number {
  return roundHalfAwayFromZero((vv * s.spieler.steuer.grenzsteuersatzBp) / EINS);
}

export function portfolio(s: Spielstand, welt: Welt, gruppe?: PortfolioGruppe): Portfolio {
  const letzter = (s.uhr.monat - 1) as MonthIndex;
  const jahr = jahrVon(s.uhr.monat);
  const cf = cashflowJeObjekt(s, letzter);
  const zeilen: PortfolioZeile[] = [];
  const rohe: Roh[] = [];
  for (const id of Object.keys(s.objekte).sort(naturlich)) {
    const o = s.objekte[id] as Objekt;
    if (o.nlw > s.uhr.monat) continue;
    const z = zeile(s, welt, o, cf.get(id) ?? { mieten: 0, kosten: 0, zinsen: 0, tilgung: 0 }, jahr);
    zeilen.push(z.zeile);
    rohe.push(z.roh);
  }
  const sum = (f: (r: Roh) => number) => rohe.reduce((a, r) => a + f(r), 0);
  const marktwert = sum((r) => r.marktwert);
  const restschuld = sum((r) => r.restschuld);
  const cashflow = sum((r) => r.cashflow);
  const vv = sum((r) => r.ergebnisVv);
  const steuerMonat = roundHalfAwayFromZero(steuerJahr(s, vv) / 12);
  const einheiten = zeilen.reduce((a, z) => a + z.einheiten, 0);
  const verm = zeilen.reduce((a, z) => a + z.vermietet, 0);
  const summenleiste: Summenleiste = {
    objekte: zeilen.length,
    einheiten,
    vermietet: verm,
    leer: einheiten - verm,
    marktwert: summe(
      'portfolio.summe.marktwert',
      'EUR',
      'EINMALIG',
      zeilen.map((z, i) => [z.objekt, (rohe[i] as Roh).marktwert]),
    ),
    restschuld: summe(
      'portfolio.summe.restschuld',
      'EUR',
      'EINMALIG',
      zeilen.map((z, i) => [z.objekt, (rohe[i] as Roh).restschuld]),
    ),
    beleihung: quote('portfolio.summe.beleihung', ['restschuld', restschuld], ['marktwert', marktwert]),
    cashflowNachFinanzierung: summe(
      'portfolio.summe.cashflowNachFinanzierung',
      'EUR',
      'MONAT',
      zeilen.map((z, i) => [z.objekt, (rohe[i] as Roh).cashflow]),
    ),
    cashflowNachSteuern: abgeleitet({
      schluessel: 'portfolio.summe.cashflowNachSteuern',
      einheit: 'EUR',
      zeitbezug: 'MONAT',
      rechenart: 'summe',
      rundung: 'cent',
      herleitung: [
        eingabe('cashflowNachFinanzierung', cashflow, 'EUR'),
        eingabe('steuerMonat', steuerMonat, 'EUR', '−'),
      ],
      vereinfachungen: ['portfolio.steuer.grenzsteuersatz'],
    }),
    leerstandskosten: summe(
      'portfolio.summe.leerstandskosten',
      'EUR',
      'MONAT',
      zeilen.map((z, i) => [z.objekt, (rohe[i] as Roh).leerstandskosten]),
    ),
  };

  // Klumpen: Region (Marktwert), Bank (Restschuld), Bindungsende (Restschuld in zwölf Monaten).
  const jeRegion = new Map<string, number>();
  zeilen.forEach((z, i) => {
    jeRegion.set(z.regionId, (jeRegion.get(z.regionId) ?? 0) + (rohe[i] as Roh).marktwert);
  });
  const jeBank = new Map<string, number>();
  for (const r of rohe)
    for (const [b, v] of Object.entries(r.jeBank)) jeBank.set(b, (jeBank.get(b) ?? 0) + v);
  const region = groessterAnteil(jeRegion);
  const bank = groessterAnteil(jeBank);
  const bindung = sum((r) => r.bindungsendeInZwoelf);
  const bindungBp = restschuld > 0 ? roundHalfAwayFromZero((bindung * EINS) / restschuld) : 0;
  const stufeKlumpen = (anteil: number, grenze: number, n: number): Stufe =>
    n > 1 && anteil >= grenze ? 'ACHTUNG' : 'GUT';
  const klumpen: Klumpen[] = [
    {
      art: 'REGION',
      gruppe: region.gruppe,
      kennzahl: quote(
        'portfolio.klumpen.region',
        ['groessteRegion', region.groesster],
        ['marktwertGesamt', region.summe],
      ),
      bewertung: {
        stufe: stufeKlumpen(
          region.anteilBp,
          pw('portfolio.klumpen.region.achtung'),
          jeRegion.size === 0 ? 0 : zeilen.length,
        ),
        code:
          zeilen.length < 2
            ? 'klumpen.regionEinObjekt'
            : region.anteilBp >= pw('portfolio.klumpen.region.achtung')
              ? 'klumpen.regionKonzentriert'
              : 'klumpen.regionStreut',
      },
    },
    {
      art: 'BANK',
      gruppe: bank.gruppe,
      kennzahl: quote(
        'portfolio.klumpen.bank',
        ['groessteBank', bank.groesster],
        ['restschuldGesamt', bank.summe],
      ),
      bewertung: {
        stufe: stufeKlumpen(
          bank.anteilBp,
          pw('portfolio.klumpen.bank.achtung'),
          jeBank.size === 0 ? 0 : zeilen.length,
        ),
        code:
          restschuld <= 0
            ? 'klumpen.keineSchulden'
            : zeilen.length < 2
              ? 'klumpen.bankEinObjekt'
              : bank.anteilBp >= pw('portfolio.klumpen.bank.achtung')
                ? 'klumpen.bankKonzentriert'
                : 'klumpen.bankStreut',
      },
    },
    {
      art: 'BINDUNGSENDE',
      gruppe: null,
      kennzahl: quote(
        'portfolio.klumpen.bindungsende',
        ['bindungInZwoelfMonaten', bindung],
        ['restschuldGesamt', restschuld],
      ),
      bewertung: {
        stufe: bindungBp >= pw('portfolio.klumpen.bindungsende.achtung') ? 'ACHTUNG' : 'GUT',
        code:
          restschuld <= 0
            ? 'klumpen.keineSchulden'
            : bindungBp >= pw('portfolio.klumpen.bindungsende.achtung')
              ? 'klumpen.bindungBuendelt'
              : 'klumpen.bindungVerteilt',
      },
    },
  ];

  let gruppen: GruppeSumme[] | null = null;
  if (gruppe) {
    const m = new Map<string, GruppeSumme>();
    zeilen.forEach((z, i) => {
      const r = rohe[i] as Roh;
      const schluessel =
        gruppe === 'REGION' ? z.regionId : gruppe === 'OBJEKTART' ? z.art : (z.banken[0] ?? 'ohne');
      const g = m.get(schluessel) ?? {
        gruppe: schluessel,
        objekte: 0,
        marktwertCent: 0,
        restschuldCent: 0,
        cashflowCent: 0,
      };
      g.objekte += 1;
      g.marktwertCent += r.marktwert;
      g.restschuldCent += r.restschuld;
      g.cashflowCent += r.cashflow;
      m.set(schluessel, g);
    });
    gruppen = [...m.values()].sort((a, b) => (a.gruppe < b.gruppe ? -1 : 1));
  }
  void bp;
  void cents;
  return { summe: summenleiste, zeilen, gruppen, klumpen };
}

/** `O2` vor `O10`. */
function naturlich(a: string, b: string): number {
  return Number(a.replace(/^\D+/, '')) - Number(b.replace(/^\D+/, ''));
}
