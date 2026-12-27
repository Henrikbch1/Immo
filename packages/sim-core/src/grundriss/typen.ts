/**
 * Grundriss einer Wohnung (13 §4 Paket 2, ADR 0014): reine Geometrie in Zentimetern, erzeugt aus Seed und öffentlichen Angaben.
 *
 * Achsen: x läuft an der Straße entlang nach rechts, y vom Hof (oben, y = 0) zur Straße (unten). Räume sind lichte Rechtecke; was
 * zwischen ihnen übrig bleibt, ist Wand. So passt die Zeichnung immer: Außenform füllen, Räume und Öffnungen ausschneiden.
 */

export interface Rechteck {
  x: number;
  y: number;
  /** Breite in x-Richtung. */
  b: number;
  /** Tiefe in y-Richtung. */
  t: number;
}

export type RaumArt = 'FLUR' | 'WOHNEN' | 'WOHNKUECHE' | 'SCHLAFEN' | 'ZIMMER' | 'KUECHE' | 'BAD' | 'ABSTELL';

/** Räume, die als Zimmer zählen. */
export const ZIMMER_ARTEN: readonly RaumArt[] = ['WOHNEN', 'WOHNKUECHE', 'SCHLAFEN', 'ZIMMER'];

export interface Raum extends Rechteck {
  id: string;
  art: RaumArt;
  /** Weitere Rechtecke desselben Raums (Flur um die Ecke); ohne Wand dazwischen, höchstens am Rand überlappend. */
  dazu?: Rechteck[];
}

export type Seite = 'STRASSE' | 'HOF' | 'LINKS' | 'RECHTS';

/** Öffnung in einer Wand: `x`, `y`, `b`, `t` ist das ausgeschnittene Stück Wand. */
export interface Oeffnung extends Rechteck {
  /** Lage der Wand: `W` waagerecht, `S` senkrecht. */
  lage: 'W' | 'S';
}

export interface Tuer extends Oeffnung {
  /** Raum, von dem aus man kommt; `TREPPENHAUS` bei der Wohnungstür. */
  von: string;
  nach: string;
  /** `OFFEN`: Durchgang ohne Türblatt; `DOPPEL`: Flügeltür zwischen zwei Zimmern. */
  art: 'TUER' | 'DOPPEL' | 'OFFEN';
  /** Band am Anfang (kleinere Koordinate) oder am Ende der Öffnung. */
  band: 'ANFANG' | 'ENDE';
  /** Türblatt schlägt in Richtung größerer (1) oder kleinerer (-1) Koordinate auf. */
  auf: 1 | -1;
}

export interface Fenster extends Oeffnung {
  raum: string;
  seite: Seite;
  /** `BALKONTUER`: bodentief mit Austritt. */
  art: 'FENSTER' | 'BALKONTUER';
}

export interface Balkon extends Rechteck {
  raum: string;
  seite: Seite;
}

export const HAUSTYPEN = ['ZEILE', 'EINSEITIG', 'REIHENHAUS', 'FLUEGEL'] as const;
/**
 * `ZEILE`: Zweispänner, Fenster zur Straße und zum Hof. `EINSEITIG`: Mehrspänner, Fenster nur auf einer Seite. `REIHENHAUS`:
 * Etage im schmalen, tiefen Haus mit Anbau (Bremer Haus). `FLUEGEL`: Gründerzeit mit Seitenflügel und Berliner Zimmer.
 */
export type Haustyp = (typeof HAUSTYPEN)[number];

export type MoebelArt =
  | 'DOPPELBETT'
  | 'BETT'
  | 'SCHRANK'
  | 'SCHREIBTISCH'
  | 'SOFA'
  | 'COUCHTISCH'
  | 'REGAL'
  | 'ESSTISCH'
  | 'KUECHENZEILE'
  | 'WANNE'
  | 'DUSCHE'
  | 'WC'
  | 'WASCHTISCH'
  | 'BALKONTISCH';

export interface Moebel extends Rechteck {
  art: MoebelArt;
  raum: string;
  /** Seite, an der das Möbel an der Wand steht (Kopfende, Rücken). */
  wand: 'OBEN' | 'UNTEN' | 'LINKS' | 'RECHTS';
}

/** Himmelsrichtung in Achteln im Uhrzeigersinn: 0 Nord, 2 Ost, 4 Süd, 6 West. */
export type Richtung = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Grundriss {
  haustyp: Haustyp;
  /** Anzahl Zimmer ohne Küche und Bad. */
  zimmer: number;
  /** Außenform mit Wänden, im Uhrzeigersinn. */
  umriss: [number, number][];
  raeume: Raum[];
  tueren: Tuer[];
  fenster: Fenster[];
  balkon?: Balkon;
  treppenhaus: Rechteck;
  moebel: Moebel[];
  /** Himmelsrichtung, in die die Straßenseite zeigt. */
  strasse: Richtung;
  /** Etage: 0 Erdgeschoss. */
  etage: number;
  geschosse: number;
}

/** Was in einer Wohnung steht. Bewegliche Möbel erscheinen nur mit `moebliert`. */
export interface Belegung {
  bewohnt: boolean;
  /** Einbauküche, die zur Wohnung gehört und bei einem Auszug bleibt. */
  einbaukueche: boolean;
  /** Übungen der Akademie zeigen, was hineinpasst. */
  moebliert?: boolean;
}
