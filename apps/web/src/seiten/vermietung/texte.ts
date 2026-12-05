import type { BewerberPruefung, EinheitStatus, Mietgrenze } from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import type { RisikoStufe } from './ansicht.ts';

export const BERUF_TEXT = {
  ANGESTELLT: 'angestellt',
  BEAMTER: 'verbeamtet',
  SELBSTSTAENDIG: 'selbständig',
  RENTNER: 'in Rente',
  STUDENT: 'Student',
  ARBEITSSUCHEND: 'arbeitsuchend',
} as const;

export const HAUSHALT_BEWERBER_TEXT = { SINGLE: 'Single', PAAR: 'Paar', FAMILIE: 'Familie' } as const;

export const PRUEFUNG_TEXT: Readonly<Record<BewerberPruefung, { titel: string; was: string }>> = {
  GEHALT: { titel: 'Gehalt', was: 'Gehaltsnachweis prüfen' },
  SCHUFA: { titel: 'SCHUFA', was: 'SCHUFA-Auskunft einholen' },
  VORVERMIETER: { titel: 'Vorvermieter', was: 'Vorvermieter nach Zahlungsverhalten fragen' },
};

export const RISIKO_TEXT: Readonly<Record<RisikoStufe, string>> = {
  NIEDRIG: 'niedrig',
  MITTEL: 'mittel',
  HOCH: 'hoch',
  UNKLAR: 'unklar',
};

export const EINHEIT_STATUS_TEXT: Readonly<Record<EinheitStatus, string>> = {
  LEER_HERRICHTUNG: 'leer, wird hergerichtet',
  INSERIERT: 'inseriert, Bewerber kommen',
  AUSWAHL: 'Bewerber ausgewählt',
  VERTRAG: 'vermietet, Mietbeginn steht aus',
  AKTIV: 'vermietet',
};

/** Satz zur Mietpreisbremse der Einheit (Grenze, Ausnahme, Stand). */
export function grenzeText(g: Mietgrenze, regionName: string): string {
  if (g.regel === 'UNGEPRUEFT') {
    return `Für ${regionName} ist das Mietrecht noch nicht erfasst. Das Spiel setzt deshalb keine Grenze an (${g.stand}).`;
  }
  if (g.regel === 'KEINE') {
    return g.ausnahme === 'NEUBAU'
      ? `Neubau ist von der Mietpreisbremse ausgenommen. Die ortsübliche Vergleichsmiete liegt bei ${euro(g.vergleichsmieteCent, true)} (Stand ${g.stand}).`
      : `In ${regionName} gilt die Mietpreisbremse nicht (Stand ${g.stand}). Die ortsübliche Vergleichsmiete liegt bei ${euro(g.vergleichsmieteCent, true)}.`;
  }
  const grenze = euro(g.grenzeCent ?? 0, true);
  return g.ausnahme === 'VORMIETE'
    ? `In ${regionName} gilt die Mietpreisbremse (Stand ${g.stand}). Weil die Vormiete höher war, darfst du bis ${grenze} verlangen.`
    : `In ${regionName} gilt die Mietpreisbremse (Stand ${g.stand}). Du darfst höchstens ${grenze} kalt verlangen, die Vergleichsmiete liegt bei ${euro(g.vergleichsmieteCent, true)}.`;
}
