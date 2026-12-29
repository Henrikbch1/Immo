/**
 * Zeitbudget (02 §2.7, INV-31): Aktionspunkte (AP) je Monat, AP-Kosten je Befehl und Zeitbedarf je Objekt. AP sind
 * Spielmechanik und keine Aussage über reale Arbeitszeit (DESIGN, L-32). Ein Befehl über dem Budget wird verweigert,
 * nie gekappt (INV-31); nicht verbrauchte AP verfallen bis auf den Übertrag `player.ap.uebertrag.max`.
 */
import type { Befehl, BefehlTyp, Fehler } from '../befehle/befehle.ts';
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { AUFGABEN, type Delegation, delegationOrNull, uebernommeneAufgaben } from './delegation.ts';
import { apNachLage } from './leben.ts';
import { AP_KOSTEN } from './zeitParameter.ts';

const EINS = 10_000;

export interface ZeitZustand {
  /** Freie Aktionspunkte im laufenden Monat. */
  apFrei: number;
  /** Beauftragte Dienstleister je Objekt. */
  delegiert: Record<string, Delegation>;
}

export function leereZeit(budget: number): ZeitZustand {
  return { apFrei: budget, delegiert: {} };
}

/** AP-Budget je Monat aus der Beschäftigung (vor Abzug des Objekt-Zeitbedarfs). */
export function apBudgetGrundlage(s: Pick<Spielstand, 'spieler'>): number {
  return s.spieler.beschaeftigung === 'SELBSTAENDIG'
    ? pw('player.ap.budget.SELBSTAENDIG')
    : pw('player.ap.budget.ANGESTELLT');
}

/** AP-Kosten eines Befehlstyps (0 für Befehle ohne Eintrag). */
export function apKostenTyp(typ: BefehlTyp): number {
  if (!Object.hasOwn(AP_KOSTEN, typ)) return 0;
  return pw(`player.ap.kosten.${typ as keyof typeof AP_KOSTEN}`);
}

/** AP-Kosten eines Befehls. `folge` ist der Befehl, den eine Ereignis-Entscheidung auslöst (sonst nur diese Entscheidung selbst: 0). */
export function apKosten(b: Befehl, folge: Befehl | null = null): number {
  if (b.typ === 'ereignisEntscheiden') return folge ? apKostenTyp(folge.typ) : 0;
  return apKostenTyp(b.typ);
}

/** Zeitbedarf eines Objekts je Monat: Sockel plus je Einheit, gemindert um den Anteil der übernommenen Aufgaben. */
export function objektZeitbedarf(
  s: Pick<Spielstand, 'einheiten'>,
  objektId: string,
  delegiert: Delegation | undefined,
): number {
  // Wo du selbst wohnst, gibt es keinen Mieter zu betreuen (Z29).
  const einheiten = Object.values(s.einheiten).filter(
    (e) => e.objektId === objektId && e.status !== 'SELBST',
  ).length;
  const roh = pw('player.ap.objekt.basis') + pw('player.ap.objekt.jeEinheit') * einheiten;
  if (!delegiert) return roh;
  return roh - apErsparnis(roh, delegiert);
}

/** AP, die ein Dienstleister dem Objekt abnimmt. */
export function apErsparnis(roh: number, delegiert: Delegation): number {
  let anteilBp = 0;
  for (const a of AUFGABEN) {
    if (uebernommeneAufgaben(delegiert.rolle).includes(a)) anteilBp += pw(`player.ap.aufgabe.${a}`);
  }
  return Math.min(roh, roundHalfAwayFromZero((roh * anteilBp) / EINS));
}

/** AP je Monat für die Verwaltung aller Objekte, die dir gehören. */
export function verwaltungsBedarf(s: Spielstand): number {
  let summe = 0;
  for (const id of Object.keys(s.objekte).sort()) summe += objektZeitbedarf(s, id, delegationOrNull(s, id));
  return summe;
}

/**
 * Budget für den nächsten Monat: Grundlage minus Verwaltungsbedarf plus Übertrag (höchstens `uebertrag.max`). Das Netto
 * fällt nie unter `player.ap.mindest`: sonst könnte ein großer Bestand das Budget dauerhaft auf 0 drücken, und du
 * könntest weder delegieren noch Pflichten wie die Steuererklärung erledigen (Review Z13).
 */
export function naechstesBudget(s: Spielstand, monat: MonthIndex = s.uhr.monat): number {
  const netto = Math.max(
    pw('player.ap.mindest'),
    apBudgetGrundlage(s) + apNachLage(s, monat) - verwaltungsBedarf(s),
  );
  return netto + Math.min(Math.max(s.zeit.apFrei, 0), pw('player.ap.uebertrag.max'));
}

/** INV-31: ein Befehl über dem Budget wird verweigert, nie gekappt. */
export function apPruefen(s: Pick<Spielstand, 'zeit'>, kosten: number): Fehler | null {
  if (kosten > s.zeit.apFrei) return { code: 'AP_REICHT_NICHT', params: { kosten, frei: s.zeit.apFrei } };
  return null;
}
