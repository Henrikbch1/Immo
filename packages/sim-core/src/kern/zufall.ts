/**
 * Zählerbasierter Zufall (ADR 0004): rand(seed, domain, monat, entitaet, k) ist eine reine Hash-Funktion.
 * Neue Ereignistypen verschieben dadurch keine anderen Zufallsfolgen.
 */
export type ZufallsDomaene =
  | 'macro'
  | 'region'
  | 'offers'
  | 'tenants'
  | 'building'
  | 'events'
  | 'negotiation'
  | 'player'
  | 'test';

const ZWEI_HOCH_32 = 4294967296;

/** Finalizer aus MurmurHash3 (32 Bit). */
function fmix32(h0: number): number {
  let h = h0 >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** FNV-1a über einen String (für Domänen- und Entitätsnamen). */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mische(h: number, wert: number): number {
  return fmix32((h ^ (wert >>> 0)) + 0x9e3779b9);
}

/** Gleichverteilte Zahl in [0, 1) mit 53 Bit Auflösung. */
export function rand(
  seed: number,
  domain: ZufallsDomaene,
  monat: number,
  entitaet: number | string,
  k = 0,
): number {
  const ent = typeof entitaet === 'string' ? hashString(entitaet) : entitaet;
  let h = fmix32(seed);
  h = mische(h, hashString(domain));
  h = mische(h, monat);
  h = mische(h, ent);
  h = mische(h, k);
  return zahl53(h);
}

/** Wandelt einen 32-Bit-Hash in eine Zahl in [0, 1) mit 53 Bit Auflösung. */
function zahl53(h: number): number {
  const hoch = h >>> 11; // 21 Bit
  const tief = mische(h, 0x5bd1e995); // 32 Bit
  return (hoch * ZWEI_HOCH_32 + tief) / (2097152 * ZWEI_HOCH_32);
}

/** Ganze Zahl in [min, max] (beide inklusive). */
export function randInt(
  seed: number,
  domain: ZufallsDomaene,
  monat: number,
  entitaet: number | string,
  min: number,
  max: number,
  k = 0,
): number {
  return min + Math.floor(rand(seed, domain, monat, entitaet, k) * (max - min + 1));
}

/**
 * Benannte Zufallsströme (02 §1.6). Jede Engine zieht aus ihrem eigenen Strom; ein neuer Strom oder neue
 * Ziehungen in einem Strom verschieben keinen anderen. Neue Engines nutzen nur `strom()`, die älteren
 * `rand`/`randInt`-Aufrufe behalten ihren Ablauf (Golden-Hash).
 */
export type StromName =
  | 'SPIELER'
  | 'MACRO'
  | 'REGION'
  | 'OFFERS'
  | 'OFFER_TRUTH'
  | 'EXPOSE'
  | 'COMPETITION'
  /** Messfehler und Bearbeitungsdauer der Aufdeckung (Besichtigung, Unterlagen; Z6 T5, neu in der Registry). */
  | 'INSPECTION'
  /** Verkäuferreaktion und Reservationspreis (Z7 T3, Schlüssel dealId, Runde). */
  | 'NEGOTIATION'
  /** Banken beim Spielstart und Bearbeitungsdauer der Anträge (Z7 T2/T5; nie die Entscheidung selbst, INV-10). */
  | 'BANK'
  /** Bewerber je Einheit und Monat, Bestandsmieter beim Kauf (Z8 T1, Schlüssel einheitId/objektId, Monat). */
  | 'TENANT'
  /** Zahlungswurf je Mietvertrag und Monat (Z8 T2, Schlüssel mvId, Monat). */
  | 'PAYMENT'
  /** Fluktuation und Auszug (ab Z9 aktiv, Name hier reserviert). */
  | 'TURNOVER'
  /** WEG (Z10): Erzeugung der Gemeinschaft, Abrechnungsabweichungen, Beschlüsse und Stimmen der Miteigentümer. */
  | 'WEG'
  /** Betriebskostenabrechnung (Z10): Fehlerwurf je Position und Entdeckung durch den Mieter. */
  | 'OPEX'
  /** Gebäude (Z11): Startzustand der Bauteile, Ausfallwurf je Monat, Objekt und Bauteil, Angebote und Mehrkosten der Projekte. */
  | 'BUILDING'
  /** Versicherungen (Z11): Schadenwürfe je Monat, Objekt und Gefahr, Bearbeitungsdauer der Regulierung. */
  | 'INSURANCE'
  /** Ereignisse (Z11): Auslöser-Würfe des Katalogs je Monat, Eintrag und Kontext. */
  | 'EVENTS'
  /** Steuer (Z12): Bearbeitungsdauer der Bescheide je Jahr und Bescheidnummer (nie das Ergebnis der Steuer). */
  | 'TAX'
  /** Bewertung (Z16): Abweichung des Gutachters je Objekt und Monat; unabhängig von `SALE` (INV-16, 02 §2.16). */
  | 'VALUATION'
  /** Verkauf (Z16): Interessenten und Gebote je Vorgang und Monat, Absprünge und Finanzierung der Käufer. */
  | 'SALE'
  /** Netzwerk (02 §2.7): Namen der Kontakte, Hinweise je Kontakt und Monat; ohne Kontakte wird nie gezogen. */
  | 'NETZWERK'
  /** Grundriss und Lageplan (13 §4 Paket 2): nur Zeichnung aus öffentlichen Angaben, ändert keinen anderen Strom. */
  | 'GRUNDRISS'
  /** Unterlagen (Z25): Fassungen, Reihenfolge und harmlose Stellen, Schlüssel Angebot und Stelle; ändert keinen anderen Strom. */
  | 'DOKUMENT'
  /** Inserate (ZP): auf welchen Plattformen ein Angebot steht, reine Anzeige aus öffentlichen Angaben; ändert keinen anderen Strom. */
  | 'INSERAT'
  /** Telefonat mit dem Verkäufer (Z27): Antworten und Fassungen, Schlüssel Angebot und Frage; ändert keinen anderen Strom. */
  | 'TELEFON';

/** Ein Strom an einem Schlüsselpunkt: die k-te Ziehung ist eine reine Funktion von (Seed, Name, Schlüssel, k). */
export interface Zufall {
  /** Gleichverteilt in [0, 1) mit 53 Bit. */
  zahl: (k?: number) => number;
  /** Ganze Zahl in [min, max] (beide inklusive). */
  ganz: (min: number, max: number, k?: number) => number;
}

/** Strom aus `hashString(seed|name|schluessel…)`. Der Schlüssel enthält üblicherweise Monat und Entität. */
export function strom(seed: string, name: StromName, ...schluessel: (string | number)[]): Zufall {
  const basis = fmix32(hashString([seed, name, ...schluessel].join('|')));
  const zahl = (k = 0) => zahl53(mische(basis, k));
  return { zahl, ganz: (min, max, k = 0) => min + Math.floor(zahl(k) * (max - min + 1)) };
}
