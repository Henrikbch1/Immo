/**
 * Ansicht der Finanzierungsanfrage S-17 (Z7 T7, INV-09): rechnet nur mit dem, was du über das Objekt weißt
 * (Kaufpreis als Marktwert-Annahme, beste Mietschätzung, Hausgeld-Annahme), nie mit `wahr`. Die Bank kennt später mehr.
 */
import {
  type AntragEingabe,
  abgeleitet,
  aktuellerBauzins,
  antragEingabe,
  type Bank,
  type Bankrechnung,
  bankAnsatz,
  bankrechnung,
  basiszins,
  besteSchaetzung,
  bp,
  type Cents,
  cents,
  eigeneBanken,
  eingabe,
  gueltigeBestaetigungen,
  type Kennzahl,
  konditionen,
  type MonthIndex,
  OBJEKT_UNTERLAGEN,
  offenerAntrag,
  PERSOENLICHE_UNTERLAGEN,
  plusMonate,
  profilMitte,
  pw,
  type Spielstand,
  spielerSicht,
  type UnterlagenId,
  vermittlerBanken,
  type Welt,
  type Wunsch,
} from '@immo/sim-core';
import { parseDeZahl } from '@immo/ui';
import { z } from 'zod';
import { euro } from '../../spiel/texte.ts';
import { vorbelegungAusSicht } from '../kalkulator/vorbelegung.ts';

import { bankName } from './bankNamen.ts';
import { MAX_DARLEHEN_EURO } from './suche.ts';

export { BANK_NAME, bankName } from './bankNamen.ts';
export { type AnfrageSuche, anfrageSucheAus, type SchrittNr } from './suche.ts';

export const SCHRITTE = [
  { nr: 1, titel: 'Eckdaten' },
  { nr: 2, titel: 'Haushaltsrechnung' },
  { nr: 3, titel: 'Unterlagen' },
  { nr: 4, titel: 'Banken wählen' },
] as const;
export interface AnfrageFormular {
  darlehen: string;
  zinsbindung: '5' | '10' | '15' | '20';
  tilgung: string;
}

const MIN_TILGUNG_PROZENT = 0.5;
const MAX_TILGUNG_PROZENT = 10;

/** Prüfung der Eckdaten (zod). Fehlertexte stehen am Feld und sagen, was zu tun ist. */
export const formularSchema = z.object({
  darlehen: z
    .string()
    .refine((v) => parseDeZahl(v) !== null, 'Bitte einen Betrag eingeben, z. B. 150.000.')
    .refine((v) => (parseDeZahl(v) ?? 0) >= 1, 'Das Darlehen muss größer als 0 € sein.')
    .refine((v) => (parseDeZahl(v) ?? 0) <= MAX_DARLEHEN_EURO, 'Dieser Betrag ist zu hoch für das Spiel.'),
  zinsbindung: z.enum(['5', '10', '15', '20'], { error: 'Wähle 5, 10, 15 oder 20 Jahre.' }),
  tilgung: z
    .string()
    .refine((v) => parseDeZahl(v) !== null, 'Bitte einen Prozentwert eingeben, z. B. 2.')
    .refine(
      (v) => (parseDeZahl(v) ?? 0) >= MIN_TILGUNG_PROZENT && (parseDeZahl(v) ?? 0) <= MAX_TILGUNG_PROZENT,
      'Die anfängliche Tilgung liegt zwischen 0,5 und 10 Prozent.',
    ),
});

export function wunschAusFormular(f: AnfrageFormular): Wunsch | null {
  if (!formularSchema.safeParse(f).success) return null;
  return {
    darlehenCent: cents(Math.round((parseDeZahl(f.darlehen) ?? 0) * 100)),
    zinsbindungJahre: Number(f.zinsbindung) as Wunsch['zinsbindungJahre'],
    anfTilgungBp: bp(Math.round((parseDeZahl(f.tilgung) ?? 0) * 100)),
  };
}

function kaufpreisVon(s: Spielstand, dealId: string): Cents {
  const d = s.deals[dealId];
  if (!d) return cents(0);
  const a = s.angebote[d.angebotId];
  return cents(d.einigungCent ?? d.gebote.at(-1)?.preisCent ?? a?.preisCent ?? 0);
}

