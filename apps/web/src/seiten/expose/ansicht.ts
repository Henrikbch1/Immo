/**
 * Reine Ansichtslogik des Exposés (S-13, Z6 T7): je Merkmal die Anzeige nach Wissensstand, Prüfschritte mit Text.
 * Gelesen wird nur die Spielersicht (`AngebotSicht`), nie `wahr` (INV-09).
 */
import {
  type AngebotSicht,
  AUFDECKUNGSMATRIX,
  type DokumentArt,
  fehltImInserat,
  type Hilfestufe,
  type Merkmal,
  type MonthIndex,
  type Objektart,
  type PruefArt,
  plusMonate,
  type RundgangSicht,
  type Spielstand,
  type Wissensstand,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, flaeche, monatLang } from '../../spiel/texte.ts';
import { STAND_TEXT } from '../rundgang/texte.ts';

export const MERKMAL_NAME: Readonly<Record<Merkmal, string>> = {
  WOHNFLAECHE: 'Wohnfläche',
  IST_MIETE: 'Ist-Miete im Monat',
  MIKROLAGE: 'Mikrolage',
  GEWERKE: 'Sanierungsbedarf an Heizung, Fenstern, Elektrik und Dach',
  FEUCHTE: 'Feuchte',
  WEG: 'Sonderumlage der Eigentümergemeinschaft',
  GRUNDBUCH: 'Baulast auf dem Grundstück',
  BELEIHUNGSWERT: 'Beleihungswert deiner Bank',
};

/** Beim Mehrfamilienhaus beziehen sich Fläche und Miete auf das ganze Haus. */
export function merkmalName(m: Merkmal, art?: Objektart): string {
  if (art === 'MFH' && m === 'WOHNFLAECHE') return 'Wohnfläche des ganzen Hauses';
  if (art === 'MFH' && m === 'IST_MIETE') return 'Ist-Miete aller Einheiten im Monat';
  return MERKMAL_NAME[m];
}

/** Reihenfolge der Zeilen: erst das, was das Exposé nennt. */
export const MERKMAL_REIHENFOLGE: readonly Merkmal[] = [
  'WOHNFLAECHE',
  'IST_MIETE',
  'GEWERKE',
  'WEG',
  'MIKROLAGE',
  'FEUCHTE',
  'GRUNDBUCH',
];

/** Ein Mehrfamilienhaus gehört dir allein, ohne Eigentümergemeinschaft und Sonderumlage. Bayern kennt keine Baulasten. */
export function merkmaleFuer(art?: Objektart, ohneBaulasten = false): readonly Merkmal[] {
  return MERKMAL_REIHENFOLGE.filter(
    (m) => !(art === 'MFH' && m === 'WEG') && !(ohneBaulasten && m === 'GRUNDBUCH'),
  );
}

export const PRUEF_NAME: Readonly<Record<PruefArt, { name: string; knopf: string; erledigt: string }>> = {
  BESICHTIGUNG: { name: 'Besichtigung', knopf: 'Besichtigung buchen', erledigt: 'Besichtigt' },
  UNTERLAGEN: { name: 'Unterlagen', knopf: 'Unterlagen anfordern', erledigt: 'Unterlagen erhalten' },
  GUTACHTER: { name: 'Gutachter', knopf: 'Gutachter bestellen', erledigt: 'Bericht erhalten' },
};

const QUELLE_NAME = {
  EXPOSE: 'Exposé',
  VERKAEUFER: 'Verkäufer',
  MAKLER: 'Makler',
  MIETER: 'Mieter',
  BESICHTIGUNG: 'Besichtigung',
  UNTERLAGE: 'Unterlagen',
  GUTACHTEN: 'Gutachter',
  GRUNDBUCH: 'Grundbuch',
  BEHOERDE: 'Behörde',
  NOTAR: 'Notar',
  BANK: 'Bank',
} as const;

/** Wert eines Merkmals in seiner Einheit (Kerntypen: Fläche m² × 100, Miete Cent, Lage Basispunkte, Rest Kosten). */
export function formatMerkmal(m: Merkmal, wert: number): string {
  switch (m) {
    case 'WOHNFLAECHE':
      return flaeche(wert);
    case 'IST_MIETE':
      return euro(wert);
    case 'MIKROLAGE':
      return `${formatProzentAusBp(wert, 0)} des Regionsschnitts`;
    default:
      return euro(wert, true);
  }
}

export type AnzeigeArt = 'unbekannt' | 'angabe' | 'spanne' | 'geprueft';

