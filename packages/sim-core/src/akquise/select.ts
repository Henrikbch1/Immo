/**
 * Lesesicht auf die Akquise (02 §2.4): laufende Prüfungen und Folgenvorschau eines Prüfschritts für die UI.
 * Liest nur `wissen`, Kontostand und Parameter, nie `wahr`.
 */
import type { Angebot } from '../angebote/typen.ts';
import { type BefehlDaten, befehlsId, type Fehler } from '../befehle/befehle.ts';
import { type Cents, cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { BuchungsArt, Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { pruefDauer, pruefEinheiten, pruefFehler, pruefKosten, ueberMakler } from './aufdeckung.ts';
import {
  type DealBefehl,
  dealFehler,
  knkFuer,
  type OffenesGegenangebot,
  offenesGegenangebot,
} from './kaufprozess.ts';
import { akquiseParameter } from './parameter.ts';
import type { Deal, Gebot, KaufErwartung, PruefArt, Pruefauftrag } from './typen.ts';

/** Angebote, zu denen der Spieler Wissen hat (auch weggekaufte), sortiert. */
export function angebotIdsMitWissen(s: Pick<Spielstand, 'wissen'>): string[] {
  return Object.keys(s.wissen).sort();
}

/** Laufende Prüfaufträge eines Angebots (leer, wenn keine). */
export function laufendePruefungen(
  s: Pick<Spielstand, 'wissen'>,
  angebotId: string,
): readonly Pruefauftrag[] {
  return s.wissen[angebotId]?.laufend ?? [];
}

export interface PruefVorschau {
  art: PruefArt;
  kostenCent: Cents;
  /** Dauer in Monaten: Ergebnis frühestens/spätestens so viele Monate nach Beauftragung. */
  dauerMin: number;
  dauerMax: number;
  /** null: jetzt beauftragbar; sonst der Grund (gleicher Code wie beim Befehl). */
  fehler: Fehler | null;
}

/** Folgenvorschau eines Prüfschritts (Kosten, Dauer, ob er jetzt möglich ist). */
export function pruefVorschau(s: Spielstand, angebotId: string, art: PruefArt): PruefVorschau {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  const einheiten = pruefEinheiten(a);
  const { min, max } = pruefDauer(art, undefined, einheiten);
  return {
    art,
    kostenCent: pruefKosten(art, undefined, einheiten, ueberMakler(a)),
    dauerMin: min,
    dauerMax: max,
    fehler: pruefFehler(s, angebotId, art),
  };
}

// ---------------------------------------------------------------------------------------------
// Kaufprozess (Z7 T3)
// ---------------------------------------------------------------------------------------------

/** Was die Oberfläche von einem Kauf sieht: alles aus dem Deal außer `verdeckt` (INV-09). */
export interface DealSicht {
  id: string;
  angebotId: string;
  status: Deal['status'];
  unter: Deal['unter'];
  seit: MonthIndex;
  gebote: readonly Gebot[];
  einigungCent?: Cents;
  /** Gegenangebot, das du jetzt noch annehmen kannst. */
  gegenangebot: OffenesGegenangebot | null;
  termine: Deal['termine'];
  warnungen: Deal['warnungen'];
  antragIds: readonly string[];
  darlehenId?: string;
  erwartung?: KaufErwartung;
  ende?: Deal['ende'];
  /** Welche Schritte jetzt möglich sind (gleiche Prüfung wie der Befehl). */
  aktionen: { bieten: boolean; gegenangebotAnnehmen: boolean; beurkunden: boolean; abbrechen: boolean };
}

function probe(s: Spielstand, daten: BefehlDaten, welt: Welt | null): boolean {
  const b = { ...daten, id: befehlsId(s), monat: s.uhr.monat } as DealBefehl;
  return dealFehler(s, b, welt) === null;
}

export function dealIds(s: Pick<Spielstand, 'deals'>): string[] {
  return Object.keys(s.deals).sort();
}

/** Sicht auf einen Kauf; wirft bei unbekannter Id. Gibt `verdeckt` nie heraus. */
export function dealSicht(s: Spielstand, dealId: string, welt: Welt | null = null): DealSicht {
  if (!Object.hasOwn(s.deals, dealId)) throw new RangeError(`Kauf unbekannt: ${dealId}`);
  const d = s.deals[dealId] as Deal;
  return {
    id: d.id,
    angebotId: d.angebotId,
    status: d.status,
    unter: d.unter,
    seit: d.seit,
    gebote: d.gebote,
    ...(d.einigungCent !== undefined ? { einigungCent: d.einigungCent } : {}),
    gegenangebot: offenesGegenangebot(d, s.uhr.monat),
    termine: d.termine,
    warnungen: d.warnungen,
    antragIds: d.antragIds,
    ...(d.darlehenId !== undefined ? { darlehenId: d.darlehenId } : {}),
    ...(d.erwartung ? { erwartung: d.erwartung } : {}),
    ...(d.ende ? { ende: d.ende } : {}),
    aktionen: {
      bieten: probe(s, { typ: 'kaufangebot', dealId, preisCent: 1 }, welt),
      gegenangebotAnnehmen: probe(s, { typ: 'gegenangebotAnnehmen', dealId }, welt),
      beurkunden: probe(s, { typ: 'beurkunden', dealId }, welt),
      abbrechen: probe(s, { typ: 'dealAbbrechen', dealId }, welt),
    },
  };
}

export interface Zahlung {
  von: MonthIndex;
  bis: MonthIndex;
  art: BuchungsArt;
  betragCent: Cents;
}

/**
 * Wann wie viel Geld fließt (Bandbreite aus den Dauer-Spannen, ohne Zufall). Basis: vereinbarter Preis, sonst das
 * letzte Gebot, sonst der Angebotspreis. Vor dem Termin ist es die früheste und späteste Möglichkeit, danach der
 * feste Monat. Nebenkosten brauchen die Welt (Bundesland), ohne sie fehlen diese Zeilen.
 */
export function zahlungsplan(s: Spielstand, dealId: string, welt: Welt | null = null): Zahlung[] {
  if (!Object.hasOwn(s.deals, dealId)) throw new RangeError(`Kauf unbekannt: ${dealId}`);
  const d = s.deals[dealId] as Deal;
  const a = s.angebote[d.angebotId] as Angebot;
  const p = akquiseParameter();
  const preis = d.einigungCent ?? d.gebote.at(-1)?.preisCent ?? a.preisCent;
  const entwurf = d.termine.entwurfFertig ?? plusMonate(s.uhr.monat, 1 + p.dauerNotar);
  const beurkundetFruehest =
    d.termine.beurkundet ?? plusMonate(s.uhr.monat, Math.max(0, entwurf - s.uhr.monat));
  const beurkundetSpaetest = d.termine.beurkundet ?? plusMonate(beurkundetFruehest, p.fristBeurkundung);
  const plan: Zahlung[] = [];
  const knk = knkFuer(a, preis, welt, d.termine.beurkundet ?? beurkundetFruehest);
  if (knk) {
    const von = d.termine.knkFaellig ?? plusMonate(beurkundetFruehest, p.dauerKnkNachBeurkundung);
    const bis = d.termine.knkFaellig ?? plusMonate(beurkundetSpaetest, p.dauerKnkNachBeurkundung);
    for (const [art, k] of [
      ['GREST', knk.grest],
      ['NOTAR_GRUNDBUCH', knk.notarGrundbuch],
      ['MAKLER_KAUF', knk.makler],
    ] as const) {
      if (k.wert !== 0) plan.push({ von, bis, art, betragCent: cents(-k.wert) });
    }
  }
  plan.push({
    von: d.termine.kaufpreisFaellig ?? plusMonate(beurkundetFruehest, p.dauerFaelligkeitMin),
    bis: d.termine.kaufpreisFaellig ?? plusMonate(beurkundetSpaetest, p.dauerFaelligkeitMax),
    art: 'KAUFPREIS',
    betragCent: cents(-preis),
  });
  return plan;
}