/** Startwerte: Darlehen = Kaufpreis abzüglich der Eigenkapitalquote einer typischen Bank, gerundet auf volle 1.000 €. */
export function standardFormular(s: Spielstand, dealId: string): AnfrageFormular {
  const preis = kaufpreisVon(s, dealId);
  const quote = profilMitte(s.einstellungen.bankProfil).ekQuoteWunschBp;
  const darlehenEuro = Math.floor(((preis / 100) * (10_000 - quote)) / 10_000 / 1000) * 1000;
  return {
    darlehen: Math.max(darlehenEuro, 0).toLocaleString('de-DE'),
    zinsbindung: '10',
    tilgung: '2',
  };
}

/** Zeitbedarf in Worten: „1 Monat“, „2 Monate“ oder „1 bis 2 Monate“. */
export function monateText(min: number, max: number = min): string {
  const einheit = max === 1 ? 'Monat' : 'Monate';
  return min === max ? `${min}\u00a0${einheit}` : `${min} bis ${max}\u00a0${einheit}`;
}

export interface UnterlageZeile {
  id: UnterlagenId;
  persoenlich: boolean;
  status: 'VORHANDEN' | 'FEHLT' | 'AUS_PRUEFUNG';
  hinweis: string;
}

export const UNTERLAGEN_TEXT: Readonly<Record<UnterlagenId, string>> = {
  SELBSTAUSKUNFT: 'Selbstauskunft',
  GEHALTSNACHWEISE: 'Gehaltsnachweise der letzten drei Monate',
  ARBEITSVERTRAG: 'Arbeitsvertrag',
  STEUERBESCHEIDE: 'Steuerbescheide der letzten Jahre',
  KONTOAUSZUEGE: 'Kontoauszüge',
  EK_NACHWEIS: 'Eigenkapitalnachweis',
  EXPOSE: 'Exposé',
  GRUNDBUCHAUSZUG: 'Grundbuchauszug',
  MIETVERTRAG: 'Mietvertrag',
  WEG_PROTOKOLLE: 'WEG-Protokolle',
};

export interface BankKarte {
  id: string;
  name: string;
  profilHinweise: string[];
  antwortZwischen: [MonthIndex, MonthIndex];
  /** Zu diesem Kauf läuft hier schon ein Antrag, eine zweite Anfrage geht erst nach der Entscheidung. */
  offen: boolean;
  /** Was deine gültige Finanzierungsbestätigung dieser Bank für das gewünschte Darlehen bedeutet; null ohne Bestätigung. */
  bestaetigung: string | null;
}

/** Kreditvermittler (Z24): fragt auf einen Schlag weitere Banken, die du selbst nicht erreichst. */
export interface VermittlerKarte {
  anzahl: number;
  antwortZwischen: [MonthIndex, MonthIndex];
  offen: boolean;
}

/** Hinweise zum Profil der Bank in Worten, ohne die genauen Schwellen zu verraten. */
export function profilHinweise(b: Bank, alle: readonly Bank[] = [b]): string[] {
  const h: string[] = [
    b.typ === 'DIREKT_HYPO'
      ? 'Direkt- und Hypothekenbank, rechnet nüchterner'
      : 'Regionale Bank mit Ortskenntnis',
  ];
  if (b.werte.knkFinanzierbarBisCent === 0) h.push('Finanziert Kaufnebenkosten selten');
  if (b.werte.verlangtUnbefristet) h.push('Verlangt ein unbefristetes Arbeitsverhältnis');
  if (b.werte.vollfinanzierungNurTopBonitaet) h.push('Vollfinanzierung nur bei sehr guter Bonität');
  // Unterschiede zwischen den Banken: nur, wo sich die Werte wirklich unterscheiden, und nur als Vergleich.
  const vergleiche: Array<[(w: Bank['werte']) => number, string, string]> = [
    [(w) => w.stresszinsBp, 'Rechnet mit dem höchsten Prüfzins', 'Rechnet mit dem niedrigsten Prüfzins'],
    [(w) => w.ekQuoteWunschBp, 'Wünscht am meisten Eigenkapital', 'Kommt mit dem wenigsten Eigenkapital aus'],
    [
      (w) => w.minPufferCent,
      'Verlangt nach dem Kauf das meiste Geld auf dem Konto',
      'Verlangt nach dem Kauf das wenigste Geld auf dem Konto',
    ],
  ];
  for (const [wert, hoch, tief] of vergleiche) {
    const alleWerte = alle.map((x) => wert(x.werte));
    const mein = wert(b.werte);
    if (Math.max(...alleWerte) === Math.min(...alleWerte)) continue;
    if (mein === Math.max(...alleWerte)) h.push(hoch);
    else if (mein === Math.min(...alleWerte)) h.push(tief);
  }
  return h;
}

