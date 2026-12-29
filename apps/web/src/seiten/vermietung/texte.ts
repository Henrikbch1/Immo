import type { BewerberPruefung, EinheitStatus, MietartWahl, Mietgrenze } from '@immo/sim-core';
import { formatMonatLang } from '@immo/ui';
import { euro } from '../../spiel/texte.ts';

/** Stichtag der Regel als „Dezember 2026“; Hinweise ohne Datum bleiben, wie sie sind. */
function standText(stand: string): string {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(stand);
  return m ? formatMonatLang(Number(m[1]), Number(m[2])) : stand;
}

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

export const EINHEIT_STATUS_TEXT: Readonly<Record<EinheitStatus, string>> = {
  LEER_HERRICHTUNG: 'leer, wird hergerichtet',
  SELBST: 'von dir bewohnt',
  INSERIERT: 'inseriert, Bewerber kommen',
  AUSWAHL: 'Bewerber ausgewählt',
  VERTRAG: 'vermietet, Mietbeginn steht aus',
  AKTIV: 'vermietet',
  KUENDIGUNG: 'vermietet, Kündigung läuft',
  RAEUMUNG: 'Räumungsverfahren läuft',
  AUSZUG: 'Mieter zieht aus',
};

/** Satz zur Mietpreisbremse der Einheit (Grenze, Ausnahme, Stand). */
export function grenzeText(g: Mietgrenze, regionName: string): string {
  if (g.regel === 'UNGEPRUEFT') {
    return `Für ${regionName} ist das Mietrecht noch nicht erfasst. Das Spiel setzt deshalb keine Grenze an (${g.stand}).`;
  }
  if (g.regel === 'KEINE') {
    if (g.ausnahme === 'MODERNISIERUNG')
      return `Die erste Vermietung nach einer umfassenden Modernisierung ist von der Mietpreisbremse ausgenommen. Die ortsübliche Vergleichsmiete liegt geschätzt bei ${euro(g.vergleichsmieteCent, true)} (Stand ${standText(g.stand)}).`;
    return g.ausnahme === 'NEUBAU'
      ? `Neubau ist von der Mietpreisbremse ausgenommen. Die ortsübliche Vergleichsmiete liegt geschätzt bei ${euro(g.vergleichsmieteCent, true)} (Stand ${standText(g.stand)}).`
      : `In ${regionName} gilt die Mietpreisbremse nicht (Stand ${standText(g.stand)}). Die ortsübliche Vergleichsmiete liegt geschätzt bei ${euro(g.vergleichsmieteCent, true)}.`;
  }
  const grenze = euro(g.grenzeCent ?? 0, true);
  return g.ausnahme === 'VORMIETE'
    ? `In ${regionName} gilt die Mietpreisbremse (Stand ${standText(g.stand)}). Weil die Vormiete höher war, darfst du im Spiel bis ${grenze} verlangen.`
    : `In ${regionName} gilt die Mietpreisbremse (Stand ${standText(g.stand)}). Im Spiel darfst du höchstens ${grenze} kalt verlangen, die Vergleichsmiete liegt geschätzt bei ${euro(g.vergleichsmieteCent, true)}.`;
}

/** Herkunft der Regel für die Anzeige unter dem Mietband: Rechtsgrundlage und, falls vorhanden, das Konfliktfeld. */
export function herkunftText(g: Mietgrenze): string | null {
  if (!g.quelle) return null;
  return `Quelle: ${g.quelle}, Stand ${standText(g.stand)}. Die Vergleichsmiete ist geschätzt aus der Marktmiete der Region.`;
}

export type Mietart = 'STANDARD' | 'STAFFEL' | 'INDEX';

export const MIETART_TITEL: Readonly<Record<Mietart, string>> = {
  STANDARD: 'Standardvertrag',
  STAFFEL: 'Staffelmiete',
  INDEX: 'Indexmiete',
};

/** Was die Art später erlaubt und was sie ausschließt. */
export const MIETART_FOLGE: Readonly<Record<Mietart, string>> = {
  STANDARD:
    'Du kannst die Miete bis zur Vergleichsmiete anheben, frühestens alle 15\u00a0Monate. Der Mieter muss zustimmen.',
  STAFFEL:
    'Die Miete steigt jedes Jahr von selbst um einen festen Betrag. Solange die Staffel läuft, ist jede andere Erhöhung ausgeschlossen, auch nach einer Modernisierung.',
  INDEX:
    'Die Miete folgt den Verbraucherpreisen. Du erklärst die Anpassung höchstens einmal im Jahr, der Mieter muss nicht zustimmen. Eine Erhöhung auf die Vergleichsmiete ist ausgeschlossen.',
};

export const INDEX_DECKEL_STAND =
  'Der Bundestag hat das am 17. Dezember 2026 beschlossen, der Bundesrat muss noch zustimmen. Das Spiel rechnet schon damit.';

/** Die vereinbarte Art der Miete als Satz. */
export function mietartText(w: MietartWahl | undefined): string {
  if (w === undefined) return 'Standardvertrag ohne vereinbarte Erhöhungen.';
  if (w.art === 'INDEX') return 'Indexmiete: Die Miete folgt den Verbraucherpreisen.';
  return `Staffelmiete: jedes Jahr ${euro(w.schrittCent, true)} mehr, ${w.jahre === 1 ? 'ein Jahr' : `${w.jahre}\u00a0Jahre`} lang.`;
}
