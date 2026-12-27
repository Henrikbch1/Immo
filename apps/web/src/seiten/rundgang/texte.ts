/**
 * Was du an den 14 Stellen siehst (ZR T8). Der Satz ist bei Mangel und Fehlalarm derselbe, sonst wäre das Zeichen verraten. Je Stufe
 * so viele Varianten wie `rundgang.varianten`. Die Baukunde dahinter ist geschätzt, bis der Wissens-Block „Baukunde“ da ist (Q21, LR-94).
 */
import type { Blick, Station, Stelle, StellenStand } from '@immo/sim-core';

type Drei = readonly [string, string, string];
interface Saetze {
  UNAUFFAELLIG: Drei;
  HINWEIS: Drei;
  /** Nur Stellen, hinter denen ein großer Posten stecken kann. */
  DEUTLICH?: Drei;
}
type Zeichenstelle = Exclude<Stelle, 'UMGEBUNG' | 'FLAECHE' | 'KELLER'>;

export const STATION_NAME: Readonly<Record<Station, string>> = {
  DRAUSSEN: 'Draußen',
  HAUS: 'Im Haus',
  WOHNUNG: 'In der Wohnung',
};

export const BEFUND: Readonly<Record<Zeichenstelle, Saetze>> = {
  FASSADE: {
    UNAUFFAELLIG: [
      'Der Putz ist glatt und die Farbe gleichmäßig.',
      'Ein paar feine Haarrisse, sonst ist die Wand in Ordnung.',
      'Etwas Straßenstaub, darunter ist der Putz fest.',
    ],
    HINWEIS: [
      'Unter zwei Fenstern laufen Risse schräg durch den Putz.',
      'Am Sockel blättert die Farbe in großen Stücken ab.',
      'Der Putz klingt an einer Stelle hohl, wenn du dagegen klopfst.',
    ],
    DEUTLICH: [
      'Am Giebel fehlt der Putz auf mehreren Quadratmetern.',
      'Ein breiter Riss zieht sich über zwei Geschosse.',
      'Große Putzstücke sind abgefallen, darunter liegt das Mauerwerk frei.',
    ],
  },
  DACH: {
    UNAUFFAELLIG: [
      'Die Ziegel liegen gerade, die Rinne sitzt fest.',
      'Von der Straße siehst du ein ruhiges, ebenes Dach.',
      'Etwas Moos auf der Nordseite, die Reihen sind geschlossen.',
    ],
    HINWEIS: [
      'Einige Ziegel sind verrutscht, einer hat eine helle Bruchkante.',
      'Die Dachrinne hängt durch, darunter ist die Wand streifig.',
      'Am Schornstein ist das Blech geflickt.',
    ],
    DEUTLICH: [
      'Mehrere Ziegel fehlen, an einer Stelle liegt eine Plane.',
      'Der First hängt sichtbar durch.',
      'Ganze Reihen sind gebrochen oder verrutscht.',
    ],
  },
  TREPPENHAUS: {
    UNAUFFAELLIG: [
      'Sauber und hell, die Briefkästen sind heil.',
      'Das Geländer ist abgegriffen, die Stufen sind gepflegt.',
      'Es riecht nach Putzmittel, das Licht geht an.',
    ],
    HINWEIS: [
      'Zwei Lampen sind aus, neben der Tür steht Sperrmüll.',
      'Die Wände sind verschrammt, ein Briefkasten ist aufgebrochen.',
      'Die Farbe am Geländer ist abgegriffen und klebt.',
    ],
  },
  HEIZUNG: {
    UNAUFFAELLIG: [
      'Sie läuft ruhig, der letzte Wartungsaufkleber ist frisch.',
      'Kein Rost, keine Tropfen, der Druck stimmt.',
      'Sie springt sofort an und wird leise warm.',
    ],
    HINWEIS: [
      'Unter den Anschlüssen steht eine Schale mit etwas Wasser.',
      'Der letzte Wartungsaufkleber ist viele Jahre alt.',
      'Sie klopft beim Anspringen, der Druck steht zu niedrig.',
    ],
    DEUTLICH: [
      'Rost am Gehäuse, und auf der Anzeige blinkt eine Störung.',
      'Sie springt erst beim dritten Versuch an.',
      'Die Anschlüsse sind stark verkrustet, am Boden steht Wasser.',
    ],
  },
  SICHERUNGSKASTEN: {
    UNAUFFAELLIG: [
      'Kippschalter, sauber beschriftet, mit einem Schutzschalter für Fehlerstrom.',
      'Ein ordentlicher Kasten, jeder Raum hat seine eigene Sicherung.',
      'Der Kasten ist aufgeräumt, die Klappe schließt sauber.',
    ],
    HINWEIS: [
      'Neben neuen Schaltern sitzen noch zwei alte Schraubsicherungen.',
      'Die Beschriftung passt nicht zu den Räumen, ein Schutzschalter für Fehlerstrom fehlt.',
      'Für die ganze Wohnung gibt es nur drei Sicherungen.',
    ],
    DEUTLICH: [
      'Nur Schraubsicherungen aus Porzellan, eine hat Schmauchspuren.',
      'Die Kabel sind mit Stoff umwickelt, die Isolierung bröselt.',
      'Eine Sicherung ist mit Draht überbrückt.',
    ],
  },
  FENSTER: {
    UNAUFFAELLIG: [
      'Sie schließen dicht und lassen sich leicht drehen.',
      'Die Dichtungen sind weich, zwischen den Scheiben ist es klar.',
      'Die Rahmen sind fest, es zieht nicht.',
    ],
    HINWEIS: [
      'Ein Doppelglas ist zwischen den Scheiben beschlagen.',
      'Der Griff klemmt, und am Rahmen spürst du einen Luftzug.',
      'Am unteren Rand blättert der Lack, das Holz ist rau.',
    ],
    DEUTLICH: [
      'Der Rahmen ist unten weich, dein Fingernagel dringt ein.',
      'Zwei Fenster lassen sich nicht mehr schließen.',
      'Einfaches Glas in verzogenen Rahmen, der Vorhang bewegt sich im Wind.',
    ],
  },
  BAD: {
    UNAUFFAELLIG: [
      'Die Fugen sind hell, die Decke ist trocken.',
      'Ältere Fliesen, aber alles ist dicht und trocken.',
      'Der Lüfter läuft, es riecht nach nichts.',
    ],
    HINWEIS: [
      'Die Fugen an der Wanne sind schwarz.',
      'An der Decke ist ein gelblicher Rand.',
      'Hinter der Tür wirft die Farbe Blasen.',
    ],
    DEUTLICH: [
      'Mehrere Fliesen sind lose, dahinter ist die Wand weich.',
      'Über der Wanne ist ein großer, dunkler Fleck.',
      'Es riecht muffig, und unten an der Wand löst sich der Putz.',
    ],
  },
  KUECHE: {
    UNAUFFAELLIG: [
      'Anschlüsse für Herd und Wasser sind da, wo sie hingehören.',
      'Der Wasserhahn läuft gut, der Abfluss auch.',
      'Einfach, aber ordentlich.',
    ],
    HINWEIS: [
      'Die Arbeitsplatte ist an der Spüle aufgequollen.',
      'Die Fliesen sind fettig, zwei haben einen Sprung.',
      'Zwei Schranktüren hängen schief.',
    ],
  },
  WAENDE: {
    UNAUFFAELLIG: [
      'Frisch gestrichen, die Kanten sind sauber.',
      'Raufaser, weiß, ohne Flecken.',
      'Ein paar Dübellöcher, sonst glatt.',
    ],
    HINWEIS: [
      'Die Wände sind vergilbt, wo Bilder hingen, sind helle Rechtecke.',
      'Eine braune Mustertapete, die sich an den Nähten löst.',
      'Jemand hat eine Wand dunkelrot gestrichen, mit Streifen.',
    ],
  },
  AUSSENECKE: {
    UNAUFFAELLIG: [
      'Die Ecke ist trocken, auch hinter dem Vorhang.',
      'Die Wand fühlt sich kühl an, ist aber sauber.',
      'Keine Flecken, die Leiste sitzt fest.',
    ],
    HINWEIS: [
      'In der Ecke ist die Tapete leicht gewellt.',
      'Unten an der Wand siehst du kleine graue Punkte.',
      'Ein Schrank steht dicht an der Ecke, dahinter riecht es muffig.',
    ],
    DEUTLICH: [
      'Dunkle Flecken ziehen sich vom Boden einen halben Meter hoch.',
      'Die Tapete löst sich, die Wand dahinter ist nass.',
      'Die Ecke ist frisch überstrichen, der Fleck kommt schon wieder durch.',
    ],
  },
  BODEN: {
    UNAUFFAELLIG: [
      'Der Boden ist eben, nichts knarrt.',
      'Laminat mit Gebrauchsspuren, alles liegt fest.',
      'Das Parkett ist abgeschliffen und fest.',
    ],
    HINWEIS: [
      'Der Teppich ist fleckig und muss raus.',
      'Das Laminat hat an zwei Stellen offene Fugen.',
      'Die Dielen knarren laut, der Lack ist abgelaufen.',
    ],
  },
};

