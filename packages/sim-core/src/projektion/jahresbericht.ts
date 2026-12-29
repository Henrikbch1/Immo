/**
 * Jahresbericht (03 S-31, O-09 Phase D, Z12) und Rasterwerte des Debriefs (S-36 Karte 4). Alles rechnet aus dem Hauptbuch und den
 * Vermögensständen der Jahresabschlüsse; nichts wird geschätzt oder nachgebaut. Der Vermögens-Wasserfall geht vom Anfangs- zum
 * Endvermögen in Posten, die sich immer zum Endvermögen addieren (Tilgung baut Vermögen auf, kostet aber Geld, deshalb steht sie
 * einmal im Cashflow als Abfluss und einmal als Aufbau).
 */

import type { Befehl, BefehlTyp } from '../befehle/befehle.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { Buchung, BuchungsArt, NachrichtCode, Spielstand } from '../speichern/spielstand.ts';
import { STEUER_KLASSE } from '../steuer/klassen.ts';
import { bestandObjekte } from '../steuer/select.ts';
import { type RasterZeile, rasterFuer } from '../wertung/raster.ts';
import { jahresabschlussOrNull } from '../zeit/jahresabschluss.ts';
import type { JahresabschlussZustand, Schnappschuss } from '../zeit/jahresabschlussTypen.ts';

const MONATE = 12;

/** Käufe, die nicht in den Cashflow gehören: Kaufpreis und Nebenkosten sind Anschaffung, die Auszahlung ist Finanzierung. */
const NICHT_CASHFLOW: ReadonlySet<BuchungsArt> = new Set<BuchungsArt>([
  'START',
  'KAUFPREIS',
  'GREST',
  'NOTAR_GRUNDBUCH',
  'MAKLER_KAUF',
  'DARLEHEN_AUSZAHLUNG',
]);
const KAUFNEBENKOSTEN: ReadonlySet<BuchungsArt> = new Set<BuchungsArt>([
  'GREST',
  'NOTAR_GRUNDBUCH',
  'MAKLER_KAUF',
]);

export type WasserfallId = 'anfang' | 'tilgung' | 'wertaenderung' | 'cashflow' | 'sonstiges' | 'ende';

export interface WasserfallPosten {
  id: WasserfallId;
  cent: Cents;
  art: 'start' | 'delta' | 'summe';
}

function imJahr(b: Buchung, jahr: number): boolean {
  return jahrVon(b.monat) === jahr;
}

function summe(s: Pick<Spielstand, 'journal'>, jahr: number, f: (b: Buchung) => number): number {
  let x = 0;
  for (const b of s.journal) if (imJahr(b, jahr)) x += f(b);
  return x;
}

/** Giro am Ende des Vorjahres aus dem Hauptbuch (0 ohne frühere Buchung). */
function giroVorJahr(s: Pick<Spielstand, 'journal'>, jahr: number): number {
  const grenze = monthIndex(jahr, 1);
  let giro = 0;
  for (const b of s.journal) if (b.monat < grenze) giro = b.saldoNachCent;
  return giro;
}

/** Vermögensstand zum Jahresbeginn: der Abschluss des Vorjahres, sonst Geld und eine geerbte Wohnung. */
export function anfangsstand(s: Spielstand, jahr: number): Omit<Schnappschuss, 'monat' | 'objekte'> {
  const vor = jahresabschlussOrNull(s, jahr - 1)?.schnappschuss;
  if (vor) {
    return {
      vermoegenCent: vor.vermoegenCent,
      giroCent: vor.giroCent,
      marktwertCent: vor.marktwertCent,
      restschuldCent: vor.restschuldCent,
    };
  }
  const giro = giroVorJahr(s, jahr);
  // Geerbt und seit dem Spielstart im Bestand (S5): zählt mit dem Wert vom Start, sonst sähe er wie ein Wertzuwachs aus.
  const erbe = bestandObjekte(s).reduce((a, o) => a + (o.erbe?.wertCent ?? 0), 0);
  return {
    vermoegenCent: cents(giro + erbe),
    giroCent: cents(giro),
    marktwertCent: cents(erbe),
    restschuldCent: cents(0),
  };
}

