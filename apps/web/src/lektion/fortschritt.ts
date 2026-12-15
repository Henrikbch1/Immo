/** Fortschritt der Lektionen (S-35, Z20 T3): je Lektion abgeschlossen und ob die Abschlussfrage beim ersten Mal stimmte. */
import { lokalerSpeicher } from '../spiel/lokal.ts';

export interface LektionErgebnis {
  abgeschlossen: boolean;
  ersteAntwortRichtig: boolean;
}
export interface LektionFortschritt {
  lektionen: Record<string, LektionErgebnis>;
}

export const lektionSpeicher = lokalerSpeicher<LektionFortschritt>('immo.lektionen', { lektionen: {} });

export function meldeLektion(id: string, richtig: boolean) {
  lektionSpeicher.aendere((f) => {
    const alt = f.lektionen[id];
    return {
      lektionen: {
        ...f.lektionen,
        [id]: { abgeschlossen: true, ersteAntwortRichtig: alt ? alt.ersteAntwortRichtig : richtig },
      },
    };
  });
}
