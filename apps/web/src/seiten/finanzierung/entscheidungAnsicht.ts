/**
 * Ansicht der Bankentscheidung S-17 (Z7 T8): je Antrag eine Ergebnis-Karte mit Hauptgrund zuerst, Hebeln mit
 * berechneter Wirkung und einem Angebotsvergleich. Liest nur Anträge und Spieler (die Bank hat bereits geantwortet).
 */
import {
  type BefehlDaten,
  bp,
  type Entscheidung,
  effektivzinsBp,
  type Hebel,
  hebel,
  type Kreditantrag,
  type MonthIndex,
  pw,
  type Spielstand,
  type UnterlagenId,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';
import { bankName } from './ansicht.ts';
import { auflageText, ERGEBNIS_TEXT, GRUND_KOPF, grundSatz, hebelText, KEIN_HEBEL_TEXT } from './texte.ts';

export interface HebelZeile {
  art: Hebel['art'];
  text: string;
  /** Neuer Darlehensbetrag in vollen Euro, wenn der Hebel die Eckdaten der Anfrage ändert. */
  darlehenEuro?: number;
}

export interface AngebotsDaten {
  darlehenCent: number;
  sollzinsBp: number;
  effektivzinsBp: number;
  zinsbindungJahre: number;
  anfTilgungBp: number;
  rateCent: number;
  gueltigBis: MonthIndex;
  auflagen: string[];
}

export interface ErgebnisKarte {
  antragId: string;
  bankId: string;
  bankName: string;
  /** Der Kreditvermittler hat diese Bank gefragt (Z24). */
  ueberVermittler: boolean;
  typ: Entscheidung['typ'] | 'LAEUFT';
  status: Kreditantrag['status'];
  /** „Stadtsparkasse: Zusage“ als Überschrift der Karte. */
  titel: string;
  /** Der Hauptgrund als Satz mit Zahlen, immer das erste Element unter der Überschrift. */
  hauptgrund: string | null;
  /** Einleitung des Hauptgrunds je Ergebnisart („Hauptgrund“ nur bei Absagen). */
  grundKopf: string;
  weitereGruende: string[];
  fehlend: UnterlagenId[];
  angebot: AngebotsDaten | null;
  hebel: HebelZeile[];
  keinHebel: string | null;
  /** Annehmen nur bei ZUSAGE oder GEGENANGEBOT, solange gültig und nichts anderes angenommen ist. */
  annehmen: { text: string; daten: BefehlDaten } | null;
  /** Warum ein gültiges Angebot nicht mehr angenommen werden kann (Kaufpreis schon fällig oder Kauf beendet). */
  zuSpaet: string | null;
  antwortMonat: MonthIndex;
  antwortText: string;
  /** Die abgeschickte Anfrage, nur lesbar (laufende Anträge). */
  anfrage: { darlehenCent: number; zinsbindungJahre: number; anfTilgungBp: number };
}

export interface VergleichsZeile {
  merkmal: string;
  werte: string[];
  /** Spalte mit dem günstigsten Wert (nur bei Zins, Effektivzins und Rate), sonst null. */
  besteSpalte: number | null;
  unterschiedlich: boolean;
}

export interface EntscheidungAnsicht {
  dealId: string;
  karten: ErgebnisKarte[];
  vergleich: { spalten: string[]; zeilen: VergleichsZeile[] } | null;
  /** Alle Antworten sind Absagen: die Seite beginnt mit dem häufigsten Grund. */
  alleAbsagen: boolean;
  /** Alle Banken sagen ab und keine nennt einen Hebel: mit diesem Profil finanziert keine Bank (AK-S17-2). */
  keineBank: boolean;
  haeufigsterGrund: string | null;
  angenommen: string | null;
  /** Kaufpreis, mit dem die Banken beim Anfragen gerechnet haben (Einigung, letztes Gebot oder Angebotspreis damals). */
  kaufpreisCent: number | null;
}

function angebotAus(k: Kreditantrag, e: Entscheidung): AngebotsDaten | null {
  if (e.typ === 'ZUSAGE') {
    return {
      darlehenCent: e.darlehenCent,
      sollzinsBp: e.sollzinsBp,
      effektivzinsBp: effektivzinsBp(e.sollzinsBp),
      zinsbindungJahre: e.zinsbindungJahre,
      anfTilgungBp: e.anfTilgungBp,
      rateCent: e.rateCent,
      gueltigBis: e.gueltigBis,
      auflagen: e.auflagen.map(auflageText),
    };
  }
  if (e.typ === 'GEGENANGEBOT') {
    return {
      darlehenCent: e.maxDarlehenCent,
      sollzinsBp: e.sollzinsBp,
      effektivzinsBp: effektivzinsBp(e.sollzinsBp),
      zinsbindungJahre: k.eingabe.zinsbindungJahre,
      anfTilgungBp: k.eingabe.anfTilgungBp,
      rateCent: e.rateCent,
      gueltigBis: e.gueltigBis,
      auflagen: [],
    };
  }
  return null;
}

function hebelZeilen(s: Spielstand, k: Kreditantrag): Hebel[] {
  const bank = s.bank.banken[k.bankId];
  if (!bank) return [];
  const bauzins = bp(k.basiszinsBp - pw(`bank.basiszins.aufschlag.${k.eingabe.zinsbindungJahre}`));
  return hebel(k.eingabe, bank, { bauzins10Bp: bauzins }, s.uhr.monat);
}

function karte(s: Spielstand, k: Kreditantrag, angenommen: string | null): ErgebnisKarte {
  const e = k.entscheidung;
  const typ = e?.typ ?? 'LAEUFT';
  const name = bankName(k.bankId);
  const gruende = e && 'gruende' in e ? e.gruende : [];
  const saetze = gruende.map(grundSatz);
  const angebot = e ? angebotAus(k, e) : null;
  // Beim Gegenangebot ist „Darlehen senken“ das Angebot selbst: es bleiben die Wege zum vollen Wunschdarlehen.
  const hebelListe =
    e && (e.typ === 'ABSAGE' || e.typ === 'GEGENANGEBOT')
      ? hebelZeilen(s, k).filter((h) => !(e.typ === 'GEGENANGEBOT' && h.art === 'DARLEHEN_SENKEN'))
      : [];
  const deal = s.deals[k.dealId];
  const faellig = deal?.termine.kaufpreisFaellig;
  const zuSpaet =
    !deal || deal.status === 'BESTAND' || deal.status === 'VERLOREN' || deal.status === 'ABGELEHNT'
      ? 'Der Kauf ist abgeschlossen, das Angebot brauchst du nicht mehr.'
      : deal.unter === 'BEZAHLT' || (faellig !== undefined && faellig < s.uhr.monat)
        ? 'Der Kaufpreis war schon fällig. Ein Darlehen wird nur im Monat der Fälligkeit ausgezahlt, du kannst das Angebot nur noch ablehnen.'
        : null;
  const gueltig =
    angebot !== null && angebot.gueltigBis >= s.uhr.monat && k.status === 'BEANTWORTET' && zuSpaet === null;
  const knopfZins = angebot ? formatProzentAusBp(angebot.sollzinsBp, 2) : '';
  return {
    antragId: k.id,
    bankId: k.bankId,
    bankName: name,
    ueberVermittler: k.ueber === 'VERMITTLER',
    typ,
    status: k.status,
    titel: `${name}: ${ERGEBNIS_TEXT[typ]}`,
    hauptgrund: saetze[0] ?? null,
    grundKopf: GRUND_KOPF[typ],
    weitereGruende: saetze.slice(1),
    fehlend: e?.typ === 'RUECKFRAGE' ? e.fehlend : [],
    angebot,
    hebel: hebelListe.map((h) => ({
      art: h.art,
      text: hebelText(h),
      ...(h.art === 'DARLEHEN_SENKEN'
        ? { darlehenEuro: Math.max(1, Math.round((k.eingabe.darlehenWunschCent - h.betragCent) / 100)) }
        : h.art === 'DARLEHEN_ERHOEHEN'
          ? { darlehenEuro: Math.round((k.eingabe.darlehenWunschCent + h.betragCent) / 100) }
          : {}),
    })),
    keinHebel:
      e && (e.typ === 'ABSAGE' || e.typ === 'GEGENANGEBOT') && hebelListe.length === 0
        ? KEIN_HEBEL_TEXT
        : null,
    annehmen:
      gueltig && angebot && angenommen === null
        ? {
            text: `Angebot der ${name} annehmen: ${knopfZins} für ${angebot.zinsbindungJahre} Jahre`,
            daten: { typ: 'kreditangebotAnnehmen', antragId: k.id },
          }
        : null,
    zuSpaet: angebot !== null && k.status === 'BEANTWORTET' ? zuSpaet : null,
    antwortMonat: k.antwortMonat,
    anfrage: {
      darlehenCent: k.eingabe.darlehenWunschCent,
      zinsbindungJahre: k.eingabe.zinsbindungJahre,
      anfTilgungBp: k.eingabe.anfTilgungBp,
    },
    antwortText:
      typ === 'LAEUFT'
        ? `Bank prüft, Antwort erwartet im ${monatLang(k.antwortMonat)}.`
        : `Antwort im ${monatLang(k.antwortMonat)}.`,
  };
}

function vergleich(karten: ErgebnisKarte[]): EntscheidungAnsicht['vergleich'] {
  const mitAngebot = karten.filter((x) => x.angebot !== null);
  if (mitAngebot.length === 0) return null;
  const a = (x: ErgebnisKarte) => x.angebot as AngebotsDaten;
  const zeile = (
    merkmal: string,
    wert: (x: ErgebnisKarte) => string,
    beste: ((x: ErgebnisKarte) => number) | null = null,
  ): VergleichsZeile => {
    const werte = mitAngebot.map(wert);
    let besteSpalte: number | null = null;
    if (beste && mitAngebot.length > 1) {
      const zahlen = mitAngebot.map(beste);
      const min = Math.min(...zahlen);
      if (zahlen.some((n) => n !== min)) besteSpalte = zahlen.indexOf(min);
    }
    return { merkmal, werte, besteSpalte, unterschiedlich: new Set(werte).size > 1 };
  };
  return {
    spalten: mitAngebot.map((x) => x.bankName),
    zeilen: [
      ...(mitAngebot.some((x) => x.ueberVermittler)
        ? [zeile('Weg', (x) => (x.ueberVermittler ? 'über den Vermittler' : 'selbst angefragt'))]
        : []),
      zeile('Art', (x) => ERGEBNIS_TEXT[x.typ]),
      zeile('Darlehen', (x) => euro(a(x).darlehenCent, true)),
      zeile(
        'Sollzins',
        (x) => formatProzentAusBp(a(x).sollzinsBp, 2),
        (x) => a(x).sollzinsBp,
      ),
      zeile(
        'Effektivzins (Näherung)',
        (x) => formatProzentAusBp(a(x).effektivzinsBp, 2),
        (x) => a(x).effektivzinsBp,
      ),
      zeile('Zinsbindung', (x) => `${a(x).zinsbindungJahre} Jahre`),
      zeile(
        'Rate im Monat',
        (x) => euro(a(x).rateCent),
        (x) => a(x).rateCent,
      ),
      zeile('Anfängliche Tilgung', (x) => formatProzentAusBp(a(x).anfTilgungBp, 2)),
      zeile('Auflagen', (x) => (a(x).auflagen.length > 0 ? a(x).auflagen.join(' ') : 'keine')),
      zeile('Gültig bis', (x) => monatLang(a(x).gueltigBis)),
    ],
  };
}

const REIHENFOLGE: Readonly<Record<ErgebnisKarte['typ'], number>> = {
  ZUSAGE: 0,
  GEGENANGEBOT: 1,
  RUECKFRAGE: 2,
  ABSAGE: 3,
  LAEUFT: 4,
};

export function entscheidungAnsicht(s: Spielstand, dealId: string): EntscheidungAnsicht {
  const antraege = Object.keys(s.bank.antraege)
    .sort()
    .map((id) => s.bank.antraege[id] as Kreditantrag)
    .filter((k) => k.dealId === dealId);
  const angenommenAntrag = antraege.find((k) => k.status === 'ANGENOMMEN');
  // Das Wichtigste zuerst, auch auf dem Handy (AK-S17-1): Zusage, Gegenangebot, Rückfrage, Absage, dann „Bank prüft“.
  const karten = antraege
    .map((k) => karte(s, k, angenommenAntrag?.id ?? null))
    .sort((p, q) => REIHENFOLGE[p.typ] - REIHENFOLGE[q.typ]);
  const beantwortet = karten.filter((x) => x.typ !== 'LAEUFT' && x.typ !== 'RUECKFRAGE');
  const alleAbsagen =
    beantwortet.length > 0 &&
    beantwortet.every((x) => x.typ === 'ABSAGE') &&
    beantwortet.length === karten.length;
  const zaehler = new Map<string, number>();
  for (const x of beantwortet)
    if (x.hauptgrund) zaehler.set(x.hauptgrund, (zaehler.get(x.hauptgrund) ?? 0) + 1);
  const haeufigster = [...zaehler.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
  return {
    dealId,
    karten,
    vergleich: vergleich(karten),
    alleAbsagen,
    keineBank: alleAbsagen && karten.every((x) => x.hebel.length === 0),
    haeufigsterGrund: alleAbsagen ? haeufigster : null,
    angenommen: angenommenAntrag?.id ?? null,
    kaufpreisCent: antraege[0]?.eingabe.objekt.kaufpreisCent ?? null,
  };
}
