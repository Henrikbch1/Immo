/**
 * Deckungsprüfung (02 §2.12, Z11): Police aktiv ∧ Gefahr versichert ∧ Obliegenheiten erfüllt ∧ Summe ausreichend. Die
 * Leistung ist `(Schaden − Selbstbehalt) × Quote`; Unterversicherung und nicht gemeldeter Leerstand senken die Quote, eine
 * versäumte Meldefrist, fehlende Police oder nicht versicherte Gefahr ergeben Leistung 0. Jede Entscheidung trägt einen Code.
 * Wohngebäude deckt weder Überschwemmung noch Rückstau: dafür braucht es die Elementarpolice (bei ETW per WEG-Beschluss).
 */
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { DeckungsErgebnis, Gefahr, Police, PoliceArt, Schadenfall } from './typen.ts';

const EINS = 10_000;

/** Police, die eine Gefahr abdeckt (Vault 12 §5): Gebäude für Leitungswasser, Sturm und Brand, Elementar für Starkregen. */
export const POLICE_FUER_GEFAHR: Readonly<Record<Gefahr, PoliceArt>> = {
  LEITUNGSWASSER: 'GEBAEUDE',
  STURM_HAGEL: 'GEBAEUDE',
  BRAND: 'GEBAEUDE',
  STARKREGEN: 'ELEMENTAR',
  HAFTPFLICHT: 'HAFTPFLICHT',
  GEWAESSER: 'GEWAESSER',
  MIETAUSFALL: 'MIETAUSFALL_ZAHLUNG',
};

export interface DeckungsZustand {
  /** Monat der Meldung (Frist der Obliegenheit). */
  monat: MonthIndex;
  /** Zusammenhängender Leerstand in Monaten bei Eintritt des Schadens. */
  leerstandMonate: number;
  /** Leerstand wurde dem Versicherer gemeldet. */
  leerstandGemeldet: boolean;
  /** Neuwert der Wohnung (Grundlage der Unterversicherung). */
  neuwertCent: Cents;
}

function aktiv(p: Police, monat: MonthIndex): boolean {
  return p.abgeschlossenMonat <= monat && (p.gekuendigtZum === undefined || monat <= p.gekuendigtZum);
}

/** Quote nach Versicherungssumme: Unterversicherung ergibt weniger als 100 %. */
export function summenQuoteBp(summeCent: number, neuwertCent: number): Bp {
  if (neuwertCent <= 0) return bp(EINS);
  return bp(Math.min(EINS, roundHalfAwayFromZero((summeCent * EINS) / neuwertCent)));
}

function ergebnis(
  grund: DeckungsErgebnis['grund'],
  schaden: Schadenfall,
  police: Police | undefined,
  quoteBp: Bp,
): DeckungsErgebnis {
  const selbstbehalt = police ? Math.min(police.selbstbehaltCent, schaden.betragCent) : 0;
  const netto = Math.max(0, schaden.betragCent - (police?.selbstbehaltCent ?? 0));
  const leistung = roundHalfAwayFromZero((netto * quoteBp) / EINS);
  return {
    gedeckt: leistung > 0,
    grund,
    quoteBp,
    leistungCent: cents(leistung),
    selbstbehaltCent: cents(selbstbehalt),
    ...(police ? { policeId: police.id } : {}),
  };
}

const NULL = (grund: DeckungsErgebnis['grund'], police?: Police): DeckungsErgebnis => ({
  gedeckt: false,
  grund,
  quoteBp: bp(0),
  leistungCent: cents(0),
  selbstbehaltCent: cents(0),
  ...(police ? { policeId: police.id } : {}),
});

/**
 * Prüft einen Schadenfall gegen die Policen des Objekts. Reihenfolge der Gründe: Police der Art vorhanden (sonst
 * `KEINE_POLICE` oder `GEFAHR_NICHT_VERSICHERT`), Police gekündigt, Meldefrist, dann Quote aus Unterversicherung und
 * Leerstand, dann der Selbstbehalt.
 */
export function pruefeDeckung(
  schaden: Schadenfall,
  policen: readonly Police[],
  z: DeckungsZustand,
): DeckungsErgebnis {
  const art = POLICE_FUER_GEFAHR[schaden.gefahr];
  const passend = policen.filter((p) => p.art === art).sort((a, b) => (a.id < b.id ? -1 : 1));
  const aktive = passend.filter((p) => aktiv(p, schaden.monat));
  if (aktive.length === 0) {
    if (passend.length > 0) return NULL('POLICE_GEKUENDIGT', passend[0]);
    return NULL(policen.length > 0 ? 'GEFAHR_NICHT_VERSICHERT' : 'KEINE_POLICE');
  }
  const police = aktive[0] as Police;
  // Ein Dach am Ende seiner Lebensdauer wird undicht, ohne dass es stürmt: Das ist Instandhaltung (ZR).
  if (schaden.verschleiss) return NULL('VERSCHLEISS', police);
  if (z.monat > schaden.meldefristMonat) return NULL('FRIST_VERSAEUMT', police);
  let quote = summenQuoteBp(police.summeCent, z.neuwertCent);
  let grund: DeckungsErgebnis['grund'] = quote < EINS ? 'UNTERVERSICHERT' : 'GEDECKT';
  if (
    police.art === 'GEBAEUDE' &&
    !z.leerstandGemeldet &&
    z.leerstandMonate >= pw('insurance.obliegenheit.leerstand.monate')
  ) {
    quote = bp(
      roundHalfAwayFromZero((quote * (EINS - pw('insurance.obliegenheit.leerstand.kuerzung'))) / EINS),
    );
    grund = 'LEERSTAND_NICHT_GEMELDET';
  }
  if (schaden.betragCent <= police.selbstbehaltCent) {
    return { ...NULL('UNTER_SELBSTBEHALT', police), selbstbehaltCent: cents(schaden.betragCent) };
  }
  return ergebnis(grund, schaden, police, quote);
}