export interface Vermoegenswasserfall {
  jahr: number;
  posten: WasserfallPosten[];
  anfangCent: Cents;
  endeCent: Cents;
}

/** Vermögens-Wasserfall des Jahres; `null`, wenn es für das Jahr keinen Abschluss gibt. */
export function vermoegenswasserfall(s: Spielstand, jahr: number): Vermoegenswasserfall | null {
  const z = jahresabschlussOrNull(s, jahr);
  if (!z) return null;
  const vor = anfangsstand(s, jahr);
  const startkapital = summe(s, jahr, (b) => (b.art === 'START' ? b.betragCent : 0));
  const anfang = vor.vermoegenCent + startkapital;
  const tilgung = -summe(s, jahr, (b) => (b.art === 'TILGUNG' ? b.betragCent : 0));
  const kaufpreis = -summe(s, jahr, (b) => (b.art === 'KAUFPREIS' ? b.betragCent : 0));
  const wert = z.schnappschuss.marktwertCent - vor.marktwertCent - kaufpreis;
  const cashflow = summe(s, jahr, (b) => (NICHT_CASHFLOW.has(b.art) ? 0 : b.betragCent));
  const sonstiges = summe(s, jahr, (b) => (KAUFNEBENKOSTEN.has(b.art) ? b.betragCent : 0));
  return {
    jahr,
    anfangCent: cents(anfang),
    endeCent: z.schnappschuss.vermoegenCent,
    posten: [
      { id: 'anfang', cent: cents(anfang), art: 'start' },
      { id: 'tilgung', cent: cents(tilgung), art: 'delta' },
      { id: 'wertaenderung', cent: cents(wert), art: 'delta' },
      { id: 'cashflow', cent: cents(cashflow), art: 'delta' },
      { id: 'sonstiges', cent: cents(sonstiges), art: 'delta' },
      { id: 'ende', cent: z.schnappschuss.vermoegenCent, art: 'summe' },
    ],
  };
}

/** Cashflow der Bewirtschaftung vor Steuern im Jahr: Einnahmen und Kosten der Objekte einschließlich Tilgung und Rücklage. */
export function bewirtschaftungsCashflow(s: Pick<Spielstand, 'journal'>, jahr: number): Cents {
  return cents(
    summe(s, jahr, (b) => {
      const k = STEUER_KLASSE[b.art];
      const zaehlt =
        k === 'EINNAHME' ||
        k === 'WK_SOFORT' ||
        k === 'ERHALTUNG' ||
        k === 'NICHT_SOFORT' ||
        b.art === 'TILGUNG';
      return zaehlt ? b.betragCent : 0;
    }),
  );
}

export type KernkennzahlId = 'VERMOEGEN' | 'CASHFLOW_MONAT' | 'RESTSCHULD' | 'MARKTWERT';

export interface Kernkennzahl {
  id: KernkennzahlId;
  kennzahl: Kennzahl;
  /** Wert des Vorjahres; `null`, wenn es dafür keinen Vergleich gibt. */
  vorjahrCent: number | null;
  /** Veränderung gegenüber dem Vorjahr. */
  deltaCent: number | null;
}

function summeKennzahl(schluessel: string, teile: Array<[string, number, '+' | '−']>): Kennzahl {
  return abgeleitet({
    schluessel,
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: teile.map(([n, w, op]) => eingabe(n, w, 'EUR', op)),
  });
}

