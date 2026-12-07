/**
 * Befehle der Nebenkostenabrechnung (02 §2.9, Z10): erstellen, Versand vormerken, Vorauszahlung anpassen. Die Befehle
 * ändern nur Zustand; Zugang, Zahlung und Mieterreaktion laufen im Monatswechsel (`engine.ts`, B15).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import { berechneAbrechnung } from './abrechnung.ts';
import { abrechnungOrNull, abrechnungsEingabe } from './select.ts';
import type { Nebenkostenabrechnung } from './typen.ts';

export type AbrechnungsBefehl = Extract<
  Befehl,
  { typ: 'nkaErstellen' | 'nkaVersenden' | 'vorauszahlungAnpassen' }
>;

const EINS = 10_000;

/** Neueste zugegangene Abrechnung eines Vertrags, deren Vorauszahlung noch nicht angepasst wurde. */
export function anpassbareAbrechnung(s: Spielstand, mvId: string): Nebenkostenabrechnung | undefined {
  return Object.keys(s.abrechnungen)
    .sort()
    .map((id) => s.abrechnungen[id] as Nebenkostenabrechnung)
    .filter((a) => a.mvId === mvId && a.status === 'ZUGEGANGEN' && !a.vorauszahlungAngepasst)
    .sort((a, b) => b.jahr - a.jahr)[0];
}

/** Höchste angemessene Vorauszahlung je Monat: die Kosten der Abrechnung je Mietmonat plus Spielraum. */
export function maxVorauszahlungCent(a: Nebenkostenabrechnung) {
  const je = a.mietmonate > 0 ? a.umlageCent / a.mietmonate : 0;
  return cents(roundHalfAwayFromZero((je * (EINS + pw('opex.vorauszahlung.toleranz'))) / EINS));
}

export function abrechnungsFehler(s: Spielstand, b: AbrechnungsBefehl): Fehler | null {
  if (b.typ === 'vorauszahlungAnpassen') {
    if (!Object.hasOwn(s.mietvertraege, b.mvId))
      return { code: 'MIETVERTRAG_UNBEKANNT', params: { mvId: b.mvId } };
    const a = anpassbareAbrechnung(s, b.mvId);
    if (!a) return { code: 'ABRECHNUNG_STATUS', params: { mvId: b.mvId } };
    if (!Number.isSafeInteger(b.betragCent) || b.betragCent < 0)
      return { code: 'BETRAG_UNGUELTIG', params: { betragCent: b.betragCent } };
    const max = maxVorauszahlungCent(a);
    if (b.betragCent > max)
      return { code: 'BETRAG_UEBER_MAXIMUM', params: { betragCent: b.betragCent, maxCent: max } };
    return null;
  }
  const a = abrechnungOrNull(s, b.abrechnungId);
  if (!a) return { code: 'ABRECHNUNG_UNBEKANNT', params: { abrechnungId: b.abrechnungId } };
  if (b.typ === 'nkaErstellen') {
    if (b.modus !== 'PRUEFEN' && b.modus !== 'EINSZUEINS')
      return { code: 'MODUS_UNGUELTIG', params: { modus: String(b.modus) } };
    if (a.status !== 'OFFEN') return { code: 'ABRECHNUNG_STATUS', params: { status: a.status } };
    // Ohne Mietzeitraum oder Einheit gibt es nichts zu berechnen: ablehnen statt still nichts tun.
    const mv = s.mietvertraege[a.mvId];
    if (!mv) return { code: 'MIETVERTRAG_UNBEKANNT', params: { mvId: a.mvId } };
    if (!abrechnungsEingabe(s, mv, a.jahr, b.modus, false, s.uhr.monat))
      return { code: 'ABRECHNUNG_STATUS', params: { status: a.status } };
    return null;
  }
  if (a.status !== 'ERSTELLT' || a.versandMonat !== undefined)
    return { code: 'ABRECHNUNG_STATUS', params: { status: a.status } };
  return null;
}

export function wendeAbrechnungsBefehlAn(s: Spielstand, b: AbrechnungsBefehl): Spielstand {
  const monat = s.uhr.monat;
  if (b.typ === 'vorauszahlungAnpassen') {
    const a = anpassbareAbrechnung(s, b.mvId) as Nebenkostenabrechnung;
    const mv = s.mietvertraege[b.mvId] as Mietvertrag;
    return {
      ...s,
      abrechnungen: { ...s.abrechnungen, [a.id]: { ...a, vorauszahlungAngepasst: true } },
      mietvertraege: {
        ...s.mietvertraege,
        [mv.id]: { ...mv, bkAnpassung: { betragCent: cents(b.betragCent), wirksamAb: plusMonate(monat, 1) } },
      },
    };
  }
  const a = s.abrechnungen[b.abrechnungId] as Nebenkostenabrechnung;
  if (b.typ === 'nkaVersenden') {
    return { ...s, abrechnungen: { ...s.abrechnungen, [a.id]: { ...a, versandMonat: monat } } };
  }
  const mv = s.mietvertraege[a.mvId] as Mietvertrag;
  const eingabe = abrechnungsEingabe(s, mv, a.jahr, b.modus, true, monat);
  if (!eingabe) return s;
  const r = berechneAbrechnung(eingabe);
  const neu: Nebenkostenabrechnung = {
    ...a,
    ...r,
    status: 'ERSTELLT',
    modus: b.modus,
    erstelltMonat: monat,
  };
  return { ...s, abrechnungen: { ...s.abrechnungen, [a.id]: neu } };
}
