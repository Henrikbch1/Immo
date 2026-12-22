/**
 * Monatsbericht (02 §1.8, 03 S-07): „Was ist im Monat passiert?“ Liest nur das Hauptbuch und den Posteingang (INV-04).
 * Anfang + Σ Posten = Ende, alles Monatswerte (INV-35). Das Treuhandkonto kommt nie vor (INV-24). Texte formuliert
 * die Oberfläche, der Kern liefert Kennzahlen mit Rechenweg und Verweise auf die Ursachen.
 */

import { type BuchungsArt, KNK_ARTEN } from '../buch/arten.ts';
import { buchungenImMonat } from '../buch/journal.ts';
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import {
  type Nachricht,
  type NachrichtCode,
  offeneEntscheidungen,
  type Spielstand,
} from '../speichern/spielstand.ts';
import { einheitIds } from '../vermietung/select.ts';

export type BewegungsPosten = 'MIETEN' | 'HAUSGELD' | 'ZINSEN' | 'TILGUNG' | 'SPARRATE' | 'EINMALIG';

/** Reihenfolge im Wasserfall (03 S-07 Inhalt 2). */
export const BEWEGUNGS_POSTEN: readonly BewegungsPosten[] = [
  'MIETEN',
  'HAUSGELD',
  'ZINSEN',
  'TILGUNG',
  'SPARRATE',
  'EINMALIG',
];

const POSTEN_VON_ART: Partial<Record<BuchungsArt, BewegungsPosten>> = {
  MIETE_KALT: 'MIETEN',
  BK_VORAUSZAHLUNG: 'MIETEN',
  HAUSGELD_UMLAGEF: 'HAUSGELD',
  HAUSGELD_NICHT_UMLAGEF: 'HAUSGELD',
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: 'HAUSGELD',
  HAUSGELD_SPITZE: 'HAUSGELD',
  GRUNDSTEUER: 'HAUSGELD',
  SONDERUMLAGE: 'EINMALIG',
  NKA_SALDO: 'MIETEN',
  ZINS_DARLEHEN: 'ZINSEN',
  TILGUNG: 'TILGUNG',
  GEHALT: 'SPARRATE',
  LEBENSHALTUNG: 'SPARRATE',
};

/** Verweis auf die Ursache einer Bewegung: die Buchungen einer Art (mit Anzahl) oder eine Nachricht. */
export type UrsacheRef =
  | { typ: 'BUCHUNG'; art: BuchungsArt; anzahl: number; betragCent: number }
  | { typ: 'NACHRICHT'; id: string };

export interface BewegungsZeile {
  posten: BewegungsPosten;
  wert: Kennzahl;
  ursachen: UrsacheRef[];
}

export interface KennzahlAenderung {
  wert: Kennzahl;
  /** Veränderung gegenüber dem Vormonat. */
  delta: Kennzahl;
  grund: UrsacheRef;
}

export interface NachrichtRef {
  id: string;
  code: NachrichtCode;
  /** Wartet auf deine Entscheidung. */
  offen: boolean;
}

export interface Vorgang {
  typ: 'KAUF' | 'KREDIT' | 'VERMIETUNG';
  id: string;
  /** Status oder Unterzustand als Code (Text in der UI). */
  status: string;
}

export interface Termin {
  monat: MonthIndex;
  code:
    | 'NOTAR_TERMIN_BIS'
    | 'KNK_FAELLIG'
    | 'KAUFPREIS_FAELLIG'
    | 'UEBERGABE'
    | 'MIETBEGINN'
    | 'ZUSAGE_ENDE'
    | 'REVIEW';
  id: string;
}

