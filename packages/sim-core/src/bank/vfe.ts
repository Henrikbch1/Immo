/**
 * Vorfälligkeitsentschädigung (02 §2.6 Zeile „Sondertilgung“, LR-20, Z15 T3): Näherung des Zinsmargenschadens der Bank.
 * VFE = Σ über die Restlaufzeit der Zinsbindung von Anteil an der Restschuld × max(0, Sollzins − Wiederanlagezins) ÷ 12,
 * abgezinst mit dem Wiederanlagezins. Der zurückgezahlte Betrag amortisiert dabei wie das Darlehen. Die Rechnung ist eine
 * Vereinfachung ohne Bearbeitungsentgelt und ohne Aktiv-Aktiv- oder Aktiv-Passiv-Methode; sie ist keine Rechtsauskunft und
 * die Erklär-Karte sagt das. Rein und zufallsfrei, gerundet wird je Darlehensjahr in Cent.
 */
import { abgeleitet, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Darlehen } from './typen.ts';

export interface Vfe {
  betragCent: Cents;
  /** Monate bis zum Ende der Zinsbindung; 0 heißt: nichts zu entschädigen. */
  restMonate: number;
  /** Zinsmarge der Bank, Sollzins minus Wiederanlagezins (mindestens 0). */
  margeBp: Bp;
  explain: Kennzahl;
}

/** Wiederanlagezins der Bank: Bauzins abzüglich eines Abschlags (GESCHÄTZT, LR-20). */
export function wiederanlageZins(bauzins10Bp: Bp): Bp {
  return bp(Math.max(0, bauzins10Bp - pw('bank.vfe.wiederanlageAbschlagBp')));
}

export function vfe(d: Darlehen, betrag: Cents, monat: MonthIndex, wiederanlageBp: Bp): Vfe {
  const rest = Math.max(0, d.bindungEnde - monat);
  const marge = Math.max(0, d.sollzinsBp - wiederanlageBp);
  const posten: Posten[] = [];
  if (rest > 0 && marge > 0 && d.restschuldCent > 0 && betrag > 0) {
    let schuld: number = d.restschuldCent;
    let faktor = 1;
    const abzins = 1 + wiederanlageBp / 120_000;
    let jahrSumme = 0;
    for (let t = 1; t <= rest; t++) {
      const zins = roundHalfAwayFromZero((schuld * d.sollzinsBp) / 120_000);
      const tilgung = Math.min(Math.max(d.rateCent - zins, 0), schuld);
      faktor /= abzins;
      // Anteil des zurückgezahlten Betrags an der Restschuld bleibt gleich: Schaden = Betrag × Restschuld_t ÷ Restschuld_0.
      // Der Zins des Monats t läuft auf die Schuld zu Monatsbeginn, getilgt wird danach.
      const anteil = (betrag * schuld) / d.restschuldCent;
      schuld -= tilgung;
      jahrSumme += (anteil * marge * faktor) / 120_000;
      if (t % 12 === 0 || t === rest) {
        posten.push({
          schluessel: `eingabe.vfeJahr${Math.ceil(t / 12)}`,
          op: '+',
          wert: roundHalfAwayFromZero(jahrSumme),
          einheit: 'EUR',
          parameter: 'bank.vfe.wiederanlageAbschlagBp',
        });
        jahrSumme = 0;
      }
    }
  }
  const explain = abgeleitet({
    schluessel: 'bank.vfe',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: posten,
    vereinfachungen: ['vfeNaeherung'],
  });
  return { betragCent: cents(explain.wert), restMonate: rest, margeBp: bp(marge), explain };
}
