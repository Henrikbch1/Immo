/**
 * Schaetzkaskade (05 §3, 02 Schaetzkaskade): Gemeinde [BEL] -> Kreis x Strukturfaktor [GES] -> Bund x Faktor [GES].
 * Strukturfaktoren sind Parameter (Basispunkte, 10000 = Faktor 1) mit Status GESCHAETZT; es gibt keine eingebauten Faktoren.
 * Fehlt Wert oder Faktor, ist das Ergebnis "fehlt" (nie ein erfundener Wert).
 */
import type { Datenpaket } from './paket.ts';
import type { Kennzahl, Region } from './schema.ts';

export const FAKTOR_EINS_BP = 10_000;

export type KaskadenStufe = 'GEMEINDE' | 'KREIS' | 'BUND';

export type KaskadenErgebnis =
  | {
      art: 'gemessen';
      stufe: 'GEMEINDE';
      wert: number;
      einheit: Kennzahl['einheit'];
      kennzahl: Kennzahl;
      weg: string;
    }
  | {
      art: 'geschaetzt';
      status: 'GESCHAETZT';
      stufe: 'KREIS' | 'BUND';
      wert: number;
      einheit: Kennzahl['einheit'];
      basis: Kennzahl;
      faktorBp: number;
      faktorParameterId: string;
      weg: string;
    }
  | { art: 'fehlt'; weg: string };

/** Kaufmaennisch gerundet, nur Integer-Arithmetik (Betrag * Faktor / 10000). */
export function malFaktorBp(wert: number, faktorBp: number): number {
  const p = wert * faktorBp;
  const betrag = Math.abs(p);
  const r = Math.floor((betrag + FAKTOR_EINS_BP / 2) / FAKTOR_EINS_BP);
  return p < 0 ? -r : r;
}

function ahnen(paket: Datenpaket, start: Region, ebene: Region['ebene']): Region | undefined {
  const byId = new Map(paket.regionen.map((r) => [r.id, r]));
  let r: Region | undefined = start;
  for (let i = 0; r && i < 8; i++) {
    if (r.ebene === ebene) return r;
    r = r.parent_id === null ? undefined : byId.get(r.parent_id);
  }
  return undefined;
}

function finde(
  paket: Datenpaket,
  regionId: string,
  kennzahl: string,
  segment?: string,
): Kennzahl | undefined {
  const treffer = paket.kennzahlen.filter(
    (k) => k.region_id === regionId && k.kennzahl === kennzahl && (k.segment ?? undefined) === segment,
  );
  // Neuester Stichtag gewinnt.
  return treffer.sort((a, b) => (a.stichtag < b.stichtag ? 1 : a.stichtag > b.stichtag ? -1 : 0))[0];
}

/** Parameter-ID eines Strukturfaktors: kaskade.<stufe>.<kennzahl>.<strukturklasse>, z. B. kaskade.kreis.kaufpreis_qm.laendlich. */
export function faktorParameterId(stufe: 'kreis' | 'bund', kennzahl: string, strukturklasse: string): string {
  return `kaskade.${stufe}.${kennzahl}.${strukturklasse}`;
}

export interface KaskadenAnfrage {
  gemeindeId: string;
  kennzahl: string;
  segment?: string;
}

export function schaetze(paket: Datenpaket, anfrage: KaskadenAnfrage): KaskadenErgebnis {
  const { gemeindeId, kennzahl, segment } = anfrage;
  const gemeinde = paket.regionen.find((r) => r.id === gemeindeId);
  if (!gemeinde) return { art: 'fehlt', weg: `Region ${gemeindeId} unbekannt` };

  const direkt = finde(paket, gemeinde.id, kennzahl, segment);
  if (direkt) {
    return {
      art: 'gemessen',
      stufe: 'GEMEINDE',
      wert: direkt.wert,
      einheit: direkt.einheit,
      kennzahl: direkt,
      weg: `gemessen in ${gemeinde.name}`,
    };
  }

  const kreis = ahnen(paket, gemeinde, 'kreis');
  const bund = ahnen(paket, gemeinde, 'bund');
  const faktoren = new Map(paket.parameter.map((p) => [p.id, p]));
  const stufen = [
    { stufe: 'KREIS' as const, region: kreis, klasse: kreis?.kreistyp ?? gemeinde.kreistyp },
    { stufe: 'BUND' as const, region: bund, klasse: kreis?.kreistyp ?? gemeinde.kreistyp },
  ];
  for (const s of stufen) {
    if (!s.region || !s.klasse) continue;
    const basis = finde(paket, s.region.id, kennzahl, segment);
    const id = faktorParameterId(s.stufe === 'KREIS' ? 'kreis' : 'bund', kennzahl, s.klasse);
    const faktor = faktoren.get(id);
    if (!basis || !faktor) continue;
    return {
      art: 'geschaetzt',
      status: 'GESCHAETZT',
      stufe: s.stufe,
      wert: malFaktorBp(basis.wert, faktor.wert),
      einheit: basis.einheit,
      basis,
      faktorBp: faktor.wert,
      faktorParameterId: id,
      weg: `geschätzt aus ${s.region.name} × Faktor ${s.klasse}`,
    };
  }
  return { art: 'fehlt', weg: `kein Wert und kein Strukturfaktor für ${kennzahl} in ${gemeinde.name}` };
}
