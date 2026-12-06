/**
 * Lesesichten der Vermietung (Z8): Mietgrenze (Mietpreisbremse), Prüfung einer Miete und `bewerberSicht` ohne
 * verdeckte Merkmale (INV-09). Die Regeln kommen über die Welt aus `@immo/data`; ohne erfasstes Mietrecht gibt es
 * keine erfundene Grenze (`UNGEPRUEFT`).
 */
import { anteil, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import { regelFuerRegion } from '../regeln/select.ts';
import { regionSicht } from '../region/select.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { regionStatisch } from '../welt/typen.ts';
import type { BewerberSicht, Einheit, EskalationsStufe, Mieter, Mietgrenze, Mietvertrag } from './typen.ts';

const EINS = 10_000;

export function einheitOrNull(s: Pick<Spielstand, 'einheiten'>, id: string): Einheit | undefined {
  return Object.hasOwn(s.einheiten, id) ? s.einheiten[id] : undefined;
}

/** Ids der Einheiten, sortiert. */
export function einheitIds(s: Pick<Spielstand, 'einheiten'>): string[] {
  return Object.keys(s.einheiten).sort();
}

/** Einheit zum Objekt (Z8: genau eine je Objekt). */
export function einheitVonObjekt(s: Pick<Spielstand, 'einheiten'>, objektId: string): Einheit | undefined {
  return einheitIds(s)
    .map((id) => s.einheiten[id] as Einheit)
    .find((e) => e.objektId === objektId);
}

/**
 * Mietgrenze der Einheit. Vergleichsmiete: Marktmiete der Region (aktueller Mietindex) mal Wohnfläche (Vereinfachung,
 * GESCHÄTZT). Grenze: Vergleichsmiete plus Zuschlag, wo die Mietpreisbremse am Stichtag gilt, außer bei Neubau und
 * höherer Vormiete. Wirft bei unbekannter Einheit oder Region.
 */
export function mietgrenze(s: Spielstand, welt: Welt, einheitId: string): Mietgrenze {
  const e = einheitOrNull(s, einheitId);
  if (!e) throw new RangeError(`Einheit unbekannt: ${einheitId}`);
  const objekt = s.objekte[e.objektId];
  if (!objekt) throw new RangeError(`Objekt unbekannt: ${e.objektId}`);
  const region = regionSicht(s, welt, objekt.regionId);
  if (!region) throw new RangeError(`Region ohne Zustand: ${objekt.regionId}`);
  const jeM2 = roundHalfAwayFromZero((region.miete.centJeM2 * pw('lease.vergleichsmiete.ansatz')) / EINS);
  const vergleichsmieteCent = cents(roundHalfAwayFromZero((jeM2 * e.flaecheM2x100) / 100));
  const statisch = regionStatisch(welt, objekt.regionId).mietpreisbremse;
  if (statisch?.abdeckung === 'ungeprueft' || (!statisch && !welt.regeln)) {
    return {
      vergleichsmieteCent,
      grenzeCent: null,
      regel: 'UNGEPRUEFT',
      stand: statisch?.stand ?? 'kein Mietrecht erfasst',
    };
  }
  // Mit Regeln in der Welt gilt die Bremse im Spielmonat (Gültigkeitszeitraum der Verordnung); ohne Regeln der Stichtag der Welt.
  const treffer = welt.regeln
    ? regelFuerRegion(welt, objekt.regionId, 'mietpreisbremse', s.uhr.monat)
    : undefined;
  const gilt = treffer ? treffer.herkunft === 'REGION' && treffer.wert === 1 : statisch?.gilt === true;
  const stand = treffer?.stand ?? statisch?.stand ?? 'kein Mietrecht erfasst';
  const herkunft = treffer
    ? { quelle: treffer.quelle, ...(treffer.konflikt !== undefined ? { konflikt: treffer.konflikt } : {}) }
    : {};
  if (!gilt) {
    return { vergleichsmieteCent, grenzeCent: null, regel: 'KEINE', stand, ...herkunft };
  }
  if (e.baujahr >= pw('lease.mpb.neubauAb')) {
    return { vergleichsmieteCent, grenzeCent: null, regel: 'KEINE', stand, ausnahme: 'NEUBAU', ...herkunft };
  }
  if (e.ersteVermietungNachModernisierung) {
    return {
      vergleichsmieteCent,
      grenzeCent: null,
      regel: 'KEINE',
      stand,
      ausnahme: 'MODERNISIERUNG',
      ...herkunft,
    };
  }
  const grenze = anteil(vergleichsmieteCent, bp(EINS + pw('lease.mpb.zuschlag')));
  if (e.vormieteCent !== undefined && e.vormieteCent > grenze) {
    return {
      vergleichsmieteCent,
      grenzeCent: e.vormieteCent,
      regel: 'MIETPREISBREMSE',
      stand,
      ausnahme: 'VORMIETE',
      ...herkunft,
    };
  }
  return { vergleichsmieteCent, grenzeCent: grenze, regel: 'MIETPREISBREMSE', stand, ...herkunft };
}

export type MietHaerte = 'BLOCK' | 'WARNUNG';

export interface MietPruefung {
  grenze: Mietgrenze;
  /** Miete über der Grenze der Mietpreisbremse. */
  ueberGrenze: boolean;
  /** Miete mehr als `lease.wistrg.grenze` über der Vergleichsmiete (nur Hinweis). */
  ueberWistrG: boolean;
  /** Folge bei Überschreitung: `BLOCK` verhindert den Befehl, `WARNUNG` zeigt nur den Hinweis. */
  wirkung: MietHaerte | null;
}

/** Prüft eine Kaltmiete gegen die Mietpreisbremse; `haerte` steht standardmäßig im Parameter `lease.mpb.haerte`. */
export function pruefeMiete(
  s: Spielstand,
  welt: Welt,
  einheitId: string,
  kaltmieteCent: Cents,
  haerte: MietHaerte = pw('lease.mpb.haerte') === 1 ? 'BLOCK' : 'WARNUNG',
): MietPruefung {
  const grenze = mietgrenze(s, welt, einheitId);
  const ueberGrenze = grenze.grenzeCent !== null && kaltmieteCent > grenze.grenzeCent;
  const wistrg = anteil(grenze.vergleichsmieteCent, bp(EINS + pw('lease.wistrg.grenze')));
  const ueberWistrG = kaltmieteCent > wistrg;
  return { grenze, ueberGrenze, ueberWistrG, wirkung: ueberGrenze ? haerte : null };
}

/** Sicht auf einen Bewerber (ohne `latent`). Wirft bei unbekannter Id. */
export function bewerberSicht(s: Spielstand, id: string): BewerberSicht {
  const b = Object.hasOwn(s.bewerber, id) ? s.bewerber[id] : undefined;
  if (!b) throw new RangeError(`Bewerber unbekannt: ${id}`);
  const e = einheitOrNull(s, b.einheitId);
  const miete = e?.inserat?.kaltmieteCent ?? 0;
  const einkommen = b.sichtbar.angabenEinkommenCent;
  return {
    id: b.id,
    einheitId: b.einheitId,
    eingang: b.eingang,
    sichtbar: b.sichtbar,
    wissen: b.wissen,
    laufend: b.laufend,
    mietbelastungBp: bp(einkommen > 0 ? roundHalfAwayFromZero((miete * EINS) / einkommen) : EINS),
  };
}

/** Bewerber einer Einheit (nur Sicht), nach Eingang und Id. */
export function bewerberDerEinheit(s: Spielstand, einheitId: string): BewerberSicht[] {
  const e = einheitOrNull(s, einheitId);
  if (!e) return [];
  return [...e.bewerberIds].sort().map((id) => bewerberSicht(s, id));
}

/** Sicht auf einen Mieter und seinen Vertrag ohne verdeckte Merkmale (INV-09). */
export interface MieterSicht {
  mvId: string;
  einheitId: string;
  mieterId: string;
  sichtbar: Mieter['sichtbar'];
  kaltmieteCent: Cents;
  bkVorauszahlungCent: Cents;
  beginn: Mietvertrag['beginn'];
  zahlung: Mietvertrag['unter'];
  stufe: EskalationsStufe;
  rueckstandCent: Cents;
  stundung?: Mietvertrag['stundung'];
  kuendigung?: Mietvertrag['kuendigung'];
  ende?: Mietvertrag['ende'];
}

/** Mieterstatus eines Vertrags (auch beendeter). Wirft bei unbekannter Id. */
export function mieterSicht(s: Pick<Spielstand, 'mietvertraege' | 'mieter'>, mvId: string): MieterSicht {
  const mv = Object.hasOwn(s.mietvertraege, mvId) ? s.mietvertraege[mvId] : undefined;
  if (!mv) throw new RangeError(`Mietvertrag unbekannt: ${mvId}`);
  const mieter = s.mieter[mv.mieterId];
  if (!mieter) throw new RangeError(`Mieter unbekannt: ${mv.mieterId}`);
  return {
    mvId: mv.id,
    einheitId: mv.einheitId,
    mieterId: mieter.id,
    sichtbar: mieter.sichtbar,
    kaltmieteCent: mv.kaltmieteCent,
    bkVorauszahlungCent: mv.bkVorauszahlungCent,
    beginn: mv.beginn,
    zahlung: mv.unter,
    stufe: mv.stufe ?? 'KEINE',
    rueckstandCent: mv.rueckstandCent,
    ...(mv.stundung ? { stundung: mv.stundung } : {}),
    ...(mv.kuendigung ? { kuendigung: mv.kuendigung } : {}),
    ...(mv.ende !== undefined ? { ende: mv.ende } : {}),
  };
}