export interface Zeile {
  zeile: string;
  deine: Kennzahl;
  bank: Kennzahl;
}

export interface AnfrageAnsicht {
  wunsch: Wunsch | null;
  eckdaten: {
    darlehen: Kennzahl | null;
    ek: Kennzahl | null;
    ekQuote: Kennzahl | null;
    beleihungsauslauf: Kennzahl | null;
    /**
     * Sollzins ungefähr: Spanne über die Banken nach ihrer eigenen Formel (Basiszins der Bindung plus Aufschläge für
     * Beleihungsauslauf und Vollfinanzierung), Beleihungsauslauf wie oben geschätzt. Dazu die Monatsrate dazu.
     */
    zins: { vonBp: number; bisBp: number; rateVonCent: number; rateBisCent: number } | null;
  };
  /** „Deine Rechnung“ gegen „So rechnet eine typische Bank“, Zeile für Zeile. */
  haushalt: Zeile[];
  /** Alle Kennzahlen beider Rechnungen für die Erklär-Karte. */
  erklaerung: { deine: Record<string, Kennzahl>; bank: Record<string, Kennzahl> };
  unterlagen: UnterlageZeile[];
  /** Unterlagen, die du der Bank gibst: deine gewählten und die Objektunterlagen, die dir vorliegen. */
  vorhanden: UnterlagenId[];
  banken: BankKarte[];
  vermittler: VermittlerKarte;
  /** Früheste und späteste Antwort über die gewählten Banken (alle, wenn keine gewählt ist). */
  antwortZwischen: [MonthIndex, MonthIndex];
}

function alleKennzahlen(r: Bankrechnung): Record<string, Kennzahl> {
  const { zwischen, ...rest } = r;
  const alle: Record<string, Kennzahl> = { ...zwischen };
  for (const k of Object.values(rest)) alle[k.schluessel] = k;
  return alle;
}

function eingabeKennzahl(schluessel: string, name: string, cent: number): Kennzahl {
  return abgeleitet({
    schluessel,
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe(name, cent, 'EUR', '+')],
  });
}

/** Rechenansatz „deine Rechnung“: volle Miete, deine Lebenshaltung, dein Zins plus Tilgung, keine Rahmen. */
export function deinAnsatz(sollzinsBp: number) {
  return {
    bwFaktorBp: bp(10_000),
    mietBasis: 'JNKM' as const,
    mietAnrechnungBp: bp(10_000),
    mietAnrechnungOhneVertragBp: bp(10_000),
    stresszinsBp: bp(sollzinsBp),
    stressModus: 'STRESSZINS_PLUS_TILGUNG' as const,
    lebenshaltungPauschaleCent: cents(0),
    rahmenBelastungBp: bp(0),
  };
}

/** Ungefährer Sollzins und Rate je Bank (ohne Bewertung über Marktwert, die erst die Bank kennt). */
function zinsSpanne(
  s: Spielstand,
  e: AntragEingabe,
  wunsch: Wunsch,
  beleihungsauslaufBp: number,
): AnfrageAnsicht['eckdaten']['zins'] {
  const banken = eigeneBanken(s);
  if (banken.length === 0) return null;
  const basisBp = basiszins(aktuellerBauzins(s), wunsch.zinsbindungJahre);
  const kp = e.objekt.kaufpreisCent;
  const saetze = banken.map(
    (b) =>
      konditionen({
        basisBp,
        beleihungsauslaufBp,
        ueberMarktwert: false,
        vollfinanzierung: (kp - wunsch.darlehenCent) * 10_000 < b.werte.ekQuoteWunschBp * kp,
      }).sollzinsBp,
  );
  const vonBp = Math.min(...saetze);
  const bisBp = Math.max(...saetze);
  const rate = (zinsBp: number) =>
    Math.round((wunsch.darlehenCent * (zinsBp + wunsch.anfTilgungBp)) / 120_000);
  return { vonBp, bisBp, rateVonCent: rate(vonBp), rateBisCent: rate(bisBp) };
}

