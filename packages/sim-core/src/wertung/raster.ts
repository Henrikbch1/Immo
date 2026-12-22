/**
 * Bewertungsraster (01 §9, 02 §2.18, Z21 T2): fünf Kategorien, jede mit Stufe, Zahlen für die Begründung und einer Kennzahl
 * mit Rechenweg (explain). Kein Urteil über die Person, keine Gesamtpunktzahl. Ein Rechenkern für jeden Zeitraum: der
 * Debrief nimmt ein Kalenderjahr mit dem Schnappschuss des Jahresabschlusses, Challenges und Szenarien den Zeitraum vom
 * Start bis heute mit dem aktuellen Stand. Gelesen werden nur Hauptbuch, Befehlslog und Zustand (INV-04); reine
 * Informationsaktionen wirken nur auf die Prüfungssorgfalt.
 */
import { abgeleitet, eingabe, type Kennzahl, type KennzahlEinheit } from '../kalkulation/kennzahl.ts';
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { STEUER_KLASSE } from '../steuer/klassen.ts';
import type { Welt } from '../welt/typen.ts';
import { marktwertSumme, restschuldSumme } from './nettovermoegen.ts';

export type RasterId = 'LIQUIDITAET' | 'PRUEFUNG' | 'FINANZIERUNG' | 'STREUUNG' | 'ERTRAG';
export type RasterStufe = 'GUT' | 'MITTEL' | 'SCHWACH' | 'OFFEN';

export interface RasterZeile {
  id: RasterId;
  stufe: RasterStufe;
  /** Zahlen für den Begründungssatz in der Oberfläche (Cent, Basispunkte oder Anzahl). */
  params: Record<string, number>;
  /** Maßgebliche Zahl mit Rechenweg für die Erklär-Karte. */
  kennzahl: Kennzahl;
}

export const RASTER_IDS: readonly RasterId[] = [
  'LIQUIDITAET',
  'PRUEFUNG',
  'FINANZIERUNG',
  'STREUUNG',
  'ERTRAG',
];

/** Zeitraum und Endstand, über die das Raster urteilt. */
export interface RasterZeitraum {
  von: MonthIndex;
  /** Erster Monat nach dem Zeitraum. */
  bisExklusiv: MonthIndex;
  giroEndeCent: number;
  marktwertCent: number;
  restschuldCent: number;
  objekte: number;
}

function kennzahl(schluessel: string, name: string, wert: number, einheit: KennzahlEinheit): Kennzahl {
  return abgeleitet({
    schluessel: `raster.${schluessel}`,
    einheit,
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe(name, wert, einheit)],
  });
}

function imZeitraum(m: MonthIndex, z: RasterZeitraum): boolean {
  return m >= z.von && m < z.bisExklusiv;
}

/** Cashflow der Bewirtschaftung vor Steuern im Zeitraum (wie der Jahresbericht). */
function cashflow(s: Pick<Spielstand, 'journal'>, z: RasterZeitraum): number {
  let x = 0;
  for (const b of s.journal) {
    if (!imZeitraum(b.monat, z)) continue;
    const k = STEUER_KLASSE[b.art];
    if (
      k === 'EINNAHME' ||
      k === 'WK_SOFORT' ||
      k === 'ERHALTUNG' ||
      k === 'NICHT_SOFORT' ||
      b.art === 'TILGUNG'
    )
      x += b.betragCent;
  }
  return x;
}

function tiefsterKontostand(s: Pick<Spielstand, 'journal'>, z: RasterZeitraum): number {
  let m = Number.POSITIVE_INFINITY;
  for (const b of s.journal) if (imZeitraum(b.monat, z)) m = Math.min(m, b.saldoNachCent);
  return Number.isFinite(m) ? Math.min(m, z.giroEndeCent) : z.giroEndeCent;
}

