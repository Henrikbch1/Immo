/**
 * PS7 Portfoliobetrachtung (02 §2.6, research/10 §2.4 P7, Z15). Greift nur, wenn die Haushaltsrechnung (PS5) eine Unterdeckung
 * zeigt und ein Bestand vorhanden ist. Sie trägt den Kauf, wenn jedes Bestandsobjekt unter der Beleihungsschwelle liegt, die
 * Gesamtbeleihung samt neuem Objekt die Grenze nicht überschreitet und der Cashflow des Portfolios zum Vertragszins nicht
 * negativ ist. Alle drei Kriterien sind Spielannahmen (LR-19, GESCHÄTZT). PS7 ersetzt PS3, PS4, PS6 nie (INV-14): sie
 * hebt nur die Unterdeckung aus PS5 auf. Rein und zufallsfrei (INV-10).
 */
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { monatsrate } from '../kalkulation/darlehen.ts';
import { type Bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Bank, Grund } from './typen.ts';

const EINS = 10_000;

export interface PortfolioErgebnis {
  traegt: boolean;
  /** Bei `traegt`: ein Hinweis `PORTFOLIO_TRAEGT`; sonst die verletzten Kriterien. Jeder Grund trägt Zahlen (INV-10). */
  gruende: Grund[];
  /** Kriterien einzeln, für die Checkliste der Bank-Seite (03 S-29). */
  kriterien: {
    objekteUnterSchwelle: boolean;
    gesamtBeleihungOk: boolean;
    einkommenOk: boolean;
    cashflowOk: boolean;
  };
  zahlen: {
    hoechsteBeleihungBp: number;
    schwelleBp: number;
    gesamtBeleihungBp: number;
    gesamtMaxBp: number;
    schuldenNachKaufCent: number;
    schuldenGrenzeCent: number;
    portfolioCashflowMonatCent: number;
  };
}

/** Beleihung eines Bestandsobjekts in Basispunkten des Bezugswerts; null, wenn Restschuld oder Marktwert fehlen. */
function beleihungObjekt(
  o: AntragEingabe['bestand'][number],
  bank: Bank,
): { bp: number; restschuld: number; bezug: number } | null {
  if (o.restschuldCent === undefined || o.marktwertCent === undefined) return null;
  const faktor = pw('bank.portfolio.bezug') === 1 ? bank.werte.bwFaktorBp : EINS;
  const bezug = Math.max(1, roundHalfAwayFromZero((o.marktwertCent * faktor) / EINS));
  return { bp: Math.floor((o.restschuldCent * EINS) / bezug), restschuld: o.restschuldCent, bezug };
}

/**
 * `portfolioTraegt`: trägt der Bestand den Antrag? `ueberschussMonatCent` und `anrechenbareMieteNeuMonatCent` kommen aus der
 * Haushaltsrechnung (PS4 und PS5), `sollzinsBp` aus PS8 (Vertragszins des neuen Darlehens).
 */
export function portfolioTraegt(
  a: AntragEingabe,
  bank: Bank,
  neu: { sollzinsBp: Bp; anrechenbareMieteMonatCent: number; marktwertCent: number },
): PortfolioErgebnis {
  const schwelle = pw('bank.portfolio.beleihungSchwelleBp');
  const gesamtMax = pw('bank.portfolio.gesamtLtvMaxBp');
  let hoechste = 0;
  let restschuld = 0;
  let marktwert = 0;
  let unbekannt = false;
  for (const o of a.bestand) {
    const b = beleihungObjekt(o, bank);
    if (!b) {
      unbekannt = true;
      continue;
    }
    hoechste = Math.max(hoechste, b.bp);
    restschuld += b.restschuld;
    marktwert += o.marktwertCent as number;
  }
  // Zugesagte Darlehen laufender Käufe zählen als Schuld; ihr Objekt gehört noch nicht zum Bestand (vorsichtig).
  restschuld += a.zugesagtCent ?? 0;
  const objekteOk = !unbekannt && a.bestand.length > 0 && hoechste < schwelle;

  const gesamtNenner = Math.max(1, marktwert + neu.marktwertCent);
  const gesamtBp = Math.floor(((restschuld + a.darlehenWunschCent) * EINS) / gesamtNenner);
  const gesamtOk = gesamtBp <= gesamtMax;

  // Schulden nach dem Kauf höchstens Vielfaches des Jahresnetto (R-02, INV-11).
  const schuldenNachKauf = restschuld + a.darlehenWunschCent;
  const schuldenGrenze = a.person.nettoMonatCent * 12 * pw('bank.portfolio.einkommensVielfaches');
  const einkommenOk = schuldenNachKauf <= schuldenGrenze;

  const cfBestand = a.bestand.reduce(
    (s, o) => s + o.nkmIstMonatCent - o.kapitaldienstMonatCent - o.nuKostenMonatCent,
    0,
  );
  const cfNeu =
    neu.anrechenbareMieteMonatCent - monatsrate(a.darlehenWunschCent, neu.sollzinsBp, a.anfTilgungBp);
  const cf = cfBestand + cfNeu;
  const cfOk = cf >= 0;

  const zahlen = {
    hoechsteBeleihungBp: hoechste,
    schwelleBp: schwelle,
    gesamtBeleihungBp: gesamtBp,
    gesamtMaxBp: gesamtMax,
    schuldenNachKaufCent: schuldenNachKauf,
    schuldenGrenzeCent: schuldenGrenze,
    portfolioCashflowMonatCent: cf,
  };
  const g = (code: Grund['code']): Grund => ({ code, zahlen: { ...zahlen } });
  const traegt = objekteOk && gesamtOk && einkommenOk && cfOk;
  const gruende: Grund[] = [];
  if (traegt) gruende.push(g('PORTFOLIO_TRAEGT'));
  else {
    if (!objekteOk) gruende.push(g('PORTFOLIO_BELEIHUNG_OBJEKT'));
    if (!gesamtOk) gruende.push(g('PORTFOLIO_GESAMTBELEIHUNG'));
    if (!einkommenOk) gruende.push(g('PORTFOLIO_EINKOMMEN'));
    if (!cfOk) gruende.push(g('PORTFOLIO_CASHFLOW'));
  }
  return {
    traegt,
    gruende,
    kriterien: {
      objekteUnterSchwelle: objekteOk,
      gesamtBeleihungOk: gesamtOk,
      einkommenOk,
      cashflowOk: cfOk,
    },
    zahlen,
  };
}