/** Vier Kernkennzahlen des Jahres mit Veränderung zum Vorjahr (Z12 T9). */
export function kernkennzahlen(s: Spielstand, jahr: number): Kernkennzahl[] | null {
  const z: JahresabschlussZustand | undefined = jahresabschlussOrNull(s, jahr);
  if (!z) return null;
  const e = z.schnappschuss;
  const vorZ = jahresabschlussOrNull(s, jahr - 1);
  const vor = vorZ?.schnappschuss;
  const cf = bewirtschaftungsCashflow(s, jahr);
  const cfVor = vorZ ? roundHalfAwayFromZero(bewirtschaftungsCashflow(s, jahr - 1) / MONATE) : null;
  const cashflow = abgeleitet({
    schluessel: 'jahr.cashflowMonat',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'quotient',
    rundung: 'cent',
    herleitung: [eingabe('cashflowJahr', cf, 'EUR'), eingabe('monateImJahr', MONATE, 'ANZAHL', '÷')],
  });
  const delta = (jetzt: number, vorher: number | null) => (vorher === null ? null : jetzt - vorher);
  const anfang = anfangsstand(s, jahr);
  return [
    {
      id: 'VERMOEGEN',
      kennzahl: summeKennzahl('jahr.vermoegen', [
        ['giroKonto', e.giroCent, '+'],
        ['marktwertObjekte', e.marktwertCent, '+'],
        ['restschuld', e.restschuldCent, '−'],
      ]),
      vorjahrCent: anfang.vermoegenCent,
      deltaCent: e.vermoegenCent - anfang.vermoegenCent,
    },
    {
      id: 'CASHFLOW_MONAT',
      kennzahl: cashflow,
      vorjahrCent: cfVor,
      deltaCent: delta(cashflow.wert, cfVor),
    },
    {
      id: 'RESTSCHULD',
      kennzahl: summeKennzahl('jahr.restschuld', [['restschuld', e.restschuldCent, '+']]),
      vorjahrCent: vor ? vor.restschuldCent : null,
      deltaCent: delta(e.restschuldCent, vor ? vor.restschuldCent : null),
    },
    {
      id: 'MARKTWERT',
      kennzahl: summeKennzahl('jahr.marktwert', [['marktwertObjekte', e.marktwertCent, '+']]),
      vorjahrCent: vor ? vor.marktwertCent : null,
      deltaCent: delta(e.marktwertCent, vor ? vor.marktwertCent : null),
    },
  ];
}

// ---------------------------------------------------------------------------------------------------------------------------
// Chronik des Jahres: Entscheidungen aus dem Befehlslog, Ereignisse von außen aus dem Posteingang.

/** Befehle, die keine Entscheidung im Sinn des Rückblicks sind (lesen, merken, einstellen, Rückblick selbst). */
const LEISE: ReadonlySet<BefehlTyp> = new Set<BefehlTyp>([
  'nachrichtLesen',
  'hilfestufeSetzen',
  'monatsberichtSetzen',
  'reserveSchwelleSetzen',
  'kaufReviewAbschliessen',
  'merken',
  'entmerken',
  'merkNotiz',
  'suchauftragAnlegen',
  'suchauftragAendern',
  'suchauftragLoeschen',
  'dealStarten',
  'debriefPausieren',
  'debriefUeberspringen',
  'vorsatzSpeichern',
  'zielSetzen',
  'zielAendern',
]);

/** Entscheidungen, die den Verlauf des Jahres am meisten prägen (für die Kurzliste im Jahresbericht). */
const WICHTIG: ReadonlySet<BefehlTyp> = new Set<BefehlTyp>([
  'beurkunden',
  'kaufangebot',
  'kreditangebotAnnehmen',
  'mietvertragSchliessen',
  'beauftragen',
  'massnahmePlanen',
  'policeAbschliessen',
  'steuererklaerungAbgeben',
  'ereignisEntscheiden',
  'wegAbstimmen',
  'nkaVersenden',
]);

