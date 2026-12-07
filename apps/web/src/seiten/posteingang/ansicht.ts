import {
  type BefehlDaten,
  befehlsId,
  deckungsVorschau,
  type EreignisKatalogEintrag,
  ereignisKatalogEintragVon,
  folgebefehl,
  type Nachricht,
  type Spielstand,
  schadenOrNull,
  vorschau,
  type Welt,
} from '@immo/sim-core';
import type { PostFilter } from '../../spiel/auswertung.ts';
import { euro, FEHLER_TEXTE, optionText } from '../../spiel/texte.ts';
import { EREIGNIS_TEXTE, ereignisOptionText } from '../../texte/ereignisse.ts';
import { DECKUNG_TEXT } from '../instandhaltung/texte.ts';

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

export function einzelKnopfText(n: Nachricht, option: string, welt: Welt | null = null): string {
  if (option === 'ok') {
    if (n.code === 'BANK_ANTWORT') return 'Absage der Bank zur Kenntnis nehmen';
    if (n.code === 'BANK_RUECKFRAGE') return 'Rückfrage der Bank zur Kenntnis nehmen';
    return 'Zur Kenntnis nehmen';
  }
  return optionBeschriftung(welt, n, option);
}

/** Beschriftung einer Antwort: Katalogtext des Ereignisses, sonst die allgemeine Beschriftung. */
export function optionBeschriftung(welt: Welt | null, n: Nachricht, option: string): string {
  const e = ereignisKatalogEintragVon(welt, n);
  return e ? ereignisOptionText(e.id, option, optionText) : optionText(option);
}

export interface EreignisZusatz {
  /** Lerntext als Erklär-Karte (Fachbegriff, Regel, Fehler, der sich vermeiden lässt). */
  lerntext: string | null;
  /** Standardfolge, wenn du bis zur Frist nicht antwortest; `null`, wenn die Nachricht nichts Offenes hat. */
  standard: string | null;
}

/** Zusatz aus dem Katalog zu einer Nachricht: Lerntext und benannte Standardfolge. */
export function ereignisZusatz(welt: Welt | null, n: Nachricht): EreignisZusatz | null {
  const e = ereignisKatalogEintragVon(welt, n);
  if (!e) return null;
  const lern = e.text.lerntext ? EREIGNIS_TEXTE[e.text.lerntext] : undefined;
  const std = e.frist.standardOption;
  return {
    lerntext: lern ?? null,
    standard:
      n.status === 'OFFEN' && (n.optionen ?? []).includes(std)
        ? `Antwortest du nicht rechtzeitig, gilt die Standardfolge „${ereignisOptionText(e.id, std, optionText)}“.`
        : null,
  };
}

export interface FolgeAnsicht {
  /** Erwartete Folgen laut Katalog. */
  erwartung: readonly string[];
  /** Das Ergebnis ist unsicher; die Oberfläche sagt es in Worten. */
  spanne: boolean;
  /** Geld, das die Antwort sofort kostet (aus der Vorschau des Kerns); `null` ohne Kosten oder ohne Befehl. */
  kostenCent: number | null;
  /** Grund, warum die Antwort jetzt nicht geht. */
  gehtNicht: string | null;
  /** Die Antwort lässt sich bis „Weiter“ zurücknehmen. */
  rueckgaengig: boolean;
  /** Bei einer Schadenmeldung: Deckung nach deinem Stand (Police, Gefahr, Frist, Leerstand) und erwartete Leistung. */
  deckung: { text: string; leistungCent: number } | null;
}

/**
 * Folgenvorschau einer Katalogantwort (K-17, O-04): Erwartung und Bandbreite aus dem Katalog, Kosten aus der Vorschau des
 * Kerns. Verbraucht keinen Zufall und ändert den Spielstand nicht (INV-08). `null`: kein Katalogeintrag, es gilt `optionFolge`.
 */
export function folgeAnsicht(
  stand: Spielstand,
  welt: Welt | null,
  n: Nachricht,
  option: string,
): FolgeAnsicht | null {
  const e: EreignisKatalogEintrag | undefined = ereignisKatalogEintragVon(welt, n);
  const o = e?.optionen.find((x) => x.id === option);
  if (!e || !o) return null;
  const ergebnis: FolgeAnsicht = {
    erwartung: o.folgenvorschau.erwartung,
    spanne: o.folgenvorschau.spanne,
    kostenCent: null,
    gehtNicht: null,
    rueckgaengig: false,
    deckung: null,
  };
  const folge = folgebefehl(n, option, { id: befehlsId(stand), monat: stand.uhr.monat }, welt);
  if (!folge) return ergebnis;
  const { id: _id, monat: _monat, ...daten } = folge;
  void _id;
  void _monat;
  const v = vorschau(stand, daten as BefehlDaten, welt);
  if (!v.ok)
    return {
      ...ergebnis,
      gehtNicht: v.fehler[0] ? FEHLER_TEXTE[v.fehler[0].code] : 'Das geht im Moment nicht.',
    };
  const kosten = v.vorher.liquiditaetCent - v.nachher.liquiditaetCent;
  const schaden = folge.typ === 'schadenMelden' ? schadenOrNull(stand, folge.schadenId) : undefined;
  const d = schaden ? deckungsVorschau(stand, schaden, stand.uhr.monat) : undefined;
  return {
    ...ergebnis,
    kostenCent: kosten > 0 ? kosten : null,
    rueckgaengig: true,
    deckung: d ? { text: DECKUNG_TEXT[d.grund], leistungCent: d.leistungCent } : null,
  };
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
