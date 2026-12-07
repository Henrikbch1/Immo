/**
 * Bestand für die Bankrechnung (02 §2.6, Z8): Bestandsmieten und Kapitaldienst kommen aus dem Hauptbuch (letzter
 * gebuchter Monat je Objekt), nicht aus einer eigenen Rechnung (INV-04). Das Treuhandkonto der Kautionen gehört dem
 * Mieter und taucht hier nie auf (INV-24).
 */

import { einheitenVon } from '../bestand/select.ts';
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { type Cents, cents } from '../kern/geld.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';

/** Summe der Buchungen einer Art je Objekt im jüngsten Monat, in dem die Art für das Objekt gebucht wurde. */
function letzterMonat(
  journal: readonly Buchung[],
  objektId: string,
  arten: readonly Buchung['art'][],
): Cents {
  let monat = -1;
  for (const b of journal) {
    if (b.objektId === objektId && arten.includes(b.art) && b.monat > monat) monat = b.monat;
  }
  if (monat < 0) return cents(0);
  let summe = 0;
  for (const b of journal) {
    if (b.objektId === objektId && arten.includes(b.art) && b.monat === monat) summe += b.betragCent;
  }
  return cents(Math.abs(summe));
}

/** Kapitaldienst (Zins plus Tilgung) der Darlehen des Objekts im jüngsten gebuchten Monat. */
function kapitaldienst(s: Spielstand, objektId: string): Cents {
  const ids = Object.values(s.darlehen)
    .filter((d) => d.objektId === objektId)
    .map((d) => d.id);
  let monat = -1;
  for (const b of s.journal) {
    if (
      b.darlehenId &&
      ids.includes(b.darlehenId) &&
      (b.art === 'ZINS_DARLEHEN' || b.art === 'TILGUNG') &&
      b.monat > monat
    ) {
      monat = b.monat;
    }
  }
  if (monat < 0) return cents(0);
  let summe = 0;
  for (const b of s.journal) {
    if (
      b.monat === monat &&
      b.darlehenId &&
      ids.includes(b.darlehenId) &&
      (b.art === 'ZINS_DARLEHEN' || b.art === 'TILGUNG')
    ) {
      summe += b.betragCent;
    }
  }
  return cents(Math.abs(summe));
}

/** Je Objekt: vertragliche Kaltmiete, kalte Betriebskosten (Vorauszahlung), Kapitaldienst und nicht umlagefähige Kosten. */
export function bestandAusHauptbuch(s: Spielstand): AntragEingabe['bestand'] {
  return Object.keys(s.objekte)
    .sort()
    .map((objektId) => {
      // Alle vermieteten Einheiten des Objekts zählen (ETW: eine, MFH: mehrere).
      const vertraege = einheitenVon(s, objektId)
        .filter((e) => e.status === 'AKTIV' && e.mvId)
        .map((e) => s.mietvertraege[e.mvId as string])
        .filter((mv) => mv !== undefined);
      return {
        nkmIstMonatCent: cents(vertraege.reduce((a, mv) => a + mv.kaltmieteCent, 0)),
        kalteBkMonatCent: cents(vertraege.reduce((a, mv) => a + mv.bkVorauszahlungCent, 0)),
        kapitaldienstMonatCent: kapitaldienst(s, objektId),
        nuKostenMonatCent: letzterMonat(s.journal, objektId, [
          'HAUSGELD_NICHT_UMLAGEF',
          'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
        ]),
      };
    });
}
