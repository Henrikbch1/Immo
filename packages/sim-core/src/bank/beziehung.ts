/**
 * Bankbeziehung (02 §2.6 Zustand, INV-14, Z15 T2): ein Wert aus dem Zustand, nicht gespeichert. Er wächst nur durch Kredite bei
 * dieser Bank und die Zahlungshistorie (volle Jahre seit Auszahlung), nie durch Geld oder Bonität. Er wirkt auf den Zins der
 * Prolongation (Rabatt bis `bank.beziehung.rabattMaxBp`), nie auf die Haushaltsrechnung oder PS3 bis PS7 (INV-14).
 * Der Bankberater als Kontakt (Hinweise auf Angebote ohne Inserat) steht davon getrennt in `netzwerk/`.
 */
import { type Bp, bp } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

export interface Beziehung {
  bankId: string;
  punkte: number;
  darlehen: number;
  jahreHistorie: number;
  rabattBp: Bp;
}

export function beziehung(s: Pick<Spielstand, 'darlehen' | 'uhr' | 'bank'>, bankId: string): Beziehung {
  // Beim Vermittler kennst du die Bank nicht persönlich: kein Rabatt aus der Beziehung (Z24).
  if (s.bank.banken[bankId]?.ueber === 'VERMITTLER')
    return { bankId, punkte: 0, darlehen: 0, jahreHistorie: 0, rabattBp: bp(0) };
  let punkte = 0;
  let anzahl = 0;
  let jahre = 0;
  for (const id of Object.keys(s.darlehen).sort()) {
    const d = s.darlehen[id];
    // Nur laufende Darlehen: ein abgelöstes Darlehen sammelt keine Zahlungshistorie mehr.
    if (!d || d.bankId !== bankId || d.status !== 'AUSGEZAHLT' || d.auszahlung === undefined) continue;
    const volleJahre = Math.max(0, Math.floor((s.uhr.monat - d.auszahlung) / 12));
    anzahl++;
    jahre += volleJahre;
    punkte += pw('bank.beziehung.punkteJeDarlehen') + volleJahre * pw('bank.beziehung.punkteJeJahr');
  }
  const rabatt = Math.min(
    pw('bank.beziehung.rabattMaxBp'),
    Math.floor(punkte / pw('bank.beziehung.punkteJeBp')),
  );
  return { bankId, punkte, darlehen: anzahl, jahreHistorie: jahre, rabattBp: bp(rabatt) };
}
