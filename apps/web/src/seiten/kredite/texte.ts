/** Texte der Kredite (S-28): Sondertilgung, Bindung, Anschluss. Keine Gedankenstriche, du-Anrede (CLAUDE.md). */
import { euro } from '../../spiel/texte.ts';
import type { SondertilgungAnsicht, SondertilgungFehler } from './ansicht.ts';

export const SONDERTILGUNG_FEHLER: Readonly<Record<SondertilgungFehler, (freiCent: number) => string>> = {
  BETRAG: () => 'Gib einen Betrag über 0 € ein, höchstens so hoch wie die Restschuld.',
  UEBER_RECHT: (frei) =>
    `Im Spiel ist über dein freies Recht von ${euro(frei, true)} hinaus nur eine Rückzahlung mit Entschädigung möglich. Beim heutigen Zins wäre die Entschädigung null, und das Spiel lässt dann keine Rückzahlung über dem Recht zu. Das Recht beginnt im Spiel neu am Jahrestag der Auszahlung.`,
  GELD_FEHLT: () => 'Auf deinem Konto fehlt das Geld für die Rückzahlung und die Entschädigung.',
  STATUS: () => 'Dieses Darlehen ist nicht mehr offen.',
};

export function rechtText(zeile: { stRechtCent: number; stFreiCent: number; stGenutztCent: number }): string {
  return zeile.stGenutztCent === 0
    ? `${euro(zeile.stFreiCent, true)} frei im Darlehensjahr`
    : `${euro(zeile.stFreiCent, true)} frei, ${euro(zeile.stGenutztCent, true)} schon genutzt`;
}

/** Ein Satz zur Wirkung der Sondertilgung, nur aus Zahlen der Ansicht gebaut. */
export function wirkungSatz(v: SondertilgungAnsicht): string {
  const teile = [
    `Deine Restschuld sinkt auf ${euro(v.restschuldNeuCent, true)}.`,
    `Bis zum Ende der Zinsbindung sparst du ${euro(v.zinsersparnisCent, true)} Zinsen.`,
  ];
  if (v.vfeCent > 0)
    teile.push(
      `${euro(v.ueberRechtCent, true)} liegen über deinem Recht, dafür verlangt die Bank ${euro(v.vfeCent, true)} Entschädigung.`,
    );
  return teile.join(' ');
}

export function bindungHinweis(monate: number): string {
  if (monate <= 0) return 'Die Zinsbindung ist abgelaufen. Das Darlehen läuft mit variablem Zins.';
  const jahre = Math.floor(monate / 12);
  const rest = monate % 12;
  const dauer = [
    jahre ? `${jahre} ${jahre === 1 ? 'Jahr' : 'Jahren'}` : '',
    rest ? `${rest} ${rest === 1 ? 'Monat' : 'Monaten'}` : '',
  ]
    .filter(Boolean)
    .join(' und ');
  return `Die Zinsbindung endet in ${dauer}.`;
}