export interface Monatsbericht {
  monat: MonthIndex;
  kopf: { anfang: Kennzahl; ende: Kennzahl; delta: Kennzahl; offeneEntscheidungen: number };
  bewegung: BewegungsZeile[];
  kennzahlen: KennzahlAenderung[];
  /** Kennzahlen ohne Änderung (Anzahl für „unverändert (n)“). */
  unveraendert: number;
  auffaellig: NachrichtRef[];
  routine: Array<{ code: NachrichtCode; anzahl: number }>;
  /** Routine-Buchungen des Monats, z. B. „3 Mieten“, je Art. */
  routineBuchungen: Array<{ art: BuchungsArt; anzahl: number }>;
  vorgaenge: Vorgang[];
  demnaechst: Termin[];
}

const AUFFAELLIGE_CODES: ReadonlySet<NachrichtCode> = new Set<NachrichtCode>([
  'MIETE_FEHLT',
  'KONTO_NEGATIV',
  'BANK_ANTWORT',
  'BANK_RUECKFRAGE',
  'ZUSAGE_LAEUFT_AB',
  'VERKAEUFER_ANTWORT',
  'DEAL_VERLOREN',
  'KAUFPREIS_FAELLIG',
  'NOTARENTWURF',
  'UEBERGABE',
]);

/** Stand des Girokontos am Ende von `monat` (Summe der Buchungen bis dahin). */
function saldoBis(s: Spielstand, monat: MonthIndex): number {
  let x = 0;
  for (const b of s.journal) if (b.monat <= monat) x += b.betragCent;
  return x;
}

