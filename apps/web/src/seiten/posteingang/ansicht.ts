import {
  type BefehlDaten,
  befehlsId,
  folgebefehl,
  type Nachricht,
  type Spielstand,
  vorschau,
  type Welt,
} from '@immo/sim-core';
import type { PostFilter } from '../../spiel/auswertung.ts';
import { euro, FEHLER_TEXTE, optionText } from '../../spiel/texte.ts';

export const REITER: Record<PostFilter, string> = {
  offen: 'Zu entscheiden',
  info: 'Info',
  erledigt: 'Erledigt',
  verpasst: 'Verpasst',
};

export const LEER: Record<PostFilter, string> = {
  offen: 'Keine offenen Entscheidungen. Du kannst den Monat abschließen.',
  info: 'Keine Nachrichten.',
  erledigt: 'Noch nichts entschieden.',
  verpasst: 'Noch nichts verpasst.',
};

export function einzelKnopfText(n: Nachricht, option: string): string {
  if (option === 'ok') {
    if (n.code === 'BANK_ANTWORT') return 'Absage der Bank zur Kenntnis nehmen';
    if (n.code === 'BANK_RUECKFRAGE') return 'Rückfrage der Bank zur Kenntnis nehmen';
    return 'Zur Kenntnis nehmen';
  }
  return optionText(option);
}

const FOLGE_CODES: readonly Nachricht['code'][] = [
  'MIETER_VERZUG',
  'MIETER_AUSFALL',
  'MIETERHOEHUNG_ABGELEHNT',
];

/**
 * Folge einer Antwort in einem Satz (K-17, O-04): Kosten aus der Folgenvorschau des Kerns, Hinweis zur Rücknahme oder der
 * Grund, warum die Antwort jetzt nicht geht. Für Antworten ohne Befehl („abwarten“, „verzichten“) die Standardfolge.
 * Die Vorschau ändert den Spielstand nicht (INV-08).
 */
export function optionFolge(
  stand: Spielstand,
  welt: Welt | null,
  n: Nachricht,
  option: string,
): string | null {
  if (!FOLGE_CODES.includes(n.code)) return null;
  const folge = folgebefehl(n, option, { id: befehlsId(stand), monat: stand.uhr.monat });
  if (!folge) {
    if (option === 'abwarten')
      return n.code === 'MIETER_AUSFALL'
        ? 'Nichts kostet etwas. Nach einigen Monaten zieht der Mieter von selbst aus.'
        : 'Nichts kostet etwas. Der Rückstand wächst weiter, wenn der Mieter nicht zahlt.';
    if (option === 'verzichten') return 'Die Miete bleibt, wie sie ist. Du kannst später neu erhöhen.';
    return null;
  }
  const { id: _id, monat: _monat, ...daten } = folge;
  void _id;
  void _monat;
  const v = vorschau(stand, daten as BefehlDaten, welt);
  if (!v.ok) return `Geht im Moment nicht. ${v.fehler[0] ? FEHLER_TEXTE[v.fehler[0].code] : ''}`.trim();
  const kosten = v.vorher.liquiditaetCent - v.nachher.liquiditaetCent;
  const teile = [
    kosten > 0 ? `Kostet ${euro(kosten, true)}, nicht auf den Mieter umlegbar.` : 'Kostet nichts.',
  ];
  teile.push('Bis „Weiter“ kannst du es zurücknehmen.');
  return teile.join(' ');
}
