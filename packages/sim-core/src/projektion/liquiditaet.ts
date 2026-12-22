/**
 * Liquidität (02 §1.8 `hud`, 03 S-27): Kontostand, Reichweite im Krisenfall, Reserve-Schwelle, Verlauf der letzten
 * 24 Monate und der Zeitraumabgleich des Kontoauszugs (Σ Buchungen = Δ Kontostand, AK-S27-1). Das Treuhandkonto kommt
 * nie vor (INV-24): Kaution gehört dem Mieter. Die Prognose als Band folgt in Z15, hier steht nur die Vergangenheit.
 */
import { buchungenImMonat } from '../buch/journal.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';

export const VERLAUF_MONATE = 24;

export interface Liquiditaet {
  kontostand: Kennzahl;
  /** Monate, die das Geld reicht, wenn keine Miete eingeht und alle Kosten weiterlaufen; `null` ohne Abfluss. */
  reichweite: Kennzahl | null;
  reserveSchwelle: Kennzahl;
  /** Girokonto am Ende jedes der letzten 24 Monate. */
  verlauf: Array<{ monat: MonthIndex; saldoCent: number }>;
  unterReserve: boolean;
  /** Durchschnittlicher monatlicher Abfluss im Krisenfall in Cent (positiv). */
  abflussCent: number;
}

const ABFLUSS_ARTEN: ReadonlySet<Buchung['art']> = new Set([
  'LEBENSHALTUNG',
  // Ohne Mieteingang fehlt auch die Vorauszahlung: der Eigentümer trägt das ganze Hausgeld (INV-36).
  'HAUSGELD_UMLAGEF',
  'HAUSGELD_NICHT_UMLAGEF',
  'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
]);

/** Krisenabfluss je Monat ohne Kapitaldienst: Lebenshaltung und das ganze Hausgeld samt Rücklage. */
function abflussImMonat(s: Spielstand, monat: MonthIndex): number {
  let x = 0;
  for (const b of buchungenImMonat(s.journal, monat)) if (ABFLUSS_ARTEN.has(b.art)) x += -b.betragCent;
  return x;
}

export function liquiditaet(s: Spielstand): Liquiditaet {
  const monat = s.uhr.monat;
  const kapitaldienst = Object.values(s.darlehen)
    .filter((d) => d.status === 'AUSGEZAHLT' && (d.stundungBis === undefined || d.stundungBis < monat))
    .reduce((a, d) => a + d.rateCent, 0);
  let summe = 0;
  let n = 0;
  for (let i = 1; i <= pw('liquiditaet.krise.mittelMonate'); i++) {
    const m = (monat - i) as MonthIndex;
    if (s.historie.some((h) => h.monat === m)) {
      summe += abflussImMonat(s, m);
      n += 1;
    }
  }
  const privatUndHaus = n > 0 ? Math.round(summe / n) : 0;
  const abfluss = privatUndHaus + kapitaldienst;

  const kontostand = abgeleitet({
    schluessel: 'liquiditaet.kontostand',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe('liquide', s.konten.giroCent, 'EUR')],
  });
  const reichweite =
    abfluss > 0
      ? abgeleitet({
          schluessel: 'liquiditaet.reichweite',
          einheit: 'ANZAHL',
          zeitbezug: 'EINMALIG',
          rechenart: 'quotient',
          rundung: 'keine',
          herleitung: [
            eingabe('liquide', s.konten.giroCent, 'EUR'),
            eingabe('abflussMonat', abfluss, 'EUR', '÷'),
          ],
        })
      : null;
  const reserve = abgeleitet({
    schluessel: 'liquiditaet.reserveSchwelle',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe('reserveSchwelle', s.einstellungen.reserveSchwelleCent, 'EUR')],
  });

  const verlauf = [...s.historie]
    .sort((a, b) => a.monat - b.monat)
    .slice(-VERLAUF_MONATE)
    .map((h) => ({ monat: h.monat, saldoCent: h.kontostandCent }));

  return {
    kontostand,
    reichweite,
    reserveSchwelle: reserve,
    verlauf,
    unterReserve: s.konten.giroCent < s.einstellungen.reserveSchwelleCent,
    abflussCent: abfluss,
  };
}

export interface ZeitraumAbgleich {
  summeCent: number;
  /** Kontostand am Ende des Zeitraums minus Kontostand davor. */
  deltaCent: number;
  gleich: boolean;
}

/** Saldo des Girokontos am Ende von `monat` (Summe aller Buchungen bis dahin). */
function saldoBis(s: Pick<Spielstand, 'journal'>, monat: MonthIndex): number {
  let x = 0;
  for (const b of s.journal) if (b.monat <= monat) x += b.betragCent;
  return x;
}

/** AK-S27-1: Σ Buchungen von `von` bis `bis` (einschließlich) gegen die Veränderung des Kontostands. */
export function zeitraumAbgleich(
  s: Pick<Spielstand, 'journal'>,
  von: MonthIndex,
  bis: MonthIndex,
): ZeitraumAbgleich {
  let summe = 0;
  for (const b of s.journal) if (b.monat >= von && b.monat <= bis) summe += b.betragCent;
  const delta = saldoBis(s, bis) - saldoBis(s, (von - 1) as MonthIndex);
  return { summeCent: summe, deltaCent: delta, gleich: summe === delta };
}
