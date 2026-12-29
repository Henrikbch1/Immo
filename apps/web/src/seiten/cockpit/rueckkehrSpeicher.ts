import { lokalerSpeicher } from '../../spiel/lokal.ts';

/** „Wo du warst“ an oder aus, auf diesem Gerät. Eigene Datei, damit die Einstellungen nicht die Berichte laden. */
export const rueckkehrSpeicher = lokalerSpeicher('immo.rueckkehr', { an: true });