/** Summe je Posten im Monat plus die Buchungen als Ursachen. */
function postenImMonat(
  s: Spielstand,
  monat: MonthIndex,
): Record<BewegungsPosten, { summe: number; ursachen: UrsacheRef[] }> {
  const leer = () => ({ summe: 0, ursachen: [] as UrsacheRef[] });
  const erg: Record<BewegungsPosten, { summe: number; ursachen: UrsacheRef[] }> = {
    MIETEN: leer(),
    HAUSGELD: leer(),
    ZINSEN: leer(),
    TILGUNG: leer(),
    SPARRATE: leer(),
    EINMALIG: leer(),
  };
  const nachArt = new Map<BuchungsArt, { anzahl: number; betragCent: number }>();
  for (const b of buchungenImMonat(s.journal, monat)) {
    const p = POSTEN_VON_ART[b.art] ?? 'EINMALIG';
    erg[p].summe += b.betragCent;
    const e = nachArt.get(b.art) ?? { anzahl: 0, betragCent: 0 };
    e.anzahl += 1;
    e.betragCent += b.betragCent;
    nachArt.set(b.art, e);
  }
  for (const [art, e] of [...nachArt.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    erg[POSTEN_VON_ART[art] ?? 'EINMALIG'].ursachen.push({ typ: 'BUCHUNG', art, ...e });
  }
  return erg;
}

function postenKennzahl(p: BewegungsPosten, summe: number): Kennzahl {
  return abgeleitet({
    schluessel: `monatsbericht.${p.toLowerCase()}`,
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    rundung: 'keine',
    herleitung: [eingabe('buchungenSumme', summe, 'EUR')],
  });
}

/** Cashflow nach Finanzierung: Mieten, Hausgeld, Zinsen und Tilgung des Monats. */
function cashflowKennzahl(erg: ReturnType<typeof postenImMonat>): Kennzahl {
  return abgeleitet({
    schluessel: 'monatsbericht.cashflowNachFinanzierung',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    rundung: 'keine',
    herleitung: (['MIETEN', 'HAUSGELD', 'ZINSEN', 'TILGUNG'] as const).map((p) =>
      eingabe(p.toLowerCase(), erg[p].summe, 'EUR'),
    ),
  });
}

function vorgaengeAus(s: Spielstand): Vorgang[] {
  const liste: Vorgang[] = [];
  for (const id of Object.keys(s.deals).sort()) {
    const d = s.deals[id];
    if (d && d.status !== 'ABGELEHNT' && d.status !== 'VERLOREN' && d.status !== 'BESTAND') {
      liste.push({ typ: 'KAUF', id, status: `${d.status}/${d.unter}` });
    }
  }
  for (const id of Object.keys(s.bank.antraege).sort()) {
    const a = s.bank.antraege[id];
    if (a && (a.status === 'LAEUFT' || a.status === 'BEANTWORTET'))
      liste.push({ typ: 'KREDIT', id, status: a.status });
  }
  for (const id of einheitIds(s)) {
    const e = s.einheiten[id];
    if (
      e &&
      (e.status === 'INSERIERT' ||
        e.status === 'AUSWAHL' ||
        e.status === 'VERTRAG' ||
        e.status === 'LEER_HERRICHTUNG')
    ) {
      liste.push({ typ: 'VERMIETUNG', id, status: e.status });
    }
  }
  return liste;
}

function knkBezahlt(s: Spielstand, dealId: string): boolean {
  return s.journal.some((b) => b.dealId === dealId && KNK_ARTEN.includes(b.art));
}

function demnaechstAus(s: Spielstand, ab: MonthIndex, bis: MonthIndex): Termin[] {
  const t: Termin[] = [];
  const f = (monat: number | undefined, code: Termin['code'], id: string) => {
    if (monat !== undefined && monat >= ab && monat <= bis) t.push({ monat: monat as MonthIndex, code, id });
  };
  for (const id of Object.keys(s.deals).sort()) {
    const d = s.deals[id];
    if (!d || d.status === 'ABGELEHNT' || d.status === 'VERLOREN') continue;
    // Nach der Übergabe ist der Kauf abgeschlossen; davor zählt nur, was noch aussteht.
    if (d.status === 'BESTAND') continue;
    if (d.unter === 'TERMIN') f(d.termine.terminBis, 'NOTAR_TERMIN_BIS', id);
    if (!knkBezahlt(s, id)) f(d.termine.knkFaellig, 'KNK_FAELLIG', id);
    if (d.unter !== 'BEZAHLT') f(d.termine.kaufpreisFaellig, 'KAUFPREIS_FAELLIG', id);
    f(d.termine.nlw, 'UEBERGABE', id);
  }
  for (const id of einheitIds(s)) {
    const e = s.einheiten[id];
    const mv = e?.status === 'VERTRAG' && e.mvId ? s.mietvertraege[e.mvId] : undefined;
    if (mv) f(mv.beginn, 'MIETBEGINN', e?.id ?? id);
  }
  for (const id of Object.keys(s.bank.antraege).sort()) {
    const a = s.bank.antraege[id];
    if (a?.status === 'BEANTWORTET' && a.entscheidung && 'gueltigBis' in a.entscheidung) {
      f((a.entscheidung as { gueltigBis?: MonthIndex }).gueltigBis, 'ZUSAGE_ENDE', id);
    }
  }
  for (const id of Object.keys(s.review).sort()) {
    const r = s.review[id];
    if (r && !r.gesehen) f(r.faellig, 'REVIEW', id);
  }
  return t.sort(
    (a, b) => a.monat - b.monat || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0) || (a.id < b.id ? -1 : 1),
  );
}

function nachrichtenDes(s: Spielstand, monat: MonthIndex): Nachricht[] {
  return Object.keys(s.posteingang)
    .sort()
    .map((id) => s.posteingang[id] as Nachricht)
    .filter((n) => n.monat === monat);
}