/** Raster für einen Zeitraum. */
export function rasterFuer(s: Spielstand, z: RasterZeitraum): RasterZeile[] {
  const schwelle = s.einstellungen.reserveSchwelleCent;
  const tiefster = tiefsterKontostand(s, z);
  const liquiditaet: RasterStufe =
    tiefster < 0 || z.giroEndeCent < schwelle ? 'SCHWACH' : tiefster < schwelle ? 'MITTEL' : 'GUT';

  const gekauft = Object.keys(s.objekte)
    .sort()
    .map((id) => s.objekte[id])
    .filter((o) => o !== undefined && !o.erbe && imZeitraum(o.nlw, z));
  const pruef = gekauft.map((o) => {
    const angebot = o?.angebotId;
    const sicht = s.befehlslog.some((b) => b.typ === 'besichtigungBuchen' && b.angebotId === angebot);
    const unterlagen = s.befehlslog.some((b) => b.typ === 'unterlagenAnfordern' && b.angebotId === angebot);
    return (sicht ? 1 : 0) + (unterlagen ? 1 : 0);
  });
  const beides = pruef.filter((x) => x === 2).length;
  const keines = pruef.filter((x) => x === 0).length;
  const pruefung: RasterStufe =
    gekauft.length === 0
      ? 'OFFEN'
      : beides === gekauft.length
        ? 'GUT'
        : keines === gekauft.length
          ? 'SCHWACH'
          : 'MITTEL';

  const beleihung =
    z.marktwertCent > 0 ? roundHalfAwayFromZero((z.restschuldCent * 10_000) / z.marktwertCent) : 0;
  const finanzierung: RasterStufe =
    z.objekte === 0
      ? 'OFFEN'
      : beleihung <= pw('debrief.beleihung.gut')
        ? 'GUT'
        : beleihung <= pw('debrief.beleihung.mittel')
          ? 'MITTEL'
          : 'SCHWACH';

  // Nur Objekte, die am Ende des Zeitraums schon dir gehörten (ein Rückblick kennt spätere Käufe nicht).
  const regionen = new Set(
    Object.values(s.objekte)
      .filter((o) => o.nlw < z.bisExklusiv)
      .map((o) => o.regionId),
  ).size;
  const streuung: RasterStufe =
    z.objekte === 0
      ? 'OFFEN'
      : z.objekte >= pw('debrief.streuung.objekte') && regionen >= pw('debrief.streuung.regionen')
        ? 'GUT'
        : 'MITTEL';

  const cf = cashflow(s, z);
  const ertrag: RasterStufe = z.objekte === 0 ? 'OFFEN' : cf > 0 ? 'GUT' : cf === 0 ? 'MITTEL' : 'SCHWACH';

  return [
    {
      id: 'LIQUIDITAET',
      stufe: liquiditaet,
      params: { tiefsterCent: tiefster, endeCent: z.giroEndeCent, schwelleCent: schwelle },
      kennzahl: kennzahl('liquiditaet', 'tiefsterKontostand', tiefster, 'EUR'),
    },
    {
      id: 'PRUEFUNG',
      stufe: pruefung,
      params: { kaeufe: gekauft.length, mitBeidem: beides, ohne: keines },
      kennzahl: kennzahl('pruefung', 'kaeufeMitBesichtigungUndUnterlagen', beides, 'ANZAHL'),
    },
    {
      id: 'FINANZIERUNG',
      stufe: finanzierung,
      params: { beleihungBp: beleihung, grenzeBp: pw('debrief.beleihung.gut') },
      kennzahl: kennzahl('finanzierung', 'restschuldZuMarktwert', beleihung, 'BP'),
    },
    {
      id: 'STREUUNG',
      stufe: streuung,
      params: { objekte: z.objekte, regionen },
      kennzahl: kennzahl('streuung', 'regionen', regionen, 'ANZAHL'),
    },
    {
      id: 'ERTRAG',
      stufe: ertrag,
      params: { cashflowCent: cf },
      kennzahl: kennzahl('ertrag', 'cashflowVorSteuern', cf, 'EUR'),
    },
  ];
}

/** Raster vom Monat `von` (Standard: Spielstart) bis zum aktuellen Stand, für Challenges und Szenarien. */
export function rasterAktuell(
  s: Spielstand,
  welt: Welt | null,
  von: MonthIndex = s.meta.startMonat,
): RasterZeile[] {
  return rasterFuer(s, {
    von,
    bisExklusiv: (s.uhr.monat + 1) as MonthIndex,
    giroEndeCent: s.konten.giroCent,
    marktwertCent: marktwertSumme(s, welt),
    restschuldCent: restschuldSumme(s),
    objekte: Object.keys(s.objekte).length,
  });
}

/**
 * Szenario-Bewertung (02 §2.18): nur die Kategorien, die das Szenario in `bewertung.raster` nennt (Reihenfolge des
 * Rasters); ohne Angabe alle fünf.
 */
export function szenarioRaster(
  s: Spielstand,
  welt: Welt | null,
  kategorien: readonly RasterId[] | undefined,
  von?: MonthIndex,
): RasterZeile[] {
  const r = rasterAktuell(s, welt, von);
  return kategorien && kategorien.length > 0 ? r.filter((z) => kategorien.includes(z.id)) : r;
}