const KELLER_OK: Drei = [
  'Trocken und kühl, die Wände sind sauber.',
  'Es riecht nach Keller, aber nicht muffig.',
  'Die Kartons der Nachbarn stehen am Boden und sind trocken.',
];

export const KELLER: Readonly<Record<'WAND' | 'ROHRE', { HINWEIS: Drei; DEUTLICH: Drei }>> = {
  WAND: {
    HINWEIS: [
      'An der Außenwand siehst du weiße, kristallige Ränder.',
      'Es riecht muffig, eine Wand ist dunkler als die anderen.',
      'Unten an der Wand blättert die Farbe.',
    ],
    DEUTLICH: [
      'Die Wand ist nass, am Boden steht eine Pfütze.',
      'Der Putz ist bis auf Kniehöhe abgefallen, die Steine sind feucht.',
      'Dunkle Flecken an drei Wänden, die Holzlatten sind weich.',
    ],
  },
  ROHRE: {
    HINWEIS: [
      'Ein Rohr ist mit einer Schelle geflickt.',
      'An den Rohrverbindungen siehst du grüne Ränder.',
      'Unter einem Rohr steht ein Eimer, er ist fast leer.',
    ],
    DEUTLICH: [
      'Die Rohre sind stark verrostet, eines tropft.',
      'Drei Flicken an einer Leitung, darunter ist der Boden nass.',
      'Die alten Leitungen sind an mehreren Stellen aufgeplatzt und notdürftig abgeklebt.',
    ],
  },
};