export interface Anzeige {
  art: AnzeigeArt;
  /** Hauptaussage: der Wert in Worten („zwischen 59 m² und 62 m²“, „laut Aufmaß 61,2 m² statt 64 m²“). */
  text: string;
  /** Zweite Zeile: Herkunft und Stand („Unterlagen, Mai 2027“, „geschätzt“). */
  quelle: string | null;
  /** Hinweis je Hilfestufe („noch nicht geprüft“, „prüfen mit: Unterlagen“); in Stufe 3 leer. */
  hinweis: string | null;
}

/** Prüfschritte, die ein Merkmal (mindestens teilweise) aufdecken. */
export function pruefartenFuer(m: Merkmal): PruefArt[] {
  return (Object.keys(AUFDECKUNGSMATRIX) as PruefArt[]).filter((a) => AUFDECKUNGSMATRIX[a][m] !== undefined);
}

/** Erledigte Prüfschritte eines Angebots (nur abgeschlossene, nicht abgebrochene). */
export type ErledigtePruefungen = Pick<AngebotSicht, 'erledigt'>['erledigt'];

/** Prüfschritte, die ein Merkmal aufdecken und noch nicht erledigt sind. */
function offenePruefarten(m: Merkmal, erledigt: ErledigtePruefungen): PruefArt[] {
  return pruefartenFuer(m).filter((a) => !erledigt.some((e) => e.art === a && e.ergebnis === 'FERTIG'));
}

/** „prüfen mit: Besichtigung“; null, wenn jeder passende Prüfschritt schon erledigt ist. */
function pruefHinweis(m: Merkmal, erledigt: ErledigtePruefungen): string | null {
  const offen = offenePruefarten(m, erledigt);
  return offen.length === 0 ? null : `prüfen mit: ${offen.map((a) => PRUEF_NAME[a].name).join(' oder ')}`;
}

const PRUEF_QUELLE: Readonly<Record<PruefArt, 'BESICHTIGUNG' | 'UNTERLAGE' | 'GUTACHTEN'>> = {
  BESICHTIGUNG: 'BESICHTIGUNG',
  UNTERLAGEN: 'UNTERLAGE',
  GUTACHTER: 'GUTACHTEN',
};

/**
 * Erledigter Prüfschritt, der ein Merkmal nur bei Verdacht aufdeckt (Feuchte bei der Besichtigung) und nichts
 * bemerkt hat. Ohne Verdacht bleibt das Merkmal unbekannt, die Anzeige nennt aber, dass geschaut wurde.
 */
function ohneVerdacht(
  m: Merkmal,
  erledigt: ErledigtePruefungen,
  rundgang: RundgangSicht | null,
): ErledigtePruefungen[number] | undefined {
  return erledigt.find(
    (e) =>
      e.ergebnis === 'FERTIG' &&
      AUFDECKUNGSMATRIX[e.art][m] === 'VERDACHT' &&
      // Mit Rundgang zählt nur, was du angesehen hast. Vor ZR sagte die Besichtigung nichts zum Gemeinschaftseigentum.
      !(e.art === 'BESICHTIGUNG' && (rundgang !== null || m === 'WEG')),
  );
}

/** Wie die Prüfung den Wert nennt („laut Aufmaß“ statt „laut Unterlagen“). */
function laut(m: Merkmal, quelle: 'UNTERLAGE' | 'GUTACHTEN' | 'BESICHTIGUNG' | 'BANK'): string {
  if (quelle === 'BANK') return 'laut Bank';
  if (quelle === 'GUTACHTEN') return 'laut Gutachter';
  if (quelle === 'BESICHTIGUNG') return 'bei der Besichtigung';
  switch (m) {
    case 'WOHNFLAECHE':
      return 'laut Aufmaß';
    case 'IST_MIETE':
      return 'laut Mietvertrag';
    case 'WEG':
      return 'laut Protokollen';
    case 'GEWERKE':
      return 'laut Nachweisen';
    case 'GRUNDBUCH':
      return 'laut Baulastenverzeichnis';
    default:
      return 'laut Unterlagen';
  }
}

/** Was das Exposé zu Wohnfläche und Miete selbst nennt, zum Vergleich mit dem geprüften Wert. */
function exposeWert(m: Merkmal, expose: AngebotSicht['expose']): number | null {
  if (m === 'WOHNFLAECHE') return expose.flaecheM2x100;
  if (m === 'IST_MIETE') return expose.istMieteCent;
  return null;
}