/** Antrag aus deinem Wissen über das Objekt; null ohne Welt oder ohne Kauf. */
export function eingabeAusWissen(
  s: Spielstand,
  dealId: string,
  wunsch: Wunsch,
  unterlagen: readonly UnterlagenId[],
  welt: Welt | null,
): AntragEingabe | null {
  const d = s.deals[dealId];
  if (!d) return null;
  const sicht = spielerSicht(s, d.angebotId);
  const region = welt?.regionen.find((r) => r.id === sicht.regionId);
  const vor = vorbelegungAusSicht(sicht, region);
  const miete = besteSchaetzung(sicht, 'IST_MIETE')?.wert ?? sicht.expose.istMieteCent;
  const hausgeld = Math.round((parseDeZahl(vor.eingabe.hausgeld) ?? 0) * 100);
  return antragEingabe(s, dealId, wunsch, unterlagen, welt, {
    marktwertCent: kaufpreisVon(s, dealId),
    nkmIstMonatCent: cents(miete),
    kalteBkMonatCent: cents(Math.round((hausgeld * pw('weg.umlagequote')) / 10_000)),
  });
}

function briefHinweis(bisCent: number, wunschCent: number | null): string {
  const bis = euro(bisCent, true);
  if (wunschCent === null || wunschCent <= bisCent)
    return `Hat dir bis ${bis} Darlehen bestätigt und kennt deine Unterlagen. Deshalb antwortet sie so schnell, wie sie kann.`;
  return `Hat dir nur bis ${bis} Darlehen bestätigt, dein Wunsch liegt ${euro(wunschCent - bisCent, true)} darüber. Anfragen kannst du trotzdem.`;
}

function minMax(werte: readonly MonthIndex[]): [MonthIndex, MonthIndex] {
  const sortiert = [...werte].sort((a, b) => a - b);
  return [sortiert[0] as MonthIndex, sortiert[sortiert.length - 1] as MonthIndex];
}

