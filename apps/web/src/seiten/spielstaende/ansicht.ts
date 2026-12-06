import type { ImportGrund } from '@immo/storage';
import type { SlotZeile } from '../../spiel/spielstaende.ts';

export const TYP_TEXT: Record<SlotZeile['typ'], string> = {
  AUTOSAVE: 'Autosave',
  MANUELL: 'Manuell gespeichert',
};

/** Meldung je Ablehnungsgrund beim Import, mit Hinweis, was zu tun ist. */
export const IMPORT_TEXT: Record<ImportGrund, string> = {
  FORMAT:
    'Das ist keine Spielstand-Datei von Immo. Wähle eine Datei mit der Endung .immosave. Datei prüfen: Wurde sie beim Herunterladen oder Kopieren verändert?',
  SCHEMA:
    'In der Datei fehlen Angaben, die ein Spielstand braucht. Datei prüfen: Stammt sie vollständig aus einem Export?',
  PRUEFSUMME:
    'Die Datei ist beschädigt oder wurde verändert, ihre Prüfsumme stimmt nicht. Datei prüfen: Exportiere den Spielstand erneut aus der Quelle.',
  VERSION_NEUER:
    'Die Datei stammt aus einer neueren Version von Immo. Öffne die Seite neu, damit du die aktuelle Version hast, und versuche es dann noch einmal.',
  MIGRATION:
    'Die Datei ist älter und lässt sich nicht auf die aktuelle Version bringen. Dein laufendes Spiel bleibt unverändert. Datei prüfen und bei Bedarf neu exportieren.',
  REGELSTAND:
    'Die Datei wurde mit anderen Spielregeln gespeichert. Mit ihr zu spielen würde Regeln mischen. Dein laufendes Spiel bleibt unverändert.',
};

/** Aktive Slots, jüngster zuerst, und Papierkorb getrennt. */
export function teileZeilen(zeilen: readonly SlotZeile[]): { aktiv: SlotZeile[]; papierkorb: SlotZeile[] } {
  const sortiert = [...zeilen].sort((a, b) => (a.gespeichertAm < b.gespeichertAm ? 1 : -1));
  return {
    aktiv: sortiert.filter((z) => !z.geloeschtAm),
    papierkorb: sortiert.filter((z) => z.geloeschtAm),
  };
}

export function darfLoeschen(z: SlotZeile): boolean {
  return z.typ === 'MANUELL';
}

/** Name bestätigt das Löschen, wenn er (ohne Rand-Leerzeichen und Groß-/Kleinschreibung) übereinstimmt. */
export function nameBestaetigt(eingabe: string, name: string): boolean {
  return eingabe.trim().toLocaleLowerCase('de') === name.trim().toLocaleLowerCase('de') && name.trim() !== '';
}

export function tageText(tage: number): string {
  return tage === 1 ? 'noch 1 Tag' : `noch ${tage} Tage`;
}