/** Zweiter Blick: spricht für einen Schaden oder für eine harmlose Ursache. Beides kann falsch sein. */
export const GENAUER: Readonly<
  Record<
    Exclude<Stelle, 'UMGEBUNG' | 'FLAECHE' | 'TREPPENHAUS' | 'KUECHE' | 'WAENDE' | 'BODEN'>,
    Record<'SCHADEN' | 'HARMLOS', string>
  >
> = {
  FASSADE: {
    SCHADEN: 'Der Schaden geht tiefer als der Anstrich.',
    HARMLOS: 'Vielleicht ist nur der Putz betroffen und das Mauerwerk heil.',
  },
  DACH: {
    SCHADEN: 'Auch im Treppenhaus ganz oben ist die Decke fleckig.',
    HARMLOS: 'Von innen siehst du darunter keine Flecken.',
  },
  KELLER: {
    SCHADEN: 'Die Stelle ist frisch und größer, als sie zuerst aussah.',
    HARMLOS: 'Die Spuren wirken älter.',
  },
  HEIZUNG: {
    SCHADEN: 'Im Wartungsheft stehen mehrere Störungen.',
    HARMLOS: 'Im Wartungsheft steht nichts Auffälliges.',
  },
  SICHERUNGSKASTEN: {
    SCHADEN: 'Auch die Steckdosen sind alt, eine wackelt und ist warm.',
    HARMLOS: 'Steckdosen und Kabel in den Zimmern sehen neuer aus.',
  },
  FENSTER: {
    SCHADEN: 'Bei den anderen Fenstern ist es genauso.',
    HARMLOS: 'Die übrigen Rahmen wirken ordentlich.',
  },
  BAD: {
    SCHADEN: 'Die Stelle fühlt sich feucht an.',
    HARMLOS: 'Vielleicht liegt es nur an der Oberfläche oder am Lüften.',
  },
  AUSSENECKE: {
    SCHADEN: 'Die Wand fühlt sich feucht an.',
    HARMLOS: 'Vielleicht fehlte hier nur Luft, weil ein Möbel zu dicht stand.',
  },
};