/**
 * Was der Rundgang zu einer Zeile ohne Kostenspanne sagt (ZR): nicht angesehen, nichts aufgefallen oder aufgefallen. „Kein Verdacht“
 * gibt es nicht mehr, denn nicht jeder Schaden ist zu sehen.
 */
function rundgangEindruck(
  m: Merkmal,
  w: Wissensstand,
  r: RundgangSicht | null,
  hilfestufe: Hilfestufe,
): Anzeige | null {
  if (!r || !(m === 'GEWERKE' || m === 'FEUCHTE' || m === 'WEG')) return null;
  if (w.stufe !== 'UNBEKANNT' && w.stufe !== 'ANGABE') return null;
  const { stand } = r.urteil[m];
  return {
    art: 'unbekannt',
    text: r.offen && r.gesehen === 0 ? 'Besichtigung steht an' : `bei der Besichtigung ${STAND_TEXT[stand]}`,
    quelle: w.stufe === 'ANGABE' ? `${formatMerkmal(m, w.wert)} laut ${QUELLE_NAME[w.quelle]}` : null,
    hinweis:
      hilfestufe === 3
        ? null
        : m === 'WEG'
          ? 'Sicher klären das erst die Unterlagen.'
          : 'Sicher klärt das erst ein Gutachter.',
  };
}

/**
 * Anzeige eines Merkmals nach Wissensstand (Z06 T7): Angabe „laut Exposé“, Spanne „zwischen … und …“, Prüfergebnis
 * mit Quelle und Monat und, wo das Exposé etwas anderes behauptet hatte, mit der Abweichung. Hilfestufe 1 erklärt,
 * 2 nennt den Stand knapp, 3 zeigt nur die Werte.
 */
export function anzeigeFuer(
  m: Merkmal,
  w: Wissensstand,
  expose: AngebotSicht['expose'],
  hilfestufe: Hilfestufe,
  erledigt: ErledigtePruefungen = [],
  rundgang: RundgangSicht | null = null,
): Anzeige {
  const eindruck = rundgangEindruck(m, w, rundgang, hilfestufe);
  if (eindruck) return eindruck;
  switch (w.stufe) {
    case 'UNBEKANNT': {
      const geschaut = ohneVerdacht(m, erledigt, rundgang);
      if (geschaut) {
        const quelle = PRUEF_QUELLE[geschaut.art];
        return {
          art: 'unbekannt',
          text: `${laut(m, quelle)} kein Verdacht`,
          quelle: `${QUELLE_NAME[quelle]}, ${monatLang(geschaut.fertig)}`,
          hinweis: hilfestufe === 3 ? null : 'Sicher klärt das erst ein Gutachter.',
        };
      }
      return {
        art: 'unbekannt',
        text: 'unbekannt',
        quelle: null,
        hinweis: hilfestufe === 3 ? null : pruefHinweis(m, erledigt),
      };
    }
    case 'ANGABE': {
      const hinweis = pruefHinweis(m, erledigt);
      return {
        art: 'angabe',
        text: `${formatMerkmal(m, w.wert)} laut ${QUELLE_NAME[w.quelle]}`,
        quelle: null,
        hinweis:
          hilfestufe === 1
            ? hinweis === null
              ? 'noch nicht geprüft'
              : `noch nicht geprüft, ${hinweis}`
            : hilfestufe === 2
              ? 'nicht geprüft'
              : null,
      };
    }
    case 'SCHAETZUNG': {
      const [von, bis] = w.spanne;
      const ex = exposeWert(m, expose);
      return {
        art: 'spanne',
        text: `zwischen ${formatMerkmal(m, von)} und ${formatMerkmal(m, bis)}`,
        quelle: 'geschätzt',
        hinweis:
          hilfestufe === 3
            ? null
            : `${w.basis === 'BESICHTIGUNG' ? 'Eindruck bei der Besichtigung' : w.basis === 'UNTERLAGEN' ? 'Alter laut Unterlagen, der Zustand ist offen' : 'Schätzung'}${
                ex === null ? '' : `, im Exposé ${formatMerkmal(m, ex)}`
              }`,
      };
    }
    case 'GEPRUEFT': {
      const ex = exposeWert(m, expose);
      const wert = formatMerkmal(m, w.wert);
      const vergleich =
        ex === null ? '' : ex === w.wert ? ', wie im Exposé' : ` statt ${formatMerkmal(m, ex)} im Exposé`;
      return {
        art: 'geprueft',
        text: `${laut(m, w.quelle)} ${wert}${vergleich}`,
        quelle: `${QUELLE_NAME[w.quelle]}, ${monatLang(w.monat)}`,
        hinweis: null,
      };
    }
    case 'AMTLICH':
      return {
        art: 'geprueft',
        text: `laut ${QUELLE_NAME[w.quelle]} ${formatMerkmal(m, w.wert)}`,
        quelle: `${QUELLE_NAME[w.quelle]}, ${monatLang(w.monat)}`,
        hinweis: null,
      };
  }
}

