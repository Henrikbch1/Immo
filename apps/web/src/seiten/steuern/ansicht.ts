/**
 * Ansicht von S-30 Steuern (03 §S-30, Z12): Anlage-V-ähnliche Aufstellung je Objekt, Steuerwirkung, Brücke vom
 * steuerlichen Ergebnis zum Cashflow, 15-%-Stand, Spekulationsfrist und Bescheide. Keine eigene Rechnung: alles kommt aus
 * `veranlagung`, `fenster15Stand` und den Bescheiden des Kerns (AK-S30-3: dieselbe Quelle wie S-24).
 */

import {
  aufteilungGesperrt,
  aufteilungVon,
  type Bescheid,
  type BuchungsArt,
  bescheideSortiert,
  bp,
  type Cents,
  cents,
  eingabeVon,
  ergebnisKennzahlen,
  type Fenster15Stand,
  fenster15Stand,
  jahrVon,
  type Kennzahl,
  type MonthIndex,
  type ObjektErgebnis,
  objekteImJahr,
  plusMonate,
  pw,
  referenzBodenanteilBp,
  type Spielstand,
  STEUER_KLASSE,
  steuerjahrOrNull,
  steuerwirkung,
  TARIF_JAHRGANG,
  VV_ARTEN,
  veranlagung,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { nachNummer, objektName } from '../../spiel/namen.ts';
import { BUCHUNG_TEXT, euro, monatLang } from '../../spiel/texte.ts';
import type { SteuernSuche } from './suche.ts';

export { type SteuernSuche, steuernSucheAus } from './suche.ts';

export interface TabellenZeile {
  id: string;
  titel: string;
  art: 'posten' | 'zwischensumme' | 'ergebnis';
  /** Ein Wert je Objektspalte. */
  werte: number[];
  summe: number;
  /** Erklär-Karte, die die Zeile öffnet. */
  erklaerung?: 'afa' | 'ergebnis';
}

export interface FensterZeile {
  objektId: string;
  verbrauchtCent: Cents;
  schwelleCent: Cents;
  /** Anteil an der Schwelle in Prozent, auf 0 bis 100 begrenzt für die Balkenbreite. */
  prozent: number;
  prozentText: string;
  ende: MonthIndex;
  endeText: string;
  ueberschritten: boolean;
  geschlossen: boolean;
  text: string;
}

export interface BruecheZeile {
  id: string;
  titel: string;
  hinweis: string;
  cent: number;
  art: 'start' | 'plus' | 'minus' | 'summe';
}

export interface BescheidZeile {
  id: string;
  jahr: number;
  titel: string;
  monatText: string;
  gebucht: boolean;
  festgesetztCent: Cents;
  saldoText: string;
}

export interface SteuernAnsicht {
  leer: boolean;
  jahr: number;
  jahre: number[];
  objekte: string[];
  gewaehlt: string | null;
  /** Quelle der Zahlen: laufendes Jahr, offene Erklärung, abgegeben oder mit Bescheid. */
  stand: 'VORSCHAU' | 'ERKLAERUNG_OFFEN' | 'ABGEGEBEN';
  standText: string;
  spalten: Array<{ id: string; titel: string }>;
  zeilen: TabellenZeile[];
  ergebnisCent: number;
  hkCent: number;
  wirkungCent: number;
  wirkungText: string;
  /** Deine aktuelle Einstellung (Formular „Steuerrechnung“), nicht die eingefrorene Eingabe eines abgegebenen Jahres. */
  variante: 'A_GRENZSTEUERSATZ' | 'TARIF';
  /** Womit das gezeigte Jahr gerechnet ist (nach der Abgabe die eingefrorene Eingabe). */
  varianteText: string;
  grenzsteuersatzBp: number;
  verlustUeberschuss: boolean;
  /** Der Satz über dem Ergebnis: Steuer und Cashflow im Vergleich. */
  satz: string;
  bruecke: BruecheZeile[];
  cashflowCent: number;
  fenster: FensterZeile[];
  spekulation: Array<{ objektId: string; text: string }>;
  bescheide: BescheidZeile[];
  /** Objekte, deren Gebäudeanteil geschätzt ist (Referenz statt Vertrag). */
  geschaetzt: string[];
  /** Objekte, in denen du in diesem Jahr selbst gewohnt hast (Z29 T4). */
  selbstgenutzt: Array<{ objektId: string; monate: number; kostenCent: Cents }>;
  aufteilung: AufteilungSicht[];
}

export interface AufteilungSicht {
  objektId: string;
  bodenanteilBp: number;
  quelle: 'REFERENZ' | 'VERTRAG';
  referenzBp: number;
  gesperrt: boolean;
  gebaeudeAkCent: Cents;
  bodenAkCent: Cents;
}

const MONATE_JE_JAHR = 12;

function gesamt(stand: Spielstand): number {
  return jahrVon(stand.uhr.monat);
}

/** Jahre, die die Seite anbietet: Jahre mit Steuerjahr und das laufende Jahr, sobald ein Objekt dir gehört. */
export function steuerJahre(s: Spielstand): number[] {
  const aus = new Set<number>(Object.keys(s.steuer.jahre).map(Number));
  const heute = gesamt(s);
  if (objekteImJahr(s, heute).length > 0) aus.add(heute);
  return [...aus].sort((a, b) => b - a);
}

export function wirkungSatz(cent: number, offen: boolean): string {
  if (cent > 0) return `${offen ? 'Voraussichtliche Nachzahlung' : 'Nachzahlung'} von ${euro(cent, true)}`;
  if (cent < 0) return `${offen ? 'Voraussichtliche Erstattung' : 'Erstattung'} von ${euro(-cent, true)}`;
  return 'Keine Steuer aus der Vermietung';
}

const ART_ZEILEN = (arten: readonly BuchungsArt[], objekte: readonly ObjektErgebnis[]) =>
  arten.filter((a) => objekte.some((o) => (o.posten[a] ?? 0) !== 0));

/** Tabellenzeilen: Einnahmen, Werbungskosten (mit Erhaltung), AfA, Ergebnis. Kosten stehen negativ. */
export function tabellenZeilen(objekte: readonly ObjektErgebnis[]): TabellenZeile[] {
  const wert = (f: (o: ObjektErgebnis) => number) => objekte.map(f);
  const summe = (w: number[]) => w.reduce((x, y) => x + y, 0);
  const posten = (a: BuchungsArt, vz: 1 | -1): TabellenZeile => {
    const w = wert((o) => vz * (o.posten[a] ?? 0));
    return { id: a, titel: BUCHUNG_TEXT[a], art: 'posten', werte: w, summe: summe(w) };
  };
  const zeilen: TabellenZeile[] = [];
  for (const a of ART_ZEILEN(
    VV_ARTEN.filter((x) => STEUER_KLASSE[x] === 'EINNAHME'),
    objekte,
  ))
    zeilen.push(posten(a, 1));
  const ein = wert((o) => o.einnahmenCent);
  zeilen.push({ id: 'einnahmen', titel: 'Einnahmen', art: 'zwischensumme', werte: ein, summe: summe(ein) });
  for (const a of ART_ZEILEN(
    VV_ARTEN.filter((x) => STEUER_KLASSE[x] !== 'EINNAHME'),
    objekte,
  ))
    zeilen.push(posten(a, -1));
  const wk = wert((o) => -o.werbungskostenCent);
  zeilen.push({ id: 'wk', titel: 'Werbungskosten', art: 'zwischensumme', werte: wk, summe: summe(wk) });
  const afa = wert((o) => -o.afaCent);
  zeilen.push({
    id: 'afa',
    titel: 'Abschreibung (AfA)',
    art: 'zwischensumme',
    werte: afa,
    summe: summe(afa),
    erklaerung: 'afa',
  });
  const erg = wert((o) => o.ergebnisCent);
  zeilen.push({
    id: 'ergebnis',
    titel: 'Ergebnis aus Vermietung',
    art: 'ergebnis',
    werte: erg,
    summe: summe(erg),
    erklaerung: 'ergebnis',
  });
  return zeilen;
}

/** Brücke vom Ergebnis zum Cashflow vor Steuern (Recherche 10 §1.7): was nur das Ergebnis mindert, was nur das Konto. */
export function bruecke(objekte: readonly ObjektErgebnis[]): {
  zeilen: BruecheZeile[];
  cashflowCent: number;
} {
  const s = (f: (o: ObjektErgebnis) => number) => objekte.reduce((x, o) => x + f(o), 0);
  const erg = s((o) => o.ergebnisCent);
  const afa = s((o) => o.afaCent);
  const tilgung = s((o) => o.tilgungCent);
  const ruecklage = s((o) => o.ruecklageCent);
  const hk = s((o) => o.herstellungCent);
  const cash = erg + afa - tilgung - ruecklage - hk;
  const z: BruecheZeile[] = [
    { id: 'ergebnis', titel: 'Ergebnis aus Vermietung', hinweis: 'steuerlich', cent: erg, art: 'start' },
    {
      id: 'afa',
      titel: 'Abschreibung',
      hinweis: 'mindert das Ergebnis, kostet aber kein Geld',
      cent: afa,
      art: 'plus',
    },
  ];
  if (tilgung !== 0)
    z.push({
      id: 'tilgung',
      titel: 'Tilgung',
      hinweis: 'kostet Geld, mindert das Ergebnis aber nicht',
      cent: -tilgung,
      art: 'minus',
    });
  if (ruecklage !== 0)
    z.push({
      id: 'ruecklage',
      titel: 'Zuführung zur Rücklage',
      hinweis: 'kostet Geld, mindert das Ergebnis erst bei der Verwendung',
      cent: -ruecklage,
      art: 'minus',
    });
  if (hk !== 0)
    z.push({
      id: 'hk',
      titel: 'Herstellungskosten',
      hinweis: 'kosten Geld, wirken nur über die Abschreibung',
      cent: -hk,
      art: 'minus',
    });
  z.push({
    id: 'cashflow',
    titel: 'Cashflow der Bewirtschaftung vor Steuern',
    hinweis: 'was auf deinem Konto bleibt',
    cent: cash,
    art: 'summe',
  });
  return { zeilen: z, cashflowCent: cash };
}

function satzAus(ergebnis: number, cash: number): string {
  if (ergebnis < 0 && cash >= 0)
    return `Steuerlich machst du ${euro(-ergebnis, true)} Verlust, trotzdem bleiben dir ${euro(cash, true)} im Jahr. Grund: Die AfA mindert das Ergebnis, kostet aber kein Geld.`;
  if (ergebnis < 0)
    return `Steuerlich machst du ${euro(-ergebnis, true)} Verlust, und auch auf dem Konto fehlen ${euro(-cash, true)}.`;
  if (cash < ergebnis)
    return `Steuerlich bleibt ein Gewinn von ${euro(ergebnis, true)}, auf deinem Konto landen aber nur ${euro(cash, true)}. Grund: Tilgung und Rücklagen kosten Geld, mindern das Ergebnis aber nicht.`;
  return `Steuerlich ergibt sich ein Gewinn von ${euro(ergebnis, true)}, auf deinem Konto bleiben ${euro(cash, true)}.`;
}

export function fensterZeile(f: Fenster15Stand): FensterZeile {
  const prozent = Math.min(100, Math.floor(f.anteilBp / 100));
  const prozentText = `${Math.floor(f.anteilBp / 100)} Prozent der Grenze verbraucht`;
  const ende = monatLang(f.ende);
  const text = f.ueberschritten
    ? `Überschritten: ${euro(f.verbrauchtCent, true)} von ${euro(f.schwelleCent, true)}. Die Arbeiten zählen als Herstellungskosten und wirken über die Abschreibung.`
    : f.geschlossen
      ? `Das Fenster ist zu Ende. Verbraucht waren ${euro(f.verbrauchtCent, true)} von ${euro(f.schwelleCent, true)}.`
      : `Verbraucht ${euro(f.verbrauchtCent, true)} von ${euro(f.schwelleCent, true)}, bis ${ende}.`;
  return {
    objektId: f.objektId,
    verbrauchtCent: f.verbrauchtCent,
    schwelleCent: f.schwelleCent,
    prozent,
    prozentText,
    ende: f.ende,
    endeText: ende,
    ueberschritten: f.ueberschritten,
    geschlossen: f.geschlossen,
    text,
  };
}

function bescheidZeile(b: Bescheid): BescheidZeile {
  const titel =
    b.art === 'AENDERUNG'
      ? `Änderungsbescheid ${b.jahr}`
      : b.art === 'SCHAETZUNG'
        ? `Schätzbescheid ${b.jahr}`
        : `Einkommensteuerbescheid ${b.jahr}`;
  const saldoText =
    b.saldoCent > 0
      ? `Nachzahlung ${euro(b.saldoCent, true)}`
      : b.saldoCent < 0
        ? `Erstattung ${euro(-b.saldoCent, true)}`
        : 'Keine Zahlung';
  return {
    id: b.id,
    jahr: b.jahr,
    titel,
    monatText: b.gebucht ? monatLang(b.monat) : `kommt im ${monatLang(b.monat)}`,
    gebucht: b.gebucht,
    festgesetztCent: b.festgesetztCent,
    saldoText,
  };
}

/** Jahr, das die Seite ohne Angabe zeigt: das laufende, sonst das neueste mit Steuerjahr. */
export function standardSteuerjahr(s: Spielstand): number | null {
  return steuerJahre(s)[0] ?? null;
}

function objektErgebnisse(
  s: Spielstand,
  jahr: number,
): { objekte: ObjektErgebnis[]; stand: SteuernAnsicht['stand'] } {
  const j = steuerjahrOrNull(s, jahr);
  if (j && j.status !== 'ERKLAERUNG_OFFEN') return { objekte: j.objekte, stand: 'ABGEGEBEN' };
  const bis = s.uhr.monat;
  const v = veranlagung(s, jahr, eingabeVon(s), bis);
  return { objekte: v.objekte, stand: j ? 'ERKLAERUNG_OFFEN' : 'VORSCHAU' };
}

/** Steuerwirkung des Jahres: nach der Abgabe mit der abgegebenen Eingabe, davor mit deiner aktuellen. */
function wirkungFuer(s: Spielstand, jahr: number, objekte: readonly ObjektErgebnis[]) {
  const j = steuerjahrOrNull(s, jahr);
  const e = j && j.status !== 'ERKLAERUNG_OFFEN' ? j.eingabe : eingabeVon(s);
  const summe = cents(objekte.reduce((x, o) => x + o.ergebnisCent, 0));
  const w = steuerwirkung(
    cents(e.zveUebrigCent),
    summe,
    TARIF_JAHRGANG,
    e.variante,
    bp(e.grenzsteuersatzBp),
    e.splitting === true,
  );
  return { eingabe: e, summe, w };
}

export function steuernAnsicht(s: Spielstand, suche: SteuernSuche = {}): SteuernAnsicht | null {
  const jahre = steuerJahre(s);
  const jahr = suche.jahr && jahre.includes(suche.jahr) ? suche.jahr : (jahre[0] ?? null);
  if (jahr === null) return null;
  const { objekte: roh, stand } = objektErgebnisse(s, jahr);
  const alle = [...roh].sort((a, b) => nachNummer(a.objektId, b.objektId));
  const ids = alle.map((o) => o.objektId);
  const gewaehlt = suche.objekt && ids.includes(suche.objekt) ? suche.objekt : null;
  const objekte = gewaehlt ? alle.filter((o) => o.objektId === gewaehlt) : alle;
  const j = steuerjahrOrNull(s, jahr);
  const { eingabe, w } = wirkungFuer(s, jahr, alle);
  const zeilen = tabellenZeilen(objekte);
  const ergebnis = zeilen.find((z) => z.id === 'ergebnis')?.summe ?? 0;
  const br = bruecke(objekte);
  const standText =
    stand === 'VORSCHAU'
      ? `Vorschau für ${jahr}: Stand bis ${monatLang(s.uhr.monat)}`
      : stand === 'ERKLAERUNG_OFFEN'
        ? `Jahr ${jahr} ist vorbei, die Erklärung ist noch offen`
        : j?.status === 'BESCHEID'
          ? `Erklärung ${jahr} abgegeben, Bescheid liegt vor`
          : j?.status === 'GESCHAETZT'
            ? `Vom Finanzamt geschätzt`
            : `Erklärung ${jahr} abgegeben`;
  const bis = s.uhr.monat;
  const imBestand = alle.map((o) => o.objektId);
  const fenster = imBestand.flatMap((id) => {
    const f = fenster15Stand(s, id, bis);
    return f ? [fensterZeile(f)] : [];
  });
  const spekJahre = pw('tax.spek.jahre');
  const spekulation = imBestand.flatMap((id) => {
    const o = s.objekte[id];
    if (!o) return [];
    const frei = plusMonate(o.nlw, spekJahre * MONATE_JE_JAHR);
    return [
      {
        objektId: id,
        text: `Steuerfrei verkaufbar ab ${monatLang(frei)}, gerechnet ab dem Nutzen-Lasten-Wechsel.`,
      },
    ];
  });
  const aufteilung: AufteilungSicht[] = imBestand.flatMap((id) => {
    const a = aufteilungVon(s, id);
    if (!a) return [];
    return [
      {
        objektId: id,
        bodenanteilBp: a.bodenanteilBp,
        quelle: a.quelle,
        referenzBp: referenzBodenanteilBp(),
        gesperrt: aufteilungGesperrt(s, id),
        gebaeudeAkCent: a.gebaeudeAkCent,
        bodenAkCent: a.bodenAkCent,
      },
    ];
  });
  return {
    leer: false,
    jahr,
    jahre,
    objekte: ids,
    gewaehlt,
    stand,
    standText,
    spalten: objekte.map((o) => ({ id: o.objektId, titel: objektName(s, o.objektId) })),
    zeilen,
    ergebnisCent: ergebnis,
    hkCent: objekte.reduce((x, o) => x + o.herstellungCent, 0),
    wirkungCent: w.wirkungCent,
    wirkungText: wirkungSatz(w.wirkungCent, stand !== 'ABGEGEBEN'),
    variante: s.spieler.steuer.variante,
    varianteText:
      eingabe.variante === 'TARIF'
        ? 'Einkommensteuertarif 2026'
        : `Grenzsteuersatz ${formatProzentAusBp(eingabe.grenzsteuersatzBp, 0)}`,
    grenzsteuersatzBp: s.spieler.steuer.grenzsteuersatzBp,
    verlustUeberschuss: w.verlustUeberschuss,
    satz: satzAus(ergebnis, br.cashflowCent),
    bruecke: br.zeilen,
    cashflowCent: br.cashflowCent,
    fenster,
    spekulation,
    bescheide: bescheideSortiert(s).slice().reverse().map(bescheidZeile),
    selbstgenutzt: objekte.flatMap((o) =>
      o.selbstgenutzt ? [{ objektId: o.objektId, ...o.selbstgenutzt }] : [],
    ),
    geschaetzt: aufteilung.filter((a) => a.quelle === 'REFERENZ').map((a) => a.objektId),
    aufteilung,
  };
}

/** Kennzahlen für die Erklär-Karte: AfA, Ergebnis oder Steuerwirkung (O-01), mit allen Teilen zum Antippen. */
export function steuernErklaerung(
  s: Spielstand,
  jahr: number,
  was: 'afa' | 'ergebnis' | 'wirkung',
  objektId: string | null,
): { kennzahlen: Record<string, Kennzahl>; start: string } | null {
  const { objekte } = objektErgebnisse(s, jahr);
  if (was === 'wirkung') {
    const { w } = wirkungFuer(s, jahr, objekte);
    return { kennzahlen: { [w.erklaerung.schluessel]: w.erklaerung }, start: w.erklaerung.schluessel };
  }
  const o = objekte.find((x) => x.objektId === objektId) ?? objekte[0];
  if (!o) return null;
  const kennzahlen = ergebnisKennzahlen(s, o, jahr, [s.uhr.monat]);
  return { kennzahlen, start: was === 'ergebnis' ? 'steuer.ergebnisVv' : 'steuer.afa' };
}