/** Zweiter Blick, wo kein großer Posten dahintersteckt: kein Urteil über einen Schaden. */
export const GENAUER_EINDRUCK: Readonly<
  Record<'FASSADE' | 'TREPPENHAUS' | 'KUECHE' | 'WAENDE' | 'BODEN', string>
> = {
  FASSADE: 'Der Putz braucht Arbeit, das Mauerwerk darunter wirkt fest.',
  TREPPENHAUS: 'Das sagt etwas über die Pflege im Haus, ist aber kein großer Posten.',
  KUECHE: 'Das kannst du reparieren oder austauschen, ein großer Posten ist es nicht.',
  WAENDE: 'Das ist Arbeit für einen Maler, kein großer Posten.',
  BODEN: 'Der Belag braucht Arbeit, ein großer Posten ist es nicht.',
};

const DEUTUNG = {
  SCHADEN: 'Das spricht für einen Schaden.',
  HARMLOS: 'Das kann harmlos sein.',
} as const;

/** Satz zum Blick; Umgebung und Fläche haben eigene Sätze in `ansicht.ts`, weil sie etwas messen. */
export function befundText(stelle: Exclude<Stelle, 'UMGEBUNG' | 'FLAECHE'>, b: Blick): string {
  const alle: Partial<Record<Blick['stufe'], Drei>> =
    stelle === 'KELLER' ? { UNAUFFAELLIG: KELLER_OK, ...KELLER[b.wo ?? 'WAND'] } : BEFUND[stelle];
  const saetze = alle[b.stufe] ?? (alle.HINWEIS as Drei);
  const satz = saetze[b.variante % saetze.length] as string;
  return b.einbauJahr ? `Auf dem Typenschild steht ${b.einbauJahr}. ${satz}` : satz;
}

/** Satz zum zweiten Blick. `posten`: Hinter dieser Stelle kann ein großer Posten stecken. */
export function genauerText(
  stelle: Exclude<Stelle, 'UMGEBUNG' | 'FLAECHE'>,
  g: 'SCHADEN' | 'HARMLOS',
  posten: boolean,
): string {
  if (!posten && Object.hasOwn(GENAUER_EINDRUCK, stelle))
    return GENAUER_EINDRUCK[stelle as keyof typeof GENAUER_EINDRUCK];
  // Alte Elektrik kann gefährlich sein: nie Entwarnung geben.
  if (stelle === 'SICHERUNGSKASTEN' && g === 'HARMLOS')
    return `${GENAUER.SICHERUNGSKASTEN.HARMLOS} Den Kasten muss trotzdem eine Elektrofachkraft prüfen.`;
  return `${GENAUER[stelle as keyof typeof GENAUER][g]} ${DEUTUNG[g]}`;
}

export const STAND_TEXT: Readonly<Record<StellenStand, string>> = {
  NICHT_ANGESEHEN: 'nicht alles angesehen',
  NICHTS_AUFGEFALLEN: 'nichts aufgefallen',
  AUFGEFALLEN: 'aufgefallen, nicht angestrichen',
  ANGESTRICHEN: 'angestrichen',
};

/** Frage des Mentors nach der wichtigsten Stelle, die noch fehlt. */
export const MENTOR_FRAGE: Readonly<Partial<Record<Stelle, string>>> = {
  HEIZUNG: 'Hast du auf das Typenschild der Heizung gesehen?',
  SICHERUNGSKASTEN: 'Hast du den Sicherungskasten geöffnet?',
  DACH: 'Hast du zum Dach hochgesehen?',
  FENSTER: 'Hast du die Fenster auf und zu gemacht?',
  KELLER: 'Warst du im Keller?',
  AUSSENECKE: 'Hast du in die kalte Ecke an der Außenwand gesehen?',
  BAD: 'Hast du dir im Bad die Decke und die Fugen angesehen?',
  FASSADE: 'Hast du die Fassade angesehen?',
};
