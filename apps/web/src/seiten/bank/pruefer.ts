/** Ein Preis neben deiner Finanzierungsbestätigung (Z24): für Marktfilter, Exposé und Gebot. Warnt nur, sperrt nie. */
import {
  type Angebot,
  abstandZurBestaetigung,
  type BestaetigungAbstand,
  type Cents,
  type GueltigeBestaetigung,
  gueltigeBestaetigungen,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/bankNamen.ts';

/** Passt ein Preis zu deinen gültigen Bestätigungen? `null`, wenn du keine hast. */
export type BestaetigungsPruefer = (a: Angebot, preisCent: number) => BestaetigungAbstand | null;

export function bestaetigungsPruefer(s: Spielstand, welt: Welt | null): BestaetigungsPruefer | null {
  const gueltige: GueltigeBestaetigung[] = gueltigeBestaetigungen(s, welt);
  if (gueltige.length === 0) return null;
  return (a, preisCent) => abstandZurBestaetigung(gueltige, a, preisCent as Cents, welt, s.uhr.monat);
}

/** Ein Preis neben deiner Bestätigung, für Exposé und Gebot. `was` beginnt den Satz, etwa „Der Preis“ oder „Das Gebot“. */
export function bestaetigungSatz(was: string, x: BestaetigungAbstand): string {
  const brief = `deiner Finanzierungsbestätigung der ${bankName(x.bankId)}`;
  if (x.passt) return `${was} passt zu ${brief}. Du bräuchtest ${euro(x.darlehenCent, true)} Darlehen.`;
  if (x.darlehenFehltCent > 0)
    return `${was} liegt über ${brief}. Mit den Kaufnebenkosten fehlen ${euro(x.darlehenFehltCent, true)}, die du zusätzlich selbst mitbringen müsstest.`;
  return `${was} liegt ${euro(-x.abstandCent, true)} über dem Kaufpreis in ${brief}.`;
}

/** Kurzform für den Gebotsdialog, wo der Satz bei jeder Möglichkeit steht. */
export function bestaetigungKurz(x: BestaetigungAbstand): string {
  if (x.passt)
    return 'Passt zu deiner Finanzierungsbestätigung. Der Verkäufer gibt das Objekt deshalb seltener an jemand anderen.';
  return `Liegt über deiner Finanzierungsbestätigung, dir fehlen ${euro(Math.max(x.darlehenFehltCent, -x.abstandCent), true)}. Bieten kannst du trotzdem.`;
}