export interface JahresChronikEintrag {
  monat: MonthIndex;
  art: 'ENTSCHEIDUNG' | 'EREIGNIS';
  /** Entscheidung: Typ des Befehls. */
  befehl?: BefehlTyp;
  befehlId?: string;
  /** Betroffene Nachricht (Ereignis, oder die Nachricht, auf die du geantwortet hast). */
  nachrichtId?: string;
  code?: NachrichtCode;
  katalogId?: string;
  /** Die Entscheidung gehört zu den prägenden des Jahres. */
  wichtig: boolean;
}

function entscheidungsEintrag(s: Spielstand, b: Befehl): JahresChronikEintrag {
  const nachricht =
    b.typ === 'ereignisEntscheiden' && Object.hasOwn(s.posteingang, b.nachrichtId)
      ? s.posteingang[b.nachrichtId]
      : undefined;
  const katalogId =
    nachricht && typeof nachricht.params.katalogId === 'string' ? nachricht.params.katalogId : undefined;
  return {
    monat: b.monat,
    art: 'ENTSCHEIDUNG',
    befehl: b.typ,
    befehlId: b.id,
    ...(nachricht ? { nachrichtId: nachricht.id, code: nachricht.code } : {}),
    ...(katalogId ? { katalogId } : {}),
    wichtig: WICHTIG.has(b.typ),
  };
}

export interface LetzteEntscheidung {
  eintrag: JahresChronikEintrag;
  befehl: Befehl;
}

/** Deine letzten Entscheidungen über alle Jahre, die neueste zuerst (Z26 T6: „Wo du warst“). Leise Befehle zählen nicht. */
export function letzteEntscheidungen(s: Spielstand, anzahl: number): LetzteEntscheidung[] {
  const aus: LetzteEntscheidung[] = [];
  for (let i = s.befehlslog.length - 1; i >= 0 && aus.length < anzahl; i--) {
    const befehl = s.befehlslog[i] as Befehl;
    if (!LEISE.has(befehl.typ)) aus.push({ eintrag: entscheidungsEintrag(s, befehl), befehl });
  }
  return aus;
}

/** Chronik des Jahres nach Monat geordnet: deine Entscheidungen und die Ereignisse, die dir zugestoßen sind. */
export function chronikDesJahres(s: Spielstand, jahr: number): JahresChronikEintrag[] {
  const aus: JahresChronikEintrag[] = [];
  for (const b of s.befehlslog) {
    if (jahrVon(b.monat) === jahr && !LEISE.has(b.typ)) aus.push(entscheidungsEintrag(s, b));
  }
  for (const id of Object.keys(s.posteingang).sort()) {
    const n = s.posteingang[id];
    if (!n || jahrVon(n.monat) !== jahr || typeof n.params.katalogId !== 'string') continue;
    aus.push({
      monat: n.monat,
      art: 'EREIGNIS',
      nachrichtId: n.id,
      code: n.code,
      katalogId: n.params.katalogId,
      wichtig: false,
    });
  }
  return aus.sort((a, b) => a.monat - b.monat);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Raster der Bewertung (S-36 Karte 4): fünf Dimensionen, jede mit Stufe und Zahlen für die Begründung. Keine Gesamtpunktzahl.

export { RASTER_IDS, type RasterId, type RasterStufe, type RasterZeile } from '../wertung/raster.ts';

/** Raster des Jahres (S-36 Karte 4) mit dem Schnappschuss des Jahresabschlusses; `null` ohne Abschluss. */
export function raster(s: Spielstand, jahr: number): RasterZeile[] | null {
  const z = jahresabschlussOrNull(s, jahr);
  if (!z) return null;
  const e = z.schnappschuss;
  return rasterFuer(s, {
    von: monthIndex(jahr, 1),
    bisExklusiv: monthIndex(jahr + 1, 1),
    giroEndeCent: e.giroCent,
    marktwertCent: e.marktwertCent,
    restschuldCent: e.restschuldCent,
    objekte: e.objekte,
  });
}