export function anfrageAnsicht(
  s: Spielstand,
  dealId: string,
  formular: AnfrageFormular,
  gewaehlteUnterlagen: readonly UnterlagenId[],
  gewaehlteBanken: readonly string[],
  welt: Welt | null,
  mitVermittler = false,
): AnfrageAnsicht {
  const wunsch = wunschAusFormular(formular);
  const d = s.deals[dealId];
  const sicht = d ? spielerSicht(s, d.angebotId) : null;
  const objektDa = (sicht?.erledigt ?? []).some((e) => e.art === 'UNTERLAGEN' && e.ergebnis === 'FERTIG');
  const laeuft = (sicht?.laufend ?? []).some((l) => l.art === 'UNTERLAGEN');
  const unterlagen: UnterlageZeile[] = [
    ...PERSOENLICHE_UNTERLAGEN.map(
      (id): UnterlageZeile => ({
        id,
        persoenlich: true,
        status: gewaehlteUnterlagen.includes(id) ? 'VORHANDEN' : 'FEHLT',
        hinweis: gewaehlteUnterlagen.includes(id)
          ? 'Haken setzen, wenn du die Unterlage zur Hand hast.'
          : `Fehlt: Die Bank fragt nach, die Antwort verzögert sich um etwa ${monateText(pw('bank.rueckfrage.verzugMonate'))}.`,
      }),
    ),
    ...OBJEKT_UNTERLAGEN.map((id): UnterlageZeile => {
      const da = id === 'EXPOSE' || objektDa;
      return {
        id,
        persoenlich: false,
        status: da ? 'VORHANDEN' : laeuft ? 'AUS_PRUEFUNG' : 'FEHLT',
        hinweis: da
          ? 'Liegt dir vor.'
          : laeuft
            ? 'Deine Anforderung läuft, das Ergebnis kommt in den Posteingang.'
            : `Fordere die Objektunterlagen im Exposé an, das dauert ${monateText(pw('acq.dauer.unterlagen.min'), pw('acq.dauer.unterlagen.max'))}. Sonst fragt die Bank nach.`,
      };
    }),
  ];
  const vorhanden = unterlagen.filter((u) => u.status === 'VORHANDEN').map((u) => u.id);

  const alleBanken = eigeneBanken(s);
  const gueltige = gueltigeBestaetigungen(s, welt);
  const zwischen = (von: number, bis: number): [MonthIndex, MonthIndex] => [
    plusMonate(s.uhr.monat, von),
    plusMonate(s.uhr.monat, bis),
  ];
  const banken = alleBanken.map((b): BankKarte => {
    const brief = gueltige.find((x) => x.bankId === b.id);
    const [von, bis] = b.werte.bearbeitungMonate;
    return {
      id: b.id,
      name: bankName(b.id),
      profilHinweise: profilHinweise(b, alleBanken),
      antwortZwischen: zwischen(von, brief ? von : bis),
      offen: offenerAntrag(s, dealId, b.id) !== undefined,
      bestaetigung: brief
        ? briefHinweis(brief.ergebnis.hoechstDarlehenCent, wunsch?.darlehenCent ?? null)
        : null,
    };
  });
  const ueberVermittler = Object.values(vermittlerBanken(s.meta.seed, s.einstellungen.bankProfil));
  const vermittler: VermittlerKarte = {
    anzahl: ueberVermittler.length,
    antwortZwischen: zwischen(
      Math.min(...ueberVermittler.map((b) => b.werte.bearbeitungMonate[0])),
      Math.max(...ueberVermittler.map((b) => b.werte.bearbeitungMonate[1])),
    ),
    offen: ueberVermittler.some((b) => offenerAntrag(s, dealId, b.id) !== undefined),
  };
  const gewaehlt = [
    ...banken.filter((b) => gewaehlteBanken.includes(b.id)),
    ...(mitVermittler ? [vermittler] : []),
  ];
  const basis = gewaehlt.length > 0 ? gewaehlt : banken;
  const [frueh] = minMax(basis.map((b) => b.antwortZwischen[0]));
  const [, spaet] = minMax(basis.map((b) => b.antwortZwischen[1]));
  const antwortZwischen: [MonthIndex, MonthIndex] = [frueh, spaet];

  const leer: AnfrageAnsicht = {
    wunsch,
    eckdaten: { darlehen: null, ek: null, ekQuote: null, beleihungsauslauf: null, zins: null },
    haushalt: [],
    erklaerung: { deine: {}, bank: {} },
    unterlagen,
    vorhanden,
    banken,
    vermittler,
    antwortZwischen,
  };
  if (!wunsch) return leer;
  const e = eingabeAusWissen(s, dealId, wunsch, vorhanden, welt);
  if (!e) return leer;

  const profil = s.einstellungen.bankProfil;
  const bank = bankrechnung(e, bankAnsatz(profilMitte(profil), e.person.personen, profil));
  const deine = bankrechnung(e, deinAnsatz(basiszins(aktuellerBauzins(s), wunsch.zinsbindungJahre)));
  return {
    ...leer,
    eckdaten: {
      darlehen: eingabeKennzahl('eingabe.darlehen', 'darlehen', wunsch.darlehenCent),
      ek: eingabeKennzahl('eingabe.ekEinsatz', 'ekEinsatz', e.ekEinsatzCent),
      ekQuote: bank.ekQuote,
      beleihungsauslauf: bank.beleihungsauslauf,
      zins: zinsSpanne(s, e, wunsch, bank.beleihungsauslauf.wert),
    },
    haushalt: [
      { zeile: 'Einnahmen', deine: deine.einnahmen, bank: bank.einnahmen },
      { zeile: 'Ausgaben', deine: deine.ausgaben, bank: bank.ausgaben },
      { zeile: 'Kapitaldienst', deine: deine.kapitaldienstStress, bank: bank.kapitaldienstStress },
      { zeile: 'Überschuss', deine: deine.ueberschuss, bank: bank.ueberschuss },
    ],
    erklaerung: { deine: alleKennzahlen(deine), bank: alleKennzahlen(bank) },
  };
}
