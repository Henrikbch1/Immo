/**
 * Parameter der WEG (02 §2.10, Hausgeld). `weg.umlagequote` steht seit Z7 in `bank/parameter.ts`; hier kommt der Anteil
 * der Rücklagenzuführung dazu. Beides GESCHÄTZT (LR-42), bis die Wirtschaftspläne ausgewertet sind.
 */
import type { Parameter } from '../parameter/parameter.ts';

export type WegParameterId = 'weg.ruecklage.anteil';

export const WEG_PARAMETER: Record<WegParameterId, Parameter> = {
  'weg.ruecklage.anteil': {
    id: 'weg.ruecklage.anteil',
    titel: 'Anteil der Zuführung zur Instandhaltungsrücklage am Hausgeld',
    wert: 1_800,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: '02 §2.10 Hausgeld und Übersetzungstabelle; Zahlenwert Annahme Z8',
    stand: '2026-12-05',
    luecke: 'LR-42',
    hinweis: 'Ein Mittelwert. Die Rücklage ist nie umlagefähig und bleibt beim Eigentümer.',
  },
};
