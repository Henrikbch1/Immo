/** Reine Aufbereitung eines validierten Datenpakets für die Seite „Daten“ (S-41, Z3). Keine UI, keine I/O. */
import type { Datenpaket, Regel, Zeitreihe } from '@immo/data';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';

const NBSP = ' ';

/** ISO-Datum JJJJ-MM-TT → „TT.MM.JJJJ“. */
export function formatDatum(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}

/** Fachwert (Integer) mit Einheit für die Anzeige. Geld in Cent, Raten in Basispunkten. */
export function formatWert(wert: number, einheit: string): string {
  switch (einheit) {
    case 'cent':
      return formatEuro(wert);
    case 'centProQm':
      return `${formatEuro(wert)}${NBSP}pro${NBSP}m²`;
    case 'bp':
      return formatProzentAusBp(wert);
    case 'indexBp':
      return `${formatZahl(wert / 100, 2)}${NBSP}Indexpunkte`;
    case 'monate':
      return `${formatZahl(wert)}${NBSP}Monate`;
    case 'jahre':
      return `${formatZahl(wert)}${NBSP}Jahre`;
    case 'qm':
      return `${formatZahl(wert)}${NBSP}m²`;
    default:
      return formatZahl(wert);
  }
}

export interface QualitaetAnsicht {
  parameterGesamt: number;
  belegt: number;
  abgeleitet: number;
  geschaetzt: number;
  design: number;
  /** Anteil geschätzter Parameter in Basispunkten (abgerundet), 0 ohne Parameter. */
  anteilGeschaetztBp: number;
  anteilGemessenBp: number;
  anteilAbgeleitetBp: number;
  anteilDesignBp: number;
  kennzahlenGesamt: number;
  kennzahlenGemessen: number;
  kennzahlenAbgeleitet: number;
  /** Klartext, unabhängig von Farbe. */
  text: string;
}

export function qualitaetAnsicht(p: Datenpaket): QualitaetAnsicht {
  const zaehle = (s: string) => p.parameter.filter((x) => x.status === s).length;
  const belegt = zaehle('BELEGT');
  const abgeleitet = zaehle('ABGELEITET');
  const geschaetzt = zaehle('GESCHAETZT');
  const design = zaehle('DESIGN');
  const gesamt = p.parameter.length;
  const bp = (n: number) => (gesamt === 0 ? 0 : Math.floor((n * 10_000) / gesamt));
  const kGem = p.kennzahlen.filter((k) => k.status === 'gemessen').length;
  const text =
    gesamt === 0
      ? 'Dieses Datenpaket enthält keine Parameter.'
      : `${belegt + abgeleitet} von ${gesamt} Parametern sind belegt oder abgeleitet, ${geschaetzt} sind geschätzt, ${design} sind Spielwerte.`;
  return {
    parameterGesamt: gesamt,
    belegt,
    abgeleitet,
    geschaetzt,
    design,
    anteilGeschaetztBp: bp(geschaetzt),
    anteilGemessenBp: bp(belegt),
    anteilAbgeleitetBp: bp(abgeleitet),
    anteilDesignBp: bp(design),
    kennzahlenGesamt: p.kennzahlen.length,
    kennzahlenGemessen: kGem,
    kennzahlenAbgeleitet: p.kennzahlen.length - kGem,
    text,
  };
}

export interface RegelZeile {
  id: string;
  thema: string;
  geltung: string;
  wert: string;
  gueltigAb: string;
  gueltigBis: string;
  /** „gilt am Stichtag“ oder „gilt am Stichtag nicht“ als Text. */
  stichtagStatus: string;
  quelle: string;
  geschaetzt: boolean;
}

function geltungText(r: Regel, regionen: Datenpaket['regionen']): string {
  const g = r.geltungsbereich;
  if (g.ebene === 'bund') return 'Bund';
  const name = regionen.find((x) => x.id === g.id)?.name ?? g.id ?? '';
  return g.ebene === 'land' ? `Land ${name}` : `Region ${name}`;
}

export function regelZeilen(p: Datenpaket, stichtag: string = p.manifest.stichtag_regeln): RegelZeile[] {
  const quelle = (id: string) => p.quellen.find((q) => q.quelle_id === id)?.titel ?? id;
  return [...p.regeln]
    .sort((a, b) => a.thema.localeCompare(b.thema, 'de') || a.gueltig_ab.localeCompare(b.gueltig_ab))
    .map((r) => {
      const gilt = r.gueltig_ab <= stichtag && (r.gueltig_bis === undefined || r.gueltig_bis >= stichtag);
      return {
        id: r.regel_id,
        thema: r.thema,
        geltung: geltungText(r, p.regionen),
        wert: formatWert(r.wert, r.einheit),
        gueltigAb: formatDatum(r.gueltig_ab),
        gueltigBis: r.gueltig_bis ? formatDatum(r.gueltig_bis) : 'unbefristet',
        stichtagStatus: gilt ? 'gilt am Stichtag' : 'gilt am Stichtag nicht',
        quelle: quelle(r.quelle_id),
        geschaetzt: r.status === 'GESCHAETZT',
      };
    });
}

export interface QuelleZeile {
  id: string;
  titel: string;
  herausgeber: string;
  stand: string;
  lizenz: string;
  url?: string | undefined;
  hinweis: string;
}

export function quellenZeilen(p: Datenpaket): QuelleZeile[] {
  return p.quellen.map((q) => ({
    id: q.quelle_id,
    titel: q.titel,
    herausgeber: q.herausgeber,
    stand: formatDatum(q.veroeffentlicht ?? q.abgerufen_am),
    lizenz: q.lizenz,
    url: q.url,
    hinweis: 'bearbeitet und aggregiert',
  }));
}

const FREQUENZ: Record<Zeitreihe['frequenz'], string> = {
  monat: 'monatlich',
  quartal: 'quartalsweise',
  jahr: 'jährlich',
};

export interface ReiheZeile {
  id: string;
  frequenz: string;
  anzahl: number;
  zeitraum: string;
  letzterWert: string;
  quelle: string;
  stand: string;
}

export function reihenZeilen(p: Datenpaket): ReiheZeile[] {
  return p.zeitreihen.map((z) => {
    const punkte = [...z.punkte].sort((a, b) => a.datum.localeCompare(b.datum));
    const q = p.quellen.find((x) => x.quelle_id === z.quelle_id);
    const erster = punkte[0];
    const letzter = punkte[punkte.length - 1];
    return {
      id: z.id,
      frequenz: FREQUENZ[z.frequenz],
      anzahl: punkte.length,
      zeitraum:
        erster && letzter ? `${formatDatum(erster.datum)} bis ${formatDatum(letzter.datum)}` : 'ohne Werte',
      letzterWert: letzter ? formatWert(letzter.wert, z.einheit) : 'kein Wert',
      quelle: q?.titel ?? z.quelle_id,
      stand: q ? formatDatum(q.veroeffentlicht ?? q.abgerufen_am) : 'unbekannt',
    };
  });
}
