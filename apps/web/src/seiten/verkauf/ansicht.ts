/**
 * Ansicht des Verkauf-Assistenten (S-26, Z16): Wertband mit Methode, Gutachten, Erlös-Wasserfall je Vertriebsweg, Tracker des
 * laufenden Verkaufs. Alle Zahlen kommen aus dem Kern (`sichtSpieler`, `verkaufsVorschau`); die Ansicht rechnet nichts nach und
 * liest nie den wahren Wert (INV-09).
 */
import {
  aktiverVorgang,
  type Kanal,
  type Kennzahl,
  type MonthIndex,
  pw,
  regionStatisch,
  type Spielstand,
  sichtSpieler,
  type VerkaufStatus,
  type Verkaufsvorgang,
  verkaufsVorschau,
  type Welt,
  type WertSicht,
} from '@immo/sim-core';
import type { WasserfallEingabe } from '../../komponenten/diagramme/skalen.ts';
import { euro } from '../../spiel/texte.ts';

export const KANAL_NAME: Readonly<Record<'MAKLER' | 'PRIVAT', string>> = {
  MAKLER: 'Mit Makler',
  PRIVAT: 'Privat',
};

export const STATUS_TEXT: Readonly<Record<VerkaufStatus, string>> = {
  VORBEREITUNG: 'Das Inserat wird vorbereitet.',
  VERMARKTUNG: 'Dein Objekt ist inseriert. Gebote kommen im Laufe der Monate.',
  VERHANDLUNG: 'Du hast ein Gebot angenommen. Der Notartermin wird vorbereitet.',
  BEURKUNDET: 'Der Kaufvertrag ist beurkundet. Zahlung und Übergabe stehen an.',
  VOLLZOGEN: 'Der Verkauf ist vollzogen.',
  ABGEBROCHEN: 'Der Verkauf wurde abgebrochen.',
};

export interface KanalVorschau {
  kanal: 'MAKLER' | 'PRIVAT';
  name: string;
  nettoCent: number;
  zeilen: WasserfallEingabe[];
  beschreibung: string;
  /** Rechenweg des Nettos für die Erklär-Karte. */
  erklaerung: Kennzahl;
  /** Alle Kennzahlen des Rechenwegs nach Schlüssel (Posten der Erklär-Karte sind antippbar). */
  kennzahlen: Record<string, Kennzahl>;
  steuerfrei: boolean;
  /** Erster Monat der Steuerfreiheit, solange die Frist läuft. */
  freiAb: MonthIndex | null;
  gewerblicherHandel: boolean;
  gewinnCent: number;
  steuerGrund: 'FRIST' | 'EIGENNUTZUNG' | 'FREIGRENZE' | null;
  unterdeckungCent: number;
}

export interface VerkaufAnsicht {
  objektId: string;
  wert: WertSicht | null;
  gutachten: { gueltig: boolean; honorarCent: number; fertig: MonthIndex | null; wertCent: number | null };
  vorgang: Verkaufsvorgang | null;
  vorgangText: string | null;
  vermarktungMonate: { von: number; bis: number };
  /** Vorschlag für den Listenpreis: Mitte der Wertsicht, auf volle 1.000 € gerundet. */
  vorschlagCent: number;
  /** Inseratskosten beim Privatverkauf. */
  inseratKostenCent: number;
  vorschau: KanalVorschau[];
}

export function vorschlagPreis(mitteCent: number): number {
  return Math.max(100_000, Math.round(mitteCent / 100_000) * 100_000);
}

function zeilenAus(
  w: NonNullable<ReturnType<typeof verkaufsVorschau>[number]>['ergebnis']['wasserfall'],
): WasserfallEingabe[] {
  const abzug = (schluessel: string, label: string, cent: number): WasserfallEingabe[] =>
    cent > 0 ? [{ schluessel, label, art: 'delta', wertCent: -cent }] : [];
  return [
    { schluessel: 'preis', label: 'Verkaufspreis', art: 'summe', wertCent: w.preisCent },
    ...abzug('makler', 'Maklerkosten', w.maklerCent),
    ...abzug('notar', 'Notar und Löschung', w.notarLoeschungCent),
    ...abzug('restschuld', 'Restschuld der Bank', w.restschuldCent),
    ...abzug('vfe', 'Vorfälligkeitsentschädigung', w.vfeCent),
    ...abzug('steuer', 'Steuer auf den Gewinn (§ 23 EStG)', w.steuerCent),
    { schluessel: 'netto', label: 'Das bleibt dir', art: 'summe', wertCent: w.nettoCent },
  ];
}

export function verkaufAnsicht(
  s: Spielstand,
  objektId: string,
  welt: Welt,
  preisCent?: number,
): VerkaufAnsicht | null {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  if (!o) return null;
  const wert = sichtSpieler(s, regionStatisch(welt, o.regionId), objektId);
  const g = Object.values(s.verkauf.gutachten)
    .filter((x) => x.objektId === objektId && s.uhr.monat < x.beauftragt + pw('val.gutachter.gueltigkeit'))
    .sort((a, b) => b.beauftragt - a.beauftragt)[0];
  const vorgang = aktiverVorgang(s, objektId) ?? null;
  const vorschlagCent = wert ? vorschlagPreis(wert.mitteCent) : 0;
  const preis = preisCent ?? vorschlagCent;
  const vorschau: KanalVorschau[] =
    preis > 0
      ? verkaufsVorschau(s, objektId, preis).map(({ kanal, ergebnis: e }) => {
          const k = kanal as 'MAKLER' | 'PRIVAT';
          return {
            kanal: k,
            name: KANAL_NAME[k],
            nettoCent: e.wasserfall.nettoCent,
            zeilen: zeilenAus(e.wasserfall),
            erklaerung: e.erklaerung,
            kennzahlen: Object.fromEntries(
              [e.erklaerung, ...Object.values(e.stufen)].map((k) => [k.schluessel, k]),
            ),
            beschreibung: `${KANAL_NAME[k]}: Von ${euro(preis, true)} Verkaufspreis bleiben dir ${euro(e.wasserfall.nettoCent, true)}.`,
            steuerfrei: !e.spekulation.steuerbar,
            freiAb: e.spekulation.laeuft ? e.spekulation.steuerfreiAb : null,
            gewerblicherHandel: e.spekulation.gewerblicherHandel,
            gewinnCent: e.spekulation.gewinnCent,
            steuerGrund: e.spekulation.grund,
            unterdeckungCent: e.unterdeckungCent,
          };
        })
      : [];
  return {
    objektId,
    wert,
    gutachten: {
      gueltig: g !== undefined,
      honorarCent: pw('val.gutachter.honorar'),
      fertig: g ? g.fertig : null,
      wertCent: g && s.uhr.monat >= g.fertig ? g.wertCent : null,
    },
    vorgang,
    vorgangText: vorgang ? STATUS_TEXT[vorgang.status] : null,
    vermarktungMonate: { von: pw('sale.dauer.min'), bis: pw('sale.dauer.max') },
    vorschlagCent,
    inseratKostenCent: pw('sale.kosten.inserat'),
    vorschau,
  };
}

export type { Kanal };