/** In welchem Dokument ein Merkmal steht, mit Verhältniswort für den Satz. */
const PAPIER: Readonly<Partial<Record<Merkmal, { art: DokumentArt; name: string; im: string }>>> = {
  WOHNFLAECHE: { art: 'MIETVERTRAG', name: 'Mietvertrag', im: 'im Mietvertrag' },
  IST_MIETE: { art: 'MIETVERTRAG', name: 'Mietvertrag', im: 'im Mietvertrag' },
  WEG: { art: 'PROTOKOLL', name: 'Protokoll', im: 'im Protokoll' },
  GRUNDBUCH: { art: 'LASTEN', name: 'Baulastenverzeichnis', im: 'im Baulastenverzeichnis' },
};
const MIETERLISTE = { art: 'MIETVERTRAG', name: 'Mieterliste', im: 'in der Mieterliste' } as const;

type Papiere = AngebotSicht['dokumente'];

/**
 * Was dein eigenes Lesen zu einer Zeile sagt (Z25): Ohne Anstrich weißt du nur, dass du gelesen hast. „Kein Mangel“ folgt daraus nie.
 * null, wenn die Zeile schon belegt ist oder kein Papier dazugehört.
 */
function papierHinweis(m: Merkmal, w: Wissensstand, d: Papiere, art?: Objektart): string | null {
  const p = art === 'MFH' && PAPIER[m]?.art === 'MIETVERTRAG' ? MIETERLISTE : PAPIER[m];
  if (!d || !p || (w.stufe !== 'UNBEKANNT' && w.stufe !== 'ANGABE')) return null;
  if (d.offen) return 'die Unterlagen liegen bereit';
  if (!d.selbst) return null;
  if (!d.gelesen.includes(p.art)) return `${p.name} nicht geöffnet`;
  // Ein Teil der Mieterliste ist angestrichen: Für die übrigen Einheiten gilt weiter das Exposé.
  if (w.stufe === 'ANGABE' && w.quelle === 'VERKAEUFER') return 'nur einen Teil der Mieterliste angestrichen';
  return `${p.im} nichts angestrichen`;
}

function mitPapier(a: Anzeige, m: Merkmal, w: Wissensstand, d: Papiere, art?: Objektart): Anzeige {
  const hinweis = papierHinweis(m, w, d, art);
  if (!hinweis) return a;
  // Bei der Besichtigung aufgefallen: Der Eindruck bleibt stehen, das Papier ergänzt ihn.
  if (w.stufe === 'ANGABE' || a.text !== 'unbekannt') return { ...a, hinweis };
  return d?.offen ? { ...a, hinweis } : { ...a, text: hinweis, hinweis: null };
}

export type ZeilenId = Merkmal | 'HAUSGELD' | 'RUECKLAGE' | 'ERHOEHUNG';
export interface WissensZeile {
  merkmal: ZeilenId;
  name: string;
  anzeige: Anzeige;
}

