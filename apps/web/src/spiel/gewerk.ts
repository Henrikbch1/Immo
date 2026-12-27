/** Texte zum Mangel `GEWERK` je Bauteil (ZR): Im Spiel gehören Heizung (Therme) und Elektrik der Wohnung dir, Dach und Fenster nur im eigenen Haus. */
import type { BauteilTyp, MangelCode } from '@immo/sim-core';

export type Gewerk = 'HEIZUNG' | 'ELEKTRIK' | 'DACH' | 'FENSTER';

interface GewerkText {
  /** Zeile in Listen und Bericht. */
  name: string;
  /** Titel der Nachricht bei der Übergabe. */
  titel: string;
  /** Satz im Bericht des Gutachters. */
  bericht: string;
  /** Bei der Übergabe: was du siehst. */
  uebergabe: string;
  /** Wenn der Schaden sich danach meldet. */
  aerger: { titel: string; mieter: string; selbst: string };
  /** Zustand am eigenen Objekt, solange es noch hält, und danach. */
  haelt: string;
  akut: string;
  weiter: string;
}

const HEIZUNG: GewerkText = {
  name: 'Heizung am Ende ihrer Lebensdauer',
  titel: 'Die Heizung ist am Ende',
  bericht: 'Die Heizung ist am Ende ihrer Lebensdauer.',
  uebergabe:
    'Bei der Schlüsselübergabe stehst du vor dem Typenschild der Heizung. Sie ist älter, als sie werden sollte, und kann bis zum Austausch jeden Winter ausfallen.',
  aerger: {
    titel: 'Die Heizung ist ausgefallen',
    mieter: 'Ein Mieter meldet eine kalte Heizung.',
    selbst: 'Die Heizung springt nicht mehr an.',
  },
  haelt: 'Die Heizung läuft noch, kann aber jederzeit ausfallen.',
  akut: 'Die Heizung ist ausgefallen.',
  weiter: 'Du kannst den Austausch in Ruhe planen oder warten, bis sie ausfällt. Dann drängt die Zeit.',
};

export const GEWERK_TEXT: Readonly<Record<Gewerk, GewerkText>> = {
  HEIZUNG,
  ELEKTRIK: {
    name: 'Elektrik am Ende ihrer Lebensdauer',
    titel: 'Die Elektrik ist am Ende',
    bericht: 'Die Elektrik ist am Ende ihrer Lebensdauer.',
    uebergabe:
      'Bei der Schlüsselübergabe öffnest du den Sicherungskasten. Die Elektrik ist älter, als sie werden sollte.',
    aerger: {
      titel: 'Die Elektrik macht Ärger',
      mieter: 'Ein Mieter meldet, dass die Sicherung immer wieder fällt. Ab jetzt ist die Miete gemindert.',
      selbst: 'In der leeren Wohnung fällt die Sicherung immer wieder.',
    },
    haelt:
      'Der Strom läuft noch. Alte Elektrik kann aber gefährlich sein. Lass sie von einer Elektrofachkraft prüfen.',
    akut: 'Die Sicherung fällt immer wieder.',
    weiter: 'Plane den Austausch bald. Wartest du, bis es Ärger gibt, fehlt dir ein Teil der Miete.',
  },
  DACH: {
    name: 'Dach am Ende seiner Lebensdauer',
    titel: 'Das Dach ist am Ende',
    bericht: 'Das Dach ist am Ende seiner Lebensdauer.',
    uebergabe:
      'Bei der Schlüsselübergabe steigst du auf den Dachboden. Das Dach ist älter, als es werden sollte, und kann bis zur Erneuerung jederzeit undicht werden.',
    aerger: {
      titel: 'Das Dach ist undicht',
      mieter: 'Ein Mieter meldet Wasser unter dem Dach.',
      selbst: 'Unter dem Dach steht Wasser.',
    },
    haelt: 'Das Dach hält noch, kann aber jederzeit undicht werden. Jede Reparatur zahlst du sofort.',
    akut: 'Das Dach ist undicht.',
    weiter:
      'Du kannst die Erneuerung in Ruhe planen oder flicken, bis es nicht mehr geht. Jedes Flicken kostet Geld.',
  },
  FENSTER: {
    name: 'Fenster am Ende ihrer Lebensdauer',
    titel: 'Die Fenster sind am Ende',
    bericht: 'Die Fenster sind am Ende ihrer Lebensdauer.',
    uebergabe:
      'Bei der Schlüsselübergabe öffnest du die Fenster. Sie sind älter, als sie werden sollten, und schließen nicht mehr dicht.',
    aerger: {
      titel: 'Die Fenster machen Ärger',
      mieter: 'Ein Mieter meldet, dass es durch die Fenster zieht. Ab jetzt ist die Miete gemindert.',
      selbst: 'In der leeren Wohnung zieht es durch die Fenster.',
    },
    haelt: 'Die Fenster gehen noch. Wird es schlimmer, sinkt die Miete, bis sie ersetzt sind.',
    akut: 'Es zieht durch die Fenster.',
    weiter:
      'Du kannst den Austausch in Ruhe planen. Wartest du, bis es Ärger gibt, fehlt dir ein Teil der Miete.',
  },
};

/** Texte zum Bauteil; Angebote und Nachrichten von vor ZR nennen keins oder die Heizung. */
export function gewerkText(bauteil: unknown): GewerkText {
  return typeof bauteil === 'string' && Object.hasOwn(GEWERK_TEXT, bauteil)
    ? GEWERK_TEXT[bauteil as Gewerk]
    : HEIZUNG;
}

const MANGEL_NAME: Readonly<Record<Exclude<MangelCode, 'GEWERK'>, string>> = {
  FEUCHTE: 'Feuchte',
  SONDERUMLAGE: 'Sonderumlage der Eigentümergemeinschaft',
  BAULAST: 'Baulast, sie mindert den Wert',
  MIETRUECKSTAND: 'Mietrückstand des Mieters',
};

export function mangelName(code: MangelCode, bauteil?: BauteilTyp): string {
  return code === 'GEWERK' ? gewerkText(bauteil).name : MANGEL_NAME[code];
}
