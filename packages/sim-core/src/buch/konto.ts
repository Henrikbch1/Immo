/**
 * Rechenweg des Kontostands (03 §3.1 O-01): Startkapital + Σ Gehalt − Σ Lebenshaltung − Σ Prüfkosten − Σ Kauf und Nebenkosten + Σ Darlehen − Σ Kapitaldienst und weitere Posten (Verkauf, Steuern, Krise, Korrekturen)
 * = Saldo.
 * Grundlage ist allein das Journal; der Wert ist damit immer gleich dem gebuchten Saldo.
 */

import { abgeleitet, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { ParameterId } from '../parameter/parameter.ts';
import type { BuchungsArt, Spielstand } from '../speichern/spielstand.ts';
import { STARTPROFILE } from '../spieler/startprofile.ts';
import type { BuchungsEingabe } from '../zeit/engine.ts';
import { BUCHUNGS_ARTEN } from './arten.ts';

/**
 * Bucht sofort im laufenden Monat (Befehle zwischen Monatsabschlüssen, z. B. Kosten einer Besichtigung); dieselbe
 * Eingabe wie `buche` der Engines. Saldo und Kontostand bleiben gleich (Invariante `konto-gleich-journal`).
 */
export function bucheSofort(stand: Spielstand, b: BuchungsEingabe): Spielstand {
  const saldo = stand.konten.giroCent + b.betragCent;
  return {
    ...stand,
    konten: { ...stand.konten, giroCent: saldo },
    journal: [...stand.journal, { ...b, monat: stand.uhr.monat, saldoNachCent: saldo }],
  };
}

/** Kontostand nach dem Monat `monat` (Standard: alle Buchungen) mit Herleitung aus dem Journal. */
export function kontoErklaerung(stand: Spielstand, monat?: MonthIndex): Kennzahl {
  const summen = Object.fromEntries(BUCHUNGS_ARTEN.map((a) => [a, 0])) as Record<BuchungsArt, number>;
  let lebenshaltungGebucht = false;
  let geschaetzt = false;
  for (const b of stand.journal) {
    if (monat !== undefined && b.monat > monat) continue;
    summen[b.art] += b.betragCent;
    if (b.art === 'LEBENSHALTUNG') {
      lebenshaltungGebucht = true;
      if (b.geschaetzt) geschaetzt = true;
    }
  }
  const lebenshaltung: Posten = eingabe('lebenshaltungSumme', -summen.LEBENSHALTUNG, 'EUR', '−');
  // Geschätzt, solange irgendein gebuchter Monat im Zeitraum die geschätzte Lebenshaltung nutzt (LR-51);
  // ohne gebuchten Monat zählt die aktuelle Einstellung des Spielers.
  if (geschaetzt || (!lebenshaltungGebucht && stand.spieler.lebenshaltungGeschaetzt)) {
    const id: ParameterId = STARTPROFILE[stand.meta.profilId].param.lebenshaltung;
    lebenshaltung.parameter = id;
  }
  const herleitung: Posten[] = [
    eingabe('startkapital', summen.START, 'EUR'),
    eingabe('gehaltSumme', summen.GEHALT, 'EUR'),
    lebenshaltung,
  ];
  const pruefkosten = summen.BESICHTIGUNG + summen.UNTERLAGEN + summen.GUTACHTER;
  if (pruefkosten !== 0) herleitung.push(eingabe('pruefkostenSumme', -pruefkosten, 'EUR', '−'));
  const kaufpreis = summen.KAUFPREIS;
  if (kaufpreis !== 0) herleitung.push(eingabe('kaufpreisSumme', -kaufpreis, 'EUR', '−'));
  const knk = summen.GREST + summen.NOTAR_GRUNDBUCH + summen.MAKLER_KAUF;
  if (knk !== 0) herleitung.push(eingabe('kaufnebenkostenSumme', -knk, 'EUR', '−'));
  if (summen.DARLEHEN_AUSZAHLUNG !== 0)
    herleitung.push(eingabe('darlehenAuszahlungSumme', summen.DARLEHEN_AUSZAHLUNG, 'EUR'));
  const kapitaldienst = summen.ZINS_DARLEHEN + summen.TILGUNG;
  if (kapitaldienst !== 0) herleitung.push(eingabe('kapitaldienstSumme', -kapitaldienst, 'EUR', '−'));
  const miete = summen.MIETE_KALT + summen.BK_VORAUSZAHLUNG + summen.NKA_SALDO;
  if (miete !== 0) herleitung.push(eingabe('mieteneingangSumme', miete, 'EUR'));
  const hausgeld =
    summen.HAUSGELD_UMLAGEF +
    summen.HAUSGELD_NICHT_UMLAGEF +
    summen.HAUSGELD_RUECKLAGE_ZUFUEHRUNG +
    summen.HAUSGELD_SPITZE +
    summen.GRUNDSTEUER +
    summen.SONDERUMLAGE;
  if (hausgeld !== 0) herleitung.push(eingabe('hausgeldSumme', -hausgeld, 'EUR', '−'));
  const vermietung =
    summen.VERMARKTUNG + summen.BEWERBERPRUEFUNG + summen.RECHTSKOSTEN_MIETER + summen.VERWALTER_HONORAR;
  if (vermietung !== 0) herleitung.push(eingabe('vermietungskostenSumme', -vermietung, 'EUR', '−'));
  const versicherung = summen.VERSICHERUNG_PRAEMIE + summen.VERSICHERUNG_LEISTUNG;
  if (versicherung !== 0)
    herleitung.push(
      eingabe('versicherungSumme', Math.abs(versicherung), 'EUR', versicherung < 0 ? '−' : '+'),
    );
  const instandhaltung = summen.INSTANDHALTUNG + summen.MODERNISIERUNG + summen.FOERDERZUSCHUSS;
  if (instandhaltung !== 0)
    herleitung.push(
      eingabe('instandhaltungSumme', Math.abs(instandhaltung), 'EUR', instandhaltung < 0 ? '−' : '+'),
    );
  // Posten, die in beide Richtungen gehen können, tragen ihr Vorzeichen als Operator.
  const mitVorzeichen = (schluessel: string, betragCent: number) => {
    if (betragCent !== 0)
      herleitung.push(eingabe(schluessel, Math.abs(betragCent), 'EUR', betragCent < 0 ? '−' : '+'));
  };
  mitVorzeichen('verkaufSumme', summen.VERKAUF_ERLOES + summen.VERKAUF_MAKLER + summen.VERKAUF_NOTAR);
  mitVorzeichen('gutachtenSumme', summen.GUTACHTEN);
  mitVorzeichen('netzwerkSumme', summen.NETZWERK);
  mitVorzeichen('umzugSumme', summen.UMZUG);
  mitVorzeichen('steuerSumme', summen.EST_BESCHEID);
  mitVorzeichen('steuerVerkaufSumme', summen.SPEK_STEUER);
  mitVorzeichen('nebenjobSumme', summen.NEBENJOB);
  mitVorzeichen('familiendarlehenSumme', summen.FAMILIENDARLEHEN + summen.FAMILIENDARLEHEN_RATE);
  mitVorzeichen('korrekturSumme', summen.KORREKTUR);
  return abgeleitet({
    schluessel: 'konto.giro',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    rundung: 'keine',
    herleitung,
    vereinfachungen: ['konto.ohneZinsen'],
  });
}

/** Anzahl gebuchter Monate bis einschließlich `monat` (für die Anzeige „n Monate“). */
export function gebuchteMonate(stand: Spielstand, monat?: MonthIndex): number {
  return stand.historie.filter((h) => monat === undefined || h.monat <= monat).length;
}
