/**
 * Schwellen der Linsen-Einstufung in der Portfolio-Übersicht (03 S-20, Z14). Reine Spielmechanik: wo „gut“, „Achtung“
 * und „kritisch“ beginnen, ist eine Entscheidung des Spiels und kein Rechtswert (DESIGN, ADR 0009).
 */
import type { Parameter } from '../parameter/parameter.ts';

const STAND = '2026-12-07';
const QUELLE = '03 S-20 (Linsen); Schwelle Annahme Z14';

export type PortfolioParameterId =
  | 'portfolio.linse.cashflow.kritisch'
  | 'portfolio.linse.leerstand.achtung'
  | 'portfolio.linse.beleihung.achtung'
  | 'portfolio.linse.beleihung.kritisch'
  | 'portfolio.linse.bindungsende.monate'
  | 'portfolio.linse.zustand.achtung'
  | 'portfolio.linse.risiko.kritisch'
  | 'portfolio.linse.wert.rueckgang.kritisch'
  | 'portfolio.linse.steuer.ueberschuss.achtung'
  | 'portfolio.klumpen.region.achtung'
  | 'portfolio.klumpen.bank.achtung'
  | 'portfolio.klumpen.bindungsende.achtung';

function p(
  id: PortfolioParameterId,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  hinweis?: string,
): [PortfolioParameterId, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status: 'DESIGN',
      quelle: QUELLE,
      stand: STAND,
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

export const PORTFOLIO_PARAMETER = Object.fromEntries([
  p(
    'portfolio.linse.cashflow.kritisch',
    'Monatlicher Verlust nach Finanzierung, ab dem die Linse Cashflow „kritisch“ zeigt',
    30_000,
    'cent',
  ),
  p('portfolio.linse.leerstand.achtung', 'Anteil leerer Einheiten ab „Achtung“', 1_500, 'bp'),
  p('portfolio.linse.beleihung.achtung', 'Beleihung (Restschuld zu Marktwert) ab „Achtung“', 8_000, 'bp'),
  p('portfolio.linse.beleihung.kritisch', 'Beleihung (Restschuld zu Marktwert) ab „kritisch“', 9_000, 'bp'),
  p(
    'portfolio.linse.bindungsende.monate',
    'Monate bis zum Ende der Zinsbindung, ab denen „Achtung“ gilt',
    24,
    'monate',
  ),
  p(
    'portfolio.linse.zustand.achtung',
    'Geschätzter Bauteilzustand (0 bis 100) unter dem „Achtung“ gilt',
    40,
    'anzahl',
  ),
  p('portfolio.linse.risiko.kritisch', 'Risikopunkte ab „kritisch“ (ab einem Punkt „Achtung“)', 3, 'anzahl'),
  p(
    'portfolio.linse.wert.rueckgang.kritisch',
    'Wertrückgang seit Kauf, ab dem die Linse Wert „kritisch“ zeigt',
    500,
    'bp',
  ),
  p(
    'portfolio.linse.steuer.ueberschuss.achtung',
    'Überschuss aus Vermietung im Jahr, ab dem die Linse Steuern „Achtung“ zeigt',
    100_000,
    'cent',
  ),
  p('portfolio.klumpen.region.achtung', 'Anteil einer Region am Marktwert ab „Klumpen“', 5_000, 'bp'),
  p('portfolio.klumpen.bank.achtung', 'Anteil einer Bank an der Restschuld ab „Klumpen“', 6_000, 'bp'),
  p(
    'portfolio.klumpen.bindungsende.achtung',
    'Anteil der Restschuld, dessen Zinsbindung in den nächsten zwölf Monaten endet, ab „Klumpen“',
    4_000,
    'bp',
  ),
]) as Record<PortfolioParameterId, Parameter>;
