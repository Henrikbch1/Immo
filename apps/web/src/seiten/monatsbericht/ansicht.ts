/**
 * Reine Aufbereitung des Monatsberichts für die Seite (S-07): Kopfsatz, Wasserfallzeilen, Routine in höchstens
 * sieben Zeilen (AK-S07-2). Kein React, damit alles ohne Browser testbar ist. Die Zahlen kommen unverändert aus dem Kern.
 */
import type { BewegungsPosten, Monatsbericht, Spielstand, Termin, UrsacheRef, Vorgang } from '@immo/sim-core';
import type { WasserfallEingabe } from '../../komponenten/diagramme/skalen.ts';
import { einheitName, ortsname } from '../../spiel/namen.ts';
import {
  BUCHUNG_TEXT,
  euro,
  euroMitVorzeichen,
  monatKurz,
  monatLang,
  NACHRICHT_TEXTE,
} from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/ansicht.ts';
import {
  POSTEN_TEXT,
  ROUTINE_BUCHUNG_TEXT,
  ROUTINE_NACHRICHT_TEXT,
  TERMIN_TEXT,
  VORGANG_TYP_TEXT,
} from './texte.ts';

const NBSP = ' ';
export const MAX_ROUTINE_ZEILEN = 7;

/** Kopfsatz nach 03 S-07: „Dezember 2026: Deine Liquidität ist um 412 € auf 12.812 € gestiegen. …“ */
export function kopfsatz(b: Monatsbericht): string {
  const delta = b.kopf.delta.wert;
  const ende = b.kopf.ende.wert;
  const verlauf =
    delta === 0
      ? `Deine Liquidität ist unverändert bei ${euro(ende, true)}.`
      : `Deine Liquidität ist um ${euro(Math.abs(delta), true)} auf ${euro(ende, true)} ${delta > 0 ? 'gestiegen' : 'gesunken'}.`;
  const offen = b.kopf.offeneEntscheidungen;
  const folge =
    offen === 0
      ? ''
      : offen === 1
        ? ' 1 Ereignis braucht deine Entscheidung.'
        : ` ${offen} Ereignisse brauchen deine Entscheidung.`;
  return `${monatLang(b.monat)}: ${verlauf}${folge}`;
}

/** Zeilen des Wasserfalls: Anfang, alle Posten mit Bewegung, Ende. Posten ohne Betrag fehlen im Diagramm, nicht in der Tabelle. */
export function wasserfallZeilen(b: Monatsbericht): WasserfallEingabe[] {
  return [
    { schluessel: 'anfang', label: 'Anfang', art: 'summe', wertCent: b.kopf.anfang.wert },
    ...b.bewegung
      .filter((z) => z.wert.wert !== 0)
      .map((z) => ({
        schluessel: z.posten,
        label: POSTEN_TEXT[z.posten],
        art: 'delta' as const,
        wertCent: z.wert.wert,
      })),
    { schluessel: 'ende', label: 'Ende', art: 'summe', wertCent: b.kopf.ende.wert },
  ];
}

/** Zeilen der Tabelle: alle Posten, auch ohne Bewegung (Vollständigkeit statt Übersicht). */
export function tabellenZeilen(
  b: Monatsbericht,
): Array<{ posten: BewegungsPosten | 'ANFANG' | 'ENDE'; label: string; wertCent: number }> {
  return [
    { posten: 'ANFANG', label: 'Kontostand zu Monatsanfang', wertCent: b.kopf.anfang.wert },
    ...b.bewegung.map((z) => ({ posten: z.posten, label: POSTEN_TEXT[z.posten], wertCent: z.wert.wert })),
    { posten: 'ENDE', label: 'Kontostand zu Monatsende', wertCent: b.kopf.ende.wert },
  ];
}

/** Klartext zum Diagramm: größter Zufluss und größter Abfluss. */
export function diagrammBeschreibung(b: Monatsbericht): string {
  const mitWert = b.bewegung.filter((z) => z.wert.wert !== 0);
  const zu = [...mitWert].sort((x, y) => y.wert.wert - x.wert.wert)[0];
  const ab = [...mitWert].sort((x, y) => x.wert.wert - y.wert.wert)[0];
  const teile = [`Das Konto ging von ${euro(b.kopf.anfang.wert, true)} auf ${euro(b.kopf.ende.wert, true)}.`];
  if (zu && zu.wert.wert > 0)
    teile.push(`Größter Zugang: ${POSTEN_TEXT[zu.posten]} mit ${euroMitVorzeichen(zu.wert.wert, true)}.`);
  if (ab && ab.wert.wert < 0)
    teile.push(`Größter Abgang: ${POSTEN_TEXT[ab.posten]} mit ${euroMitVorzeichen(ab.wert.wert, true)}.`);
  return teile.join(' ');
}

/** Routine in höchstens `MAX_ROUTINE_ZEILEN` Zeilen: Buchungen zuerst, dann Nachrichten nach Code. */
export function routineZeilen(b: Monatsbericht): string[] {
  const zeilen: string[] = [];
  for (const r of b.routineBuchungen) {
    const f = ROUTINE_BUCHUNG_TEXT[r.art];
    zeilen.push(f ? f(r.anzahl) : `${r.anzahl}${NBSP}${BUCHUNG_TEXT[r.art]}`);
  }
  for (const r of b.routine) {
    const titel = ROUTINE_NACHRICHT_TEXT[r.code];
    zeilen.push(r.anzahl === 1 ? titel : `${titel} (${r.anzahl}${NBSP}Meldungen)`);
  }
  if (zeilen.length <= MAX_ROUTINE_ZEILEN) return zeilen;
  const rest = zeilen.length - (MAX_ROUTINE_ZEILEN - 1);
  return [...zeilen.slice(0, MAX_ROUTINE_ZEILEN - 1), `${rest}${NBSP}weitere Routinemeldungen`];
}

/** Ursache einer Veränderung als Satzteil. */
export function ursacheText(u: UrsacheRef, s: Spielstand): string {
  if (u.typ === 'BUCHUNG') {
    return u.anzahl === 0
      ? 'keine einzelne Buchung'
      : `${BUCHUNG_TEXT[u.art]} (${u.anzahl}${NBSP}Buchung${u.anzahl === 1 ? '' : 'en'})`;
  }
  const n = s.posteingang[u.id];
  return n ? NACHRICHT_TEXTE[n.code].titel(n) : 'Nachricht';
}

/** Termin als Zeile: „Mär. 2027: Notartermin bis“. */
export function terminText(t: Termin): string {
  return `${monatKurz(t.monat)}: ${TERMIN_TEXT[t.code]}`;
}

/** Vorgang mit dem, worum es geht: Ort des Kaufs, Bank der Anfrage, Name der Einheit (keine internen Kennungen). */
export function vorgangTitel(s: Spielstand, v: Vorgang): string {
  const typ = VORGANG_TYP_TEXT[v.typ];
  if (v.typ === 'VERMIETUNG') return `${typ}, ${einheitName(s, v.id)}`;
  if (v.typ === 'KREDIT') {
    const bank = s.bank.antraege[v.id]?.bankId;
    return bank ? `${typ}, ${bankName(bank)}` : typ;
  }
  const region = s.angebote[s.deals[v.id]?.angebotId ?? '']?.regionId;
  return region ? `${typ} in ${ortsname(region)}` : typ;
}
