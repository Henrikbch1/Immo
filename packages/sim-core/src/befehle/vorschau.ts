/**
 * Folgenvorschau (02 §1.4, O-04): Was passiert, wenn dieser Befehl jetzt gilt? Der Befehl wird auf einer Kopie des
 * Spielstands angewendet (Zustände sind unveränderlich). Der Zufall ist eine reine Funktion von Seed, Strom und
 * Schlüssel und wird nirgends verbraucht, daher bleibt der Spielstand unberührt (INV-08, Hash vorher = nachher).
 */

import { type Zahlung, zahlungsplan } from '../akquise/select.ts';
import { type Cents, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { nettoNachLageCent } from '../spieler/leben.ts';
import type { Welt } from '../welt/typen.ts';
import { lebenshaltungCent } from '../wohnen/select.ts';
import { anwenden, type BefehlDaten, befehl, type Fehler, validieren } from './befehle.ts';
import { istIrreversibel } from './katalog.ts';

export interface Kernwerte {
  /** Kontostand jetzt. */
  liquiditaetCent: Cents;
  /** Kontostand, wenn alle offenen Zahlungen der Käufe (Nebenkosten, Kaufpreis abzüglich Darlehen) geflossen sind. */
  liquiditaetNachZahlungenCent: Cents;
  /** Monatlicher Überschuss: Netto minus Lebenshaltung minus Raten zugesagter und ausgezahlter Darlehen. */
  cfMonatCent: Cents;
  /** Monate, die das Konto nach allen offenen Zahlungen bei laufenden Ausgaben reicht; `null` ohne laufende Ausgaben. */
  reichweiteMonate: number | null;
}

export interface Vorschau {
  ok: boolean;
  fehler: Fehler[];
  warnungen: string[];
  irreversibel: boolean;
  vorher: Kernwerte;
  nachher: Kernwerte;
  /** Erster Monat, in dem der Befehl Geld bewegt. */
  wirkungAb: MonthIndex;
  zahlungen: Zahlung[];
}

/** Zahlungen aller Käufe, die noch nicht gebucht sind (Fälligkeitsmonat nicht vor dem aktuellen Monat). */
function offeneZahlungen(s: Spielstand, welt: Welt | null): Cents {
  let summe = 0;
  for (const dealId of Object.keys(s.deals)) {
    const d = s.deals[dealId];
    if (!d || d.ende || d.status === 'BESTAND') continue;
    const beurkundet = d.termine.beurkundet !== undefined;
    if (!beurkundet) continue;
    for (const z of zahlungsplan(s, dealId, welt)) {
      if (z.von >= s.uhr.monat) summe += z.betragCent;
    }
    const dar = d.darlehenId !== undefined ? s.darlehen[d.darlehenId] : undefined;
    if (dar && dar.status === 'ZUGESAGT') summe += dar.ursprungCent;
  }
  return cents(summe);
}

export function kernwerte(s: Spielstand, welt: Welt | null = null): Kernwerte {
  const raten = Object.values(s.darlehen).reduce((a, d) => a + d.rateCent, 0);
  const laufend = lebenshaltungCent(s) + raten;
  const giro = s.konten.giroCent;
  const nachZahlungen = giro + offeneZahlungen(s, welt);
  return {
    liquiditaetCent: cents(giro),
    liquiditaetNachZahlungenCent: cents(nachZahlungen),
    cfMonatCent: cents(nettoNachLageCent(s, s.uhr.monat) - laufend),
    reichweiteMonate: laufend > 0 ? Math.max(0, nachZahlungen) / laufend : null,
  };
}

/** Kauf, auf den sich der Befehl bezieht (bei `dealStarten` der neu entstandene). */
function dealIdVon(vorher: Spielstand, nachher: Spielstand, b: BefehlDaten): string | null {
  if ('dealId' in b) return b.dealId;
  if ('antragId' in b) return vorher.bank.antraege[b.antragId]?.dealId ?? null;
  if (b.typ === 'dealStarten') {
    return Object.keys(nachher.deals).find((id) => nachher.deals[id]?.angebotId === b.angebotId) ?? null;
  }
  return null;
}

export function vorschau(s: Spielstand, daten: BefehlDaten, welt: Welt | null = null): Vorschau {
  const b = befehl(s, daten);
  const vorher = kernwerte(s, welt);
  const fehler = validieren(s, b, welt);
  if (fehler) {
    return {
      ok: false,
      fehler: [fehler],
      warnungen: [],
      irreversibel: false,
      vorher,
      nachher: vorher,
      wirkungAb: s.uhr.monat,
      zahlungen: [],
    };
  }
  const nach = anwenden(s, b, welt);
  const dealId = dealIdVon(s, nach, daten);
  const deal = dealId !== null ? nach.deals[dealId] : undefined;
  const zahlungen = dealId !== null && deal ? zahlungsplan(nach, dealId, welt) : [];
  const dar = deal?.darlehenId !== undefined ? nach.darlehen[deal.darlehenId] : undefined;
  const fruehest = zahlungen.map((z) => z.von).sort((a, b) => a - b)[0];
  return {
    ok: true,
    fehler: [],
    warnungen: deal ? [...deal.warnungen] : [],
    irreversibel: istIrreversibel(nach, b),
    vorher,
    nachher: kernwerte(nach, welt),
    wirkungAb: fruehest ?? dar?.auszahlung ?? s.uhr.monat,
    zahlungen,
  };
}
