/**
 * Angaben der Käuferbroschüre (S-26): nur, was du als Eigentümer weißt und ein Käufer sehen darf. Dein Darlehen, dein Kaufpreis und
 * dein Cashflow gehören nicht hinein. Verdeckte Mängel kommen nicht vor, denn du kennst sie selbst nicht (INV-09).
 */
import {
  ausweisVomObjekt,
  bauteilSichten,
  bekannteMaengel,
  hausgeld,
  istUmlagefaehig,
  objektDetail,
  ruecklageAnteilCent,
  type Spielstand,
  type Welt,
  wegVonObjekt,
} from '@immo/sim-core';

export function broschuere(s: Spielstand, welt: Welt, objektId: string) {
  const objekt = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  if (!objekt) return null;
  const d = objektDetail(s, welt, objektId);
  const einheiten = d.einheiten.map((e) => ({
    id: e.id,
    flaecheM2x100: e.flaecheM2x100,
    kaltmieteCent: e.kaltmieteCent,
    jeM2Cent: e.jeM2Cent,
    /** Monat des Auszugs, wenn eine Kündigung läuft. */
    auszug: e.kuendigung?.auszug ?? null,
    imVerzug: e.rueckstandCent > 0,
  }));
  const weg = wegVonObjekt(s, objektId);
  const positionen = weg ? hausgeld(weg) : [];
  const summe = (umlegbar: boolean) =>
    positionen
      .filter((p) => istUmlagefaehig(p.position.art) === umlegbar)
      .reduce((a, p) => a + p.anteilCent, 0);
  const g = Object.hasOwn(s.gebaeude, objektId) ? s.gebaeude[objektId] : undefined;
  return {
    d,
    angebot: s.angebote[objekt.angebotId],
    baujahr: s.einheiten[einheiten[0]?.id ?? '']?.baujahr ?? null,
    flaecheM2x100: einheiten.reduce((a, e) => a + e.flaecheM2x100, 0),
    einheiten,
    // Wer gekündigt hat oder gekündigt ist, zahlt dem Käufer bald nichts mehr und zählt deshalb nicht mit.
    jahresmieteCent: 12 * einheiten.reduce((a, e) => a + (e.auszug === null ? (e.kaltmieteCent ?? 0) : 0), 0),
    hausgeld: weg
      ? { umlegbarCent: summe(true), restCent: summe(false), ruecklageCent: ruecklageAnteilCent(weg) }
      : null,
    ausweis: ausweisVomObjekt(s, objektId),
    bauteile: g
      ? bauteilSichten(g, s.uhr.monat, objekt).map((b) => ({ typ: b.typ, jahr: b.einbauJahr }))
      : [],
    maengel: bekannteMaengel(objekt),
  };
}

export type Broschuere = NonNullable<ReturnType<typeof broschuere>>;

/** Bruttomietrendite und Kaufpreisfaktor für den Käufer; `null` ohne Miete. */
export function kaeuferZahlen(jahresmieteCent: number, preisCent: number) {
  if (jahresmieteCent <= 0 || preisCent <= 0) return null;
  return {
    renditeBp: Math.round((jahresmieteCent * 10_000) / preisCent),
    faktor: preisCent / jahresmieteCent,
  };
}
