/** Nachrichten der Vermietung (Info und Entscheidung). */
import type { MonthIndex } from '../kern/kalender.ts';
import type { Nachricht, NachrichtCode } from '../speichern/spielstand.ts';

export function info(
  code: NachrichtCode,
  monat: MonthIndex,
  schluessel: string,
  params: Nachricht['params'],
): Nachricht {
  return {
    id: `${code}-${monat}-${schluessel}`,
    code,
    monat,
    params,
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  };
}

/** Entscheidung mit Optionen; hält „Weiter“ nicht an (Standardfolge „abwarten“, K-17). */
export function entscheidung(
  code: NachrichtCode,
  monat: MonthIndex,
  schluessel: string,
  params: Nachricht['params'],
  optionen: string[],
): Nachricht {
  return { ...info(code, monat, schluessel, params), status: 'OFFEN', optionen };
}