/** Bericht zu `monat` (ein abgeschlossener oder der laufende Monat). Nur Hauptbuch und Posteingang. */
export function monatsbericht(s: Spielstand, monat: MonthIndex): Monatsbericht {
  const vorMonat = (monat - 1) as MonthIndex;
  const erg = postenImMonat(s, monat);
  const anfangCent = saldoBis(s, vorMonat);
  const bewegung: BewegungsZeile[] = BEWEGUNGS_POSTEN.map((p) => ({
    posten: p,
    wert: postenKennzahl(p, erg[p].summe),
    ursachen: erg[p].ursachen,
  }));
  const anfang = abgeleitet({
    schluessel: 'monatsbericht.anfang',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe('kontostandVormonat', anfangCent, 'EUR')],
  });
  const delta = abgeleitet({
    schluessel: 'monatsbericht.delta',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: bewegung.map((z) => aus(z.wert)),
  });
  const ende = abgeleitet({
    schluessel: 'monatsbericht.ende',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [aus(anfang), aus(delta)],
  });

  // Kennzahlen mit Änderung gegen den Vormonat.
  const vor = postenImMonat(s, vorMonat);
  const nachrichten = nachrichtenDes(s, monat);
  const CF_POSTEN: readonly BewegungsPosten[] = ['MIETEN', 'HAUSGELD', 'ZINSEN', 'TILGUNG'];
  const kandidaten = [
    { wert: cashflowKennzahl(erg), alt: cashflowKennzahl(vor), posten: CF_POSTEN },
    {
      wert: postenKennzahl('MIETEN', erg.MIETEN.summe),
      alt: postenKennzahl('MIETEN', vor.MIETEN.summe),
      posten: ['MIETEN'] as const,
    },
  ];
  /** Grund einer Änderung: der Posten der Kennzahl mit der größten Veränderung; fehlende Miete als Nachricht. */
  const grundFuer = (posten: readonly BewegungsPosten[]): UrsacheRef => {
    const p = [...posten].sort(
      (a, b) => Math.abs(erg[b].summe - vor[b].summe) - Math.abs(erg[a].summe - vor[a].summe),
    )[0] as BewegungsPosten;
    const fehlt = nachrichten.find((n) => n.code === 'MIETE_FEHLT');
    if (p === 'MIETEN' && fehlt && erg.MIETEN.summe < vor.MIETEN.summe)
      return { typ: 'NACHRICHT', id: fehlt.id };
    return (
      erg[p].ursachen[0] ??
      vor[p].ursachen[0] ?? { typ: 'BUCHUNG', art: 'MIETE_KALT', anzahl: 0, betragCent: 0 }
    );
  };
  const kennzahlen: KennzahlAenderung[] = [];
  for (const { wert, alt: altRoh, posten } of kandidaten) {
    // Eigener Schlüssel, damit der Vormonatswert in der Erklär-Karte nicht den aktuellen Wert überdeckt.
    const alt = { ...altRoh, schluessel: `${altRoh.schluessel}.vormonat` };
    if (wert.wert - alt.wert === 0) continue;
    kennzahlen.push({
      wert,
      delta: abgeleitet({
        schluessel: `${wert.schluessel}.delta`,
        einheit: 'EUR',
        zeitbezug: 'MONAT',
        rechenart: 'summe',
        herleitung: [aus(wert), aus(alt, '−')],
      }),
      grund: grundFuer(posten),
    });
  }

  const auffaellig: NachrichtRef[] = [];
  const routineZaehler = new Map<NachrichtCode, number>();
  for (const n of nachrichten) {
    if (n.stoppt || AUFFAELLIGE_CODES.has(n.code)) {
      auffaellig.push({ id: n.id, code: n.code, offen: n.status === 'OFFEN' });
    } else {
      routineZaehler.set(n.code, (routineZaehler.get(n.code) ?? 0) + 1);
    }
  }
  const routineBuchungen: Monatsbericht['routineBuchungen'] = [];
  for (const art of ['MIETE_KALT', 'HAUSGELD_NICHT_UMLAGEF'] as const) {
    const anzahl = buchungenImMonat(s.journal, monat).filter((b) => b.art === art).length;
    if (anzahl > 0) routineBuchungen.push({ art, anzahl });
  }

  return {
    monat,
    kopf: { anfang, ende, delta, offeneEntscheidungen: offeneEntscheidungen(s).length },
    bewegung,
    kennzahlen,
    unveraendert: kandidaten.length - kennzahlen.length,
    auffaellig,
    routine: [...routineZaehler.entries()]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([code, anzahl]) => ({ code, anzahl })),
    routineBuchungen,
    vorgaenge: vorgaengeAus(s),
    demnaechst: demnaechstAus(s, monat, (monat + 3) as MonthIndex),
  };
}
