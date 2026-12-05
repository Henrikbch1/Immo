/**
 * Skript des Onboarding-Szenarios K2 (03 §3.8.1): dreizehn Schritte, jeder mit einem Ziel, das sich aus dem Spielstand
 * (und dem Fortschritt der Musterprüfung) ablesen lässt. Das Skript steuert nichts: Navigation und Regeln bleiben
 * unverändert (AK-K2-3). Es sagt nur, wo die Spielerin gerade steht und welcher Hinweis zum Bildschirm passt.
 */
import { aktiveAngebotIds, offeneEntscheidungen, type Spielstand } from '@immo/sim-core';

/** Bildschirme mit Hinweis (Schlüssel aus dem Pfad, siehe `ansicht.ts`). */
export type Bildschirm =
  | 'start'
  | 'cockpit'
  | 'posteingang'
  | 'markt'
  | 'muster'
  | 'finanzierung'
  | 'kauf'
  | 'bestand'
  | 'bericht';

export interface Fortschritt {
  /** Abgeschlossene Musterprüfungen: 1 Muster, 2 Fading, 3 allein. */
  muster: readonly (1 | 2 | 3)[];
}

export interface SkriptSchritt {
  nr: number;
  titel: string;
  screen: Bildschirm;
  ziel: (s: Spielstand, f: Fortschritt) => boolean;
  coachmark?: { anker: string; text: string };
}

const hatGelesen = (s: Spielstand) => Object.values(s.posteingang).some((n) => n.gelesen);

export const SKRIPT: readonly SkriptSchritt[] = [
  { nr: 0, titel: 'Rahmen verstehen', screen: 'start', ziel: () => true },
  { nr: 1, titel: 'Startprofil gewählt', screen: 'start', ziel: () => true },
  {
    nr: 2,
    titel: 'Erster Blick ins Cockpit',
    screen: 'cockpit',
    ziel: (s) => hatGelesen(s),
    coachmark: {
      anker: 'posteingang',
      text: 'Hier landet alles, was auf dich wartet. Öffne den Posteingang und lies die erste Nachricht.',
    },
  },
  {
    nr: 3,
    titel: 'Die erste Nachricht lesen',
    screen: 'posteingang',
    ziel: (s) => s.uhr.monat > s.meta.startMonat,
    coachmark: {
      anker: 'weiter',
      text: 'Wenn nichts mehr offen ist, lässt du mit „Weiter“ einen Monat vergehen.',
    },
  },
  {
    nr: 4,
    titel: 'Weiter: die ersten Angebote erscheinen',
    screen: 'cockpit',
    ziel: (s) => Object.keys(s.regionen).some((r) => aktiveAngebotIds(s, r).length >= 1),
    coachmark: {
      anker: 'weiter',
      text: 'Mit „Weiter“ rechnet das Spiel einen Monat. Nach ein, zwei Monaten stehen Angebote im Markt.',
    },
  },
  {
    nr: 5,
    titel: 'Angebot 1: Musterprüfung',
    screen: 'markt',
    ziel: (_s, f) => f.muster.includes(1),
    coachmark: {
      anker: 'angebote',
      text: 'Öffne das erste Angebot und starte die Musterprüfung. Sie rechnet es in fünf Schritten mit seinen echten Werten durch.',
    },
  },
  { nr: 6, titel: 'Angebot 2: selbst prüfen', screen: 'muster', ziel: (_s, f) => f.muster.includes(2) },
  { nr: 7, titel: 'Angebot 3: allein prüfen', screen: 'muster', ziel: (_s, f) => f.muster.includes(3) },
  {
    nr: 8,
    titel: 'Finanzierung anfragen',
    screen: 'finanzierung',
    ziel: (s) => Object.keys(s.bank.antraege).length > 0,
  },
  { nr: 9, titel: 'Bieten und kaufen', screen: 'kauf', ziel: (s) => Object.keys(s.objekte).length > 0 },
  {
    nr: 10,
    titel: 'Erste Vermietung',
    screen: 'bestand',
    ziel: (s) => s.befehlslog.some((b) => b.typ === 'inserieren'),
    coachmark: {
      anker: 'einheiten',
      text: 'Steht eine Einheit leer, vermietest du sie hier: Inserat festlegen, Bewerber vergleichen, Vertrag schließen.',
    },
  },
  {
    nr: 11,
    titel: 'Zwölf Monate bewirtschaften',
    screen: 'bericht',
    ziel: (s) => s.uhr.monat >= s.meta.startMonat + 12 && Object.keys(s.objekte).length > 0,
    coachmark: {
      anker: 'bericht',
      text: 'Der Monatsbericht zeigt, was passiert ist. Tippe auf eine Zahl, dann erklärt das Spiel, woraus sie besteht.',
    },
  },
  {
    nr: 12,
    titel: 'Kauf-Review',
    screen: 'bestand',
    ziel: (s) => Object.values(s.review).some((r) => r.gesehen),
  },
];

/** Der erste Schritt, dessen Ziel noch nicht erreicht ist; `null`, wenn K2 durchlaufen ist. */
export function aktuellerSchritt(s: Spielstand, f: Fortschritt = { muster: [] }): SkriptSchritt | null {
  return SKRIPT.find((st) => !st.ziel(s, f)) ?? null;
}

/** Wartet das Spiel auf eine Entscheidung, hat sie Vorrang vor jedem Hinweis. */
export function hinweisErlaubt(s: Spielstand): boolean {
  return offeneEntscheidungen(s).length === 0;
}
