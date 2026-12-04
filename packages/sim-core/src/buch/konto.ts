/**
 * Rechenweg des Kontostands (03 §3.1 O-01): Startkapital + Σ Gehalt − Σ Lebenshaltung (+ Korrekturen) = Saldo.
 * Grundlage ist allein das Journal; der Wert ist damit immer gleich dem gebuchten Saldo.
 */

import { abgeleitet, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { ParameterId } from '../parameter/parameter.ts';
import type { BuchungsArt, Spielstand } from '../speichern/spielstand.ts';
import { STARTPROFILE } from '../spieler/startprofile.ts';

/** Kontostand nach dem Monat `monat` (Standard: alle Buchungen) mit Herleitung aus dem Journal. */
export function kontoErklaerung(stand: Spielstand, monat?: MonthIndex): Kennzahl {
  const summen: Record<BuchungsArt, number> = { START: 0, GEHALT: 0, LEBENSHALTUNG: 0, KORREKTUR: 0 };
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
  if (summen.KORREKTUR !== 0) {
    herleitung.push(
      eingabe('korrekturSumme', Math.abs(summen.KORREKTUR), 'EUR', summen.KORREKTUR < 0 ? '−' : '+'),
    );
  }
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