/** Hausgeld, Rücklage und letzte Erhöhung nennt kein Exposé: Diese Zeilen gibt es erst, wenn ein Stapel abgeschlossen ist. */
export function papierZeilen(
  sicht: Pick<AngebotSicht, 'dokumente' | 'hausgeld' | 'ruecklageAnteilCent' | 'letzteErhoehung'> & {
    objektart?: Objektart;
  },
): WissensZeile[] {
  const d = sicht.dokumente;
  if (!d || d.offen) return [];
  const haus = sicht.objektart === 'MFH';
  const plan = haus ? 'Kostenaufstellung' : 'Wirtschaftsplan';
  const zeilen: WissensZeile[] = [];
  const name = haus ? 'Laufende Kosten im Monat, ohne Versicherung' : 'Hausgeld im Monat';
  if (sicht.hausgeld)
    zeilen.push({
      merkmal: 'HAUSGELD',
      name,
      anzeige: {
        art: 'geprueft',
        text: `${euro(sicht.hausgeld.gesamtCent)}, davon ${euro(sicht.hausgeld.eigenCent)} bei dir`,
        quelle: `laut ${plan}`,
        hinweis: null,
      },
    });
  else {
    const offen = !d.selbst
      ? 'Steht nicht auf deiner Checkliste, das findet nur, wer selbst liest.'
      : d.gelesen.includes(haus ? 'KOSTENAUFSTELLUNG' : 'WIRTSCHAFTSPLAN')
        ? `${haus ? 'in der' : 'im'} ${plan} nichts angestrichen`
        : `${plan} nicht geöffnet`;
    zeilen.push({
      merkmal: 'HAUSGELD',
      name,
      anzeige: { art: 'unbekannt', text: 'unbekannt', quelle: null, hinweis: offen },
    });
  }
  if (sicht.ruecklageAnteilCent !== undefined)
    zeilen.push({
      merkmal: 'RUECKLAGE',
      name: 'Anteil an der Erhaltungsrücklage',
      anzeige: {
        art: 'geprueft',
        text: euro(sicht.ruecklageAnteilCent),
        quelle: 'laut Vermögensbericht, das Geld bleibt bei der Gemeinschaft',
        hinweis: null,
      },
    });
  if (sicht.letzteErhoehung)
    zeilen.push({
      merkmal: 'ERHOEHUNG',
      name: 'Nächste Mieterhöhung',
      anzeige: {
        art: 'geprueft',
        text: `frühestens ${monatLang(sicht.letzteErhoehung.naechsteAb)}`,
        quelle: `laut Mietvertrag, die letzte war im ${monatLang(sicht.letzteErhoehung.monat)}`,
        hinweis: null,
      },
    });
  return zeilen;
}

/** Zeilen der Wissenstabelle in fester Reihenfolge, danach was nur in den Unterlagen steht. */
export function wissensZeilen(
  sicht: Pick<AngebotSicht, 'wissen' | 'expose' | 'erledigt'> &
    Partial<Pick<AngebotSicht, 'dokumente' | 'hausgeld' | 'ruecklageAnteilCent' | 'letzteErhoehung'>> & {
      objektart?: Objektart;
      ohneBaulasten?: true;
      rundgang?: RundgangSicht | null;
    },
  hilfestufe: Hilfestufe,
): WissensZeile[] {
  const zeilen = merkmaleFuer(sicht.objektart, sicht.ohneBaulasten).map((m): WissensZeile => {
    const w = sicht.wissen[m];
    const a = anzeigeFuer(m, w, sicht.expose, hilfestufe, sicht.erledigt, sicht.rundgang ?? null);
    return {
      merkmal: m,
      name: merkmalName(m, sicht.objektart),
      anzeige: mitPapier(a, m, w, sicht.dokumente, sicht.objektart),
    };
  });
  return [...zeilen, ...papierZeilen(sicht)];
}

/** Geprüft: so viele Merkmale haben mindestens eine Prüfstufe erreicht (Zähler „2 von 7 geprüft“). */
export function geprueftAnzahl(
  sicht: Pick<AngebotSicht, 'wissen'> & { objektart?: Objektart; ohneBaulasten?: true },
): {
  geprueft: number;
  gesamt: number;
} {
  // Der Beleihungswert gehört der Bank und steht nicht in der Merkmalstabelle des Exposés.
  const merkmale = merkmaleFuer(sicht.objektart, sicht.ohneBaulasten);
  const geprueft = merkmale.filter((m) => {
    const s = sicht.wissen[m].stufe;
    return s === 'GEPRUEFT' || s === 'AMTLICH';
  }).length;
  return { geprueft, gesamt: merkmale.length };
}

/** Dauer als Text: „ca. 1 Monat“ oder „1 bis 2 Monate“. */
export function dauerText(min: number, max: number): string {
  if (min === max) return min === 1 ? 'ca. 1 Monat' : `ca. ${min} Monate`;
  return `${min} bis ${max} Monate`;
}

/** Monat des Ergebnisses als Text: „Jan. 2027“ bzw. „zwischen Jan. 2027 und Feb. 2027“. */
export function fertigText(jetzt: MonthIndex, min: number, max: number): string {
  const von = monatLang(plusMonate(jetzt, min));
  return min === max ? von : `zwischen ${von} und ${monatLang(plusMonate(jetzt, max))}`;
}

/** Den Energieausweis nennt das Inserat, oder du siehst ihn bei der Besichtigung und in den Unterlagen. */
export function ausweisSichtbar(stand: Spielstand, sicht: AngebotSicht): boolean {
  return (
    !fehltImInserat(stand.meta.seed, sicht.id) ||
    sicht.erledigt.some((e) => e.art !== 'GUTACHTER' && e.ergebnis === 'FERTIG') ||
    (sicht.rundgang?.gesehen ?? 0) > 0
  );
}
