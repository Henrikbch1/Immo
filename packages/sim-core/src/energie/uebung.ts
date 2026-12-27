/** Aufgaben der Übung „Energieausweis prüfen“: ein erzeugter Ausweis, in dem höchstens ein Fehler steckt. */
import { heizungstraeger } from '../gebaeude/bauteile.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { ausweisFuer, ENERGIEKLASSEN, type Energieausweis } from './ausweis.ts';

export const AUSWEIS_BEFUNDE = ['IN_ORDNUNG', 'ABGELAUFEN', 'KLASSE_FALSCH', 'TRAEGER_FEHLT'] as const;
export type AusweisBefund = (typeof AUSWEIS_BEFUNDE)[number];

export interface AusweisAufgabe {
  ausweis: Energieausweis;
  richtig: AusweisBefund;
  flaecheM2x100: number;
}

const BAUJAHRE = [1955, 1968, 1974, 1985, 1996, 2004, 2012, 2019] as const;

export function ausweisAufgabe(seed: string, runde: number, heute: MonthIndex): AusweisAufgabe {
  const z = strom(seed, 'BUILDING', 'ausweisuebung', runde);
  const schluessel = `uebung-${runde}`;
  const baujahr = BAUJAHRE[z.ganz(0, BAUJAHRE.length - 1, 0)] as number;
  const gut = ausweisFuer({
    seed,
    schluessel,
    baujahr,
    traeger: heizungstraeger(seed, schluessel, baujahr),
    heute,
  });
  const richtig = AUSWEIS_BEFUNDE[z.ganz(0, AUSWEIS_BEFUNDE.length - 1, 1)] as AusweisBefund;
  return {
    ausweis: mitFehler(gut, richtig, heute, z.ganz(1, 18, 2)),
    richtig,
    flaecheM2x100: z.ganz(38, 96, 3) * 100,
  };
}

function mitFehler(a: Energieausweis, f: AusweisBefund, heute: MonthIndex, monate: number): Energieausweis {
  if (f === 'ABGELAUFEN') {
    const gueltigBis = plusMonate(heute, -monate);
    return { ...a, gueltigBis, ausgestellt: plusMonate(gueltigBis, 1 - pw('energie.ausweis.gueltigMonate')) };
  }
  if (f === 'KLASSE_FALSCH') {
    // Zwei Klassen zu gut, bei den besten zwei zu schlecht: immer eindeutig daneben.
    const i = ENERGIEKLASSEN.indexOf(a.klasse);
    return { ...a, klasse: ENERGIEKLASSEN[i >= 2 ? i - 2 : i + 2] as Energieausweis['klasse'] };
  }
  return a;
}
