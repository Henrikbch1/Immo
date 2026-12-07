/** Lesesichten der Versicherungen (Z11): Policen, Schäden, Prämien und Deckungsvorschau ohne Zustandsänderung (INV-08). */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Einheit } from '../vermietung/typen.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import { type DeckungsZustand, pruefeDeckung } from './deckung.ts';
import type { DeckungsErgebnis, Police, Schadenfall } from './typen.ts';

const EINS = 10_000;

export function policeOrNull(s: Pick<Spielstand, 'versicherung'>, id: string): Police | undefined {
  return Object.hasOwn(s.versicherung.policen, id) ? s.versicherung.policen[id] : undefined;
}

export function schadenOrNull(s: Pick<Spielstand, 'versicherung'>, id: string): Schadenfall | undefined {
  return Object.hasOwn(s.versicherung.schaeden, id) ? s.versicherung.schaeden[id] : undefined;
}

export function policenVonObjekt(s: Pick<Spielstand, 'versicherung'>, objektId: string): Police[] {
  return Object.keys(s.versicherung.policen)
    .sort()
    .map((id) => s.versicherung.policen[id] as Police)
    .filter((p) => p.objektId === objektId);
}

export function schaedenVonObjekt(s: Pick<Spielstand, 'versicherung'>, objektId: string): Schadenfall[] {
  return Object.keys(s.versicherung.schaeden)
    .sort()
    .map((id) => s.versicherung.schaeden[id] as Schadenfall)
    .filter((x) => x.objektId === objektId);
}

/** Police ist in diesem Monat in Kraft. */
export function policeAktiv(p: Police, monat: MonthIndex): boolean {
  return p.abgeschlossenMonat <= monat && (p.gekuendigtZum === undefined || monat <= p.gekuendigtZum);
}

/** Neuwert der Wohnung: Fläche mal Neuwert je m² (Grundlage der Versicherungssumme). */
export function neuwertCent(s: Pick<Spielstand, 'einheiten'>, objektId: string): Cents {
  const e = s.einheiten[einheitIdFuer(objektId)] as Einheit | undefined;
  const flaeche = e?.flaecheM2x100 ?? 6_500;
  return cents(roundHalfAwayFromZero((flaeche * pw('insurance.summe.neuwertJeM2')) / 100));
}

/** Prämie je Monat in Cent mit Aufschlag nach Schäden (ganze Cent). */
export function praemieMonatCent(p: Police): Cents {
  const jahr = (p.praemieJahrCent * (EINS + (p.aufschlagBp ?? 0))) / EINS;
  return cents(roundHalfAwayFromZero(jahr / 12));
}

/** Monate des zusammenhängenden Leerstands (Einheit ohne Mieter). */
export function leerstandMonate(
  s: Pick<Spielstand, 'einheiten'>,
  objektId: string,
  monat: MonthIndex,
): number {
  const e = s.einheiten[einheitIdFuer(objektId)] as Einheit | undefined;
  if (!e) return 0;
  return e.status === 'LEER_HERRICHTUNG' || e.status === 'INSERIERT' || e.status === 'AUSWAHL'
    ? Math.max(0, monat - e.seit)
    : 0;
}

export function deckungsZustand(s: Spielstand, objektId: string, monat: MonthIndex): DeckungsZustand {
  return {
    monat,
    leerstandMonate: leerstandMonate(s, objektId, monat),
    leerstandGemeldet: Object.hasOwn(s.versicherung.leerstandGemeldet, objektId),
    neuwertCent: neuwertCent(s, objektId),
  };
}

/** Deckungsergebnis, wie es bei einer Meldung im Monat `monat` ausfiele. Ändert nichts (INV-08). */
export function deckungsVorschau(s: Spielstand, schaden: Schadenfall, monat: MonthIndex): DeckungsErgebnis {
  return pruefeDeckung(
    schaden,
    policenVonObjekt(s, schaden.objektId),
    deckungsZustand(s, schaden.objektId, monat),
  );
}

/** Umlagefähige Prämie im Jahr (Nr. 13 BetrKV): nur Policen, die es gibt und die umlagefähig sind. */
export function umlagefaehigePraemieJahrCent(
  s: Pick<Spielstand, 'versicherung'>,
  objektId: string,
  monat: MonthIndex,
): Cents {
  return cents(
    policenVonObjekt(s, objektId)
      .filter((p) => p.umlagefaehig && !p.ueberWeg && policeAktiv(p, monat))
      .reduce((a, p) => a + praemieMonatCent(p) * 12, 0),
  );
}

/** Leitungswasserschäden im Beobachtungszeitraum (Grundlage der Kündigung durch den Versicherer, E-38). */
export function leitungswasserSchaeden(
  s: Pick<Spielstand, 'versicherung'>,
  objektId: string,
  monat: MonthIndex,
): number {
  const von = monat - pw('insurance.kuendigung.zeitraum');
  return schaedenVonObjekt(s, objektId).filter((x) => x.gefahr === 'LEITUNGSWASSER' && x.monat > von).length;
}
