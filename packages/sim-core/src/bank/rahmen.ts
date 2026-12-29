/**
 * Kreditrahmen (02 §2.6, 03 S-29, Z15 T1): die Schulden, die dein Haushalt der Bank zum Stresszins noch trägt. „Frei“ ist
 * das Haushaltsmaximum (K35) ohne die Miete eines neuen Objekts, „genutzt“ die Restschuld aller Darlehen (auch zugesagter).
 * `kreditrahmen` ist die einzige Quelle für „Rahmen frei“ (AK-S29-1): die Bank-Seite und die Vorschau lesen diese Funktion.
 */

import { type AntragEingabe, type Bankrechnung, bankrechnung } from '../kalkulation/bankkennzahlen.ts';
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { bp, type Cents, cents } from '../kern/geld.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { bestandAusHauptbuch, personVon, zugesagtOffen } from './bestand.ts';
import { type PortfolioErgebnis, portfolioTraegt } from './portfolio.ts';
import { bankAnsatz } from './profile.ts';
import type { Bank } from './typen.ts';

export interface Kreditrahmen {
  bankId: string;
  /** Genutzt plus frei. */
  rahmenCent: Cents;
  genutztCent: Cents;
  freiCent: Cents;
  /** Haushaltsüberschuss vor einem neuen Darlehen, je Monat. */
  freiMonatCent: Cents;
  explain: Kennzahl;
  /** Haushaltsrechnung nach dem Ansatz der Bank (für die Bank-Seite, jede Zahl mit Erklär-Karte). */
  rechnung: Bankrechnung;
  /** Portfoliobetrachtung ohne neues Objekt zum Bauzins von heute; null ohne Bestand. */
  portfolio: PortfolioErgebnis | null;
}

/** Summe der Restschuld aller Darlehen (zugesagte zählen mit dem Ursprungsbetrag). */
export function schuldenGesamt(s: Pick<Spielstand, 'darlehen'>): Cents {
  return cents(
    Object.values(s.darlehen)
      .filter((d) => d.status !== 'ABGELOEST')
      .reduce((a, d) => a + (d.status === 'ZUGESAGT' ? d.ursprungCent : d.restschuldCent), 0),
  );
}

/**
 * Antrag ohne Objekt: dein Haushalt, dein Geld und dein Bestand, Kaufpreis und Darlehen null. Grundlage für den Kreditrahmen
 * und die Finanzierungsbestätigung (`bestaetigung.ts`), damit beide dieselbe Rechnung verwenden (AK-S29-1).
 */
export function antragOhneObjekt(s: Spielstand, welt: Welt | null = null): AntragEingabe {
  return {
    objekt: {
      kaufpreisCent: cents(0),
      marktwertCent: cents(0),
      bundesland: 'HB',
      nkmIstMonatCent: cents(0),
      kalteBkMonatCent: cents(0),
      mietvertragVorhanden: false,
      maklerSatzBp: null,
    },
    darlehenWunschCent: cents(0),
    zinsbindungJahre: 10,
    // Banken mit Stresszins plus Tilgung rechnen mit der üblichen Anfangstilgung, sonst wäre der Rahmen zu hoch.
    anfTilgungBp: bp(pw('darlehen.anfangstilgung.standard')),
    ekEinsatzCent: cents(0),
    person: personVon(s),
    liquideCent: cents(s.konten.giroCent),
    bestand: bestandAusHauptbuch(s, welt),
    zugesagtCent: zugesagtOffen(s),
    unterlagen: [],
  };
}

export function kreditrahmen(s: Spielstand, bank: Bank, welt: Welt | null = null): Kreditrahmen {
  const eingabeA = antragOhneObjekt(s, welt);
  const person = eingabeA.person;
  const ansatz = bankAnsatz(bank.werte, person.personen, bank.profil);
  const r = bankrechnung(eingabeA, ansatz);

  const genutzt = schuldenGesamt(s);
  const frei = cents(r.haushaltsMax.wert);
  const explain = abgeleitet({
    schluessel: 'bank.kreditrahmen',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe('genutzt', genutzt, 'EUR'), aus(r.haushaltsMax)],
    aus: [r.haushaltsMax],
    vereinfachungen: ['kreditrahmenOhneNeueMiete'],
  });
  return {
    bankId: bank.id,
    rahmenCent: cents(genutzt + frei),
    genutztCent: genutzt,
    freiCent: frei,
    freiMonatCent: cents(r.zwischen['bank.freiVorKapitaldienst']?.wert ?? 0),
    explain,
    rechnung: r,
    portfolio:
      eingabeA.bestand.length > 0
        ? portfolioTraegt(eingabeA, bank, {
            sollzinsBp: aktuellerBauzins(s),
            anrechenbareMieteMonatCent: 0,
            marktwertCent: 0,
          })
        : null,
  };
}
