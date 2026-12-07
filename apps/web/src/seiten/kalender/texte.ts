import type { Frist, FristArt, FristCode } from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';

export const ART_TEXT: Readonly<Record<FristArt, string>> = {
  ABRECHNUNG: 'Abrechnung',
  WEG: 'Eigentümergemeinschaft',
  MIETE: 'Miete und Mieter',
  DARLEHEN: 'Darlehen',
  STEUER: 'Steuern',
  REGEL: 'Regeländerungen',
};

const zahl = (f: Frist, k: string): number => {
  const v = f.params[k];
  return typeof v === 'number' ? v : 0;
};

/** Titel und Satz je Frist. Der Kern liefert Codes, die Texte stehen hier (03 §3.1). */
export const FRIST_TEXT: Readonly<
  Record<FristCode, { titel: (f: Frist) => string; text: (f: Frist) => string }>
> = {
  NKA_FRIST: {
    titel: (f) => `Abrechnung ${zahl(f, 'jahr')} muss beim Mieter sein`,
    text: () =>
      'Bis Ende dieses Monats muss die Nebenkostenabrechnung beim Mieter ankommen. Danach kannst du in der Regel keine Nachzahlung mehr verlangen. Schick sie spätestens im Vormonat ab.',
  },
  VORAUSZAHLUNG_WIRKT: {
    titel: () => 'Neue Betriebskostenvorauszahlung gilt',
    text: (f) => `Ab diesem Monat zahlt der Mieter ${euro(zahl(f, 'betragCent'), true)} im Monat voraus.`,
  },
  WEG_VERSAMMLUNG: {
    titel: () => 'Eigentümerversammlung',
    text: () =>
      'Die Gemeinschaft stimmt über Anträge ab. Du stimmst mit. Wie viel deine Stimme zählt, steht beim Antrag.',
  },
  WEG_SONDERUMLAGE_FAELLIG: {
    titel: () => 'Sonderumlage wird fällig',
    text: (f) =>
      `Die beschlossene Sonderumlage über ${euro(zahl(f, 'betragGesamtCent'), true)} für die ganze Gemeinschaft wird fällig. Du zahlst deinen Anteil.`,
  },
  WEG_SONDERUMLAGE_MOEGLICH: {
    titel: () => 'Sonderumlage, falls beschlossen',
    text: (f) =>
      `Nimmt die Versammlung den Antrag über ${euro(zahl(f, 'betragGesamtCent'), true)} an, wird in diesem Monat dein Anteil fällig. Sonst passiert nichts.`,
  },
  MIETE_ERHOEHUNG_MOEGLICH: {
    titel: () => 'Mieterhöhung wieder möglich',
    text: () =>
      'Frühestens ab diesem Monat darfst du ein neues Erhöhungsverlangen schicken. Ob es zulässig ist, prüft der Assistent an der Einheit.',
  },
  MIETE_STAFFEL: {
    titel: () => 'Nächste Staffelstufe',
    text: (f) => `Die Kaltmiete steigt laut Vertrag auf ${euro(zahl(f, 'kaltmieteCent'), true)}.`,
  },
  MIETE_AUSZUG: {
    titel: (f) => (f.params.durch === 'MIETER' ? 'Mieter zieht aus' : 'Räumung der Wohnung'),
    text: (f) =>
      f.params.durch === 'MIETER'
        ? 'Der Mieter hat gekündigt und zieht in diesem Monat aus. Danach steht die Wohnung leer, bis du neu vermietest.'
        : 'Nach deiner Kündigung ist die Wohnung in diesem Monat zurückzugeben. Danach steht sie leer.',
  },
  DARLEHEN_ZINSBINDUNG_ENDE: {
    titel: () => 'Zinsbindung endet',
    text: (f) =>
      `Die Zinsbindung läuft aus. Die Restschuld beträgt heute ${euro(zahl(f, 'restschuldCent'), true)}. Plane eine Anschlussfinanzierung oder verhandle früh.`,
  },
  STEUER_ERKLAERUNG: {
    titel: (f) => `Steuererklärung ${zahl(f, 'jahr')} abgeben`,
    text: () =>
      'Das ist der letzte Monat für die Anlage V dieses Jahres. Gibst du nicht ab, gilt im Spiel eine Schätzung: ein Verlust wird dann nicht anerkannt, auf einen Gewinn kommt ein Zuschlag.',
  },
  STEUER_BESCHEID: {
    titel: (f) =>
      f.params.art === 'AENDERUNG'
        ? `Änderungsbescheid ${zahl(f, 'jahr')}`
        : f.params.art === 'SCHAETZUNG'
          ? `Schätzbescheid ${zahl(f, 'jahr')}`
          : `Einkommensteuerbescheid ${zahl(f, 'jahr')}`,
    text: () =>
      'Das Finanzamt braucht für den Bescheid mehrere Monate. Nachzahlung oder Erstattung wird erst in diesem Monat gebucht, nicht im Steuerjahr.',
  },
  REGEL_FERNABLESUNG: {
    titel: () => 'Fernablesbare Zähler werden Pflicht',
    text: () =>
      'Ab diesem Monat darf der Mieter den Heizkostenanteil kürzen, wenn die Geräte nicht fernablesbar sind.',
  },
  REGEL_CO2_5A: {
    titel: () => 'Neue CO₂-Kostenaufteilung nach § 5a CO2KostAufG',
    text: () =>
      'Ab diesem Monat gilt für neu eingebaute Anlagen nach dem Gebäudemodernisierungsgesetz die hälftige Teilung der CO₂-Kosten. Auf frühere Abrechnungen wirkt sie nicht.',
  },
};
