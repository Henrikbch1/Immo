/**
 * Bestand für die Bankrechnung (02 §2.6, Z8): Bestandsmieten und Kapitaldienst kommen aus dem Hauptbuch (letzter
 * gebuchter Monat je Objekt), nicht aus einer eigenen Rechnung (INV-04). Das Treuhandkonto der Kautionen gehört dem
 * Mieter und taucht hier nie auf (INV-24).
 */

import { mitHeutigerMarktmiete } from '../angebote/marktmiete.ts';
import { einheitenVon } from '../bestand/select.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { type Cents, cents } from '../kern/geld.ts';
import { wahrheitNachWissen } from '../maengel/select.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';
import { inProbezeit, nettoNachLageCent, preisniveauBp } from '../spieler/leben.ts';
import type { Welt } from '../welt/typen.ts';
import { dasZuhause } from '../wohnen/select.ts';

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
      b.ursache?.typ !== 'BEFEHL' &&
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
      b.ursache?.typ !== 'BEFEHL' &&
      (b.art === 'ZINS_DARLEHEN' || b.art === 'TILGUNG')
    ) {
      summe += b.betragCent;
    }
  }
  return cents(Math.abs(summe));
}

/** Marktwert der Mitte des Modells (Wertkern mit den bekannten Mängeln, INV-17); ohne Welt der Kaufpreis. */
export function marktwertVon(s: Spielstand, objektId: string, welt: Welt | null): Cents {
  const o = s.objekte[objektId];
  if (!o) return cents(0);
  const a = Object.hasOwn(s.angebote, o.angebotId) ? s.angebote[o.angebotId] : undefined;
  const region = s.regionen[o.regionId];
  const statisch = welt?.regionen.find((r) => r.id === o.regionId);
  if (!a || !region || !statisch) return o.kaufpreisCent;
  const wahr = mitHeutigerMarktmiete(statisch, region, wahrheitNachWissen(o, a.wahr));
  return wertKern(statisch, region, wahr, bewertungParameter());
}

/** Restschuld der ausgezahlten Darlehen eines Objekts. */
export function restschuldVon(s: Pick<Spielstand, 'darlehen'>, objektId: string): Cents {
  return cents(
    Object.values(s.darlehen)
      .filter((d) => d.objektId === objektId && d.status === 'AUSGEZAHLT')
      .reduce((a, d) => a + d.restschuldCent, 0),
  );
}

/** Ursprungsbetrag der zugesagten, noch nicht ausgezahlten Darlehen (Kauf läuft), ohne den Kauf `ohneDealId`. */
export function zugesagtOffen(s: Pick<Spielstand, 'darlehen'>, ohneDealId?: string): Cents {
  return cents(
    Object.values(s.darlehen)
      .filter((d) => d.status === 'ZUGESAGT' && d.dealId !== ohneDealId)
      .reduce((a, d) => a + d.ursprungCent, 0),
  );
}

/** Je Objekt: vertragliche Kaltmiete, kalte Betriebskosten (Vorauszahlung), Kapitaldienst und nicht umlagefähige Kosten. */
export function bestandAusHauptbuch(s: Spielstand, welt: Welt | null = null): AntragEingabe['bestand'] {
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
        restschuldCent: restschuldVon(s, objektId),
        marktwertCent: marktwertVon(s, objektId, welt),
        nuKostenMonatCent: letzterMonat(s.journal, objektId, [
          'HAUSGELD_NICHT_UMLAGEF',
          'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
        ]),
      };
    });
}

/** Personenwerte für die Haushaltsrechnung der Bank (02 §2.6): aus dem Spieler, nie aus der Bonität. */
export function personVon(s: Spielstand): AntragEingabe['person'] {
  const sp = s.spieler;
  const f = sp.finanzen;
  const zuhause = dasZuhause(s);
  return {
    // Die Bank sieht deine letzten Abrechnungen: Kurzarbeit und Krankengeld zählen, in der Probezeit gilt die Stelle nicht als sicher (Z29).
    nettoMonatCent: nettoNachLageCent(s, s.uhr.monat),
    beschaeftigung:
      sp.beschaeftigung === 'SELBSTAENDIG'
        ? 'SELBSTSTAENDIG'
        : inProbezeit(s, s.uhr.monat)
          ? 'PROBEZEIT'
          : 'UNBEFRISTET',
    ...(sp.leben ? { preisniveauBp: preisniveauBp(s) } : {}),
    ...(f.jahreSelbststaendig !== undefined ? { jahreSelbststaendig: f.jahreSelbststaendig } : {}),
    personen: sp.erwachsene,
    // Im Eigentum zahlst du keine Miete, aber die Kosten, die sonst der Mieter trägt (Z29).
    wohnkostenMonatCent: zuhause
      ? letzterMonat(s.journal, zuhause.objekt.id, ['HAUSGELD_UMLAGEF'])
      : cents(f.wohnkostenMonatCent),
    // Die Lebenshaltung des Profils enthält die Warmmiete; die Bank rechnet Wohnkosten getrennt (research/10 §2.4).
    lebenshaltungIstMonatCent: cents(Math.max(0, sp.lebenshaltungMonatCent - f.wohnkostenMonatCent)),
    ratenMonatCent: cents(f.ratenMonatCent),
    dispoRahmenCent: cents(f.dispoRahmenCent),
    kartenRahmenCent: cents(f.kartenRahmenCent),
    schufaNegativ: f.schufaNegativ,
  };
}
