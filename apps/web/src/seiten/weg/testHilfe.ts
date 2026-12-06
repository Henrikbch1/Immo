import { plusMonate, type Spielstand, type Weg } from '@immo/sim-core';
import { imJanuar } from '../abrechnung/testHilfe.ts';

/** Jahr 2028: ein Antrag zur Sonderumlage liegt für die Versammlung im nächsten Monat vor. */
export function mitAntrag(): { s: Spielstand; weg: Weg } {
  const s = imJanuar();
  const weg = Object.values(s.weg)[0] as Weg;
  const neu: Weg = {
    ...weg,
    beschluesse: [
      {
        id: 'B-2028',
        art: 'SONDERUMLAGE',
        betragGesamtCent: weg.ruecklageSollCent,
        versammlung: plusMonate(s.uhr.monat, 1),
        faelligMonat: plusMonate(s.uhr.monat, 3),
      },
    ],
  };
  return { s: { ...s, weg: { ...s.weg, [weg.id]: neu } }, weg: neu };
}
