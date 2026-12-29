/**
 * Was aus einem Angebot wurde, das du geprüft und nicht gekauft hast (Z26). Gelesen wird nur aus dem Spielstand, geändert nichts.
 *
 * - Erst zwölf Monate nach der Entscheidung und nur, wenn das Angebot weg ist: Vorher verriete die Auflösung Verdecktes (INV-09).
 * - Der Wert ist der, aus dem der Verkäufer seinen Preis gebildet hat (`verkaeufer.aufschlagBp`), abzüglich der Mängel, die er
 *   nicht genannt hat. Damit gilt derselbe Wertkern wie für eigene Objekte (INV-17).
 * - Je Mangel steht dabei, ob du ihn erkennen konntest. Was niemand sehen konnte, ist Pech und kein Fehler.
 */
import { type AngebotsWissen, MANGEL_JE_MERKMAL } from '../akquise/typen.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import { papierZu } from '../dokumente/rueckblick.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import { type Cents, cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { bauteilZu } from '../maengel/bauteil.ts';
import { type MangelSpuren, mangelSpuren } from '../maengel/logik.ts';
import { pw } from '../parameter/parameter.ts';
import { preisveraenderungBp } from '../region/verlauf.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

const EINS = 10_000;

/**
 * `ERKANNT`: belegt oder von dir angestrichen. `UEBERSEHEN`: Es gab ein Zeichen in dem, was dir vorlag, und du hast es nicht angestrichen.
 * `NICHT_GEPRUEFT`: Dieser Prüfschritt fehlte. `VERBORGEN`: Auch wer nachsah, konnte es nicht sehen.
 */
export type Erkennbar = 'ERKANNT' | 'UEBERSEHEN' | 'NICHT_GEPRUEFT' | 'VERBORGEN';

export interface SchicksalMangel {
  code: MangelCode;
  bauteil?: BauteilTyp;
  kostenCent: Cents;
  erkennbar: Erkennbar;
  spuren: MangelSpuren;
}

export interface Schicksal {
  angebotId: string;
  /** Monat, in dem es sich entschieden hat: dein Abbruch, das Ende des Angebots im Kauf oder deine letzte Prüfung. */
  entschieden: MonthIndex;
  /** `ABGELEHNT`: du hast abgebrochen. `ZU_SPAET`: Du hattest geboten und das Angebot war weg. `OHNE_GEBOT`: geprüft, nie geboten. */
  weg: 'ABGELEHNT' | 'ZU_SPAET' | 'OHNE_GEBOT';
  ausgang: 'VERKAUFT' | 'ZURUECKGEZOGEN';
  preisCent: Cents;
  /** Wert, wie ihn Lage, Miete und gezeigter Zustand hergaben. */
  wertGezeigtCent: Cents;
  /** Wert mit den Mängeln, die der Verkäufer nicht genannt hat. */
  wertCent: Cents;
  /** Preis gegen Wert in Basispunkten; positiv heißt zu teuer. */
  abstandBp: number;
  urteil: 'ZU_TEUER' | 'FAIR' | 'GUENSTIG';
  maengel: SchicksalMangel[];
  /** Preisentwicklung der Region in den zwölf Monaten danach; `null` ohne Aufzeichnung. */
  marktBp: number | null;
}

/** Ob du den Mangel vor deiner Entscheidung erkennen konntest. */
export function erkennbar(code: MangelCode, w: AngebotsWissen, spuren: MangelSpuren): Erkennbar {
  if (w.befunde[code] !== undefined) return 'ERKANNT';
  const papier = spuren.papierStand;
  const stelle = spuren.stellenStand;
  if (papier === 'ANGESTRICHEN' || stelle === 'ANGESTRICHEN') return 'ERKANNT';
  if (papier !== undefined || stelle === 'AUFGEFALLEN' || spuren.hinweis === 1) return 'UEBERSEHEN';
  if (stelle === 'NICHT_ANGESEHEN') return 'NICHT_GEPRUEFT';
  if (stelle === 'NICHTS_AUFGEFALLEN') return 'VERBORGEN';
  const imHaus = MANGEL_JE_MERKMAL[code] === 'GEWERKE' || MANGEL_JE_MERKMAL[code] === 'FEUCHTE';
  return (imHaus ? spuren.besichtigt : spuren.unterlagen) === 1 ? 'VERBORGEN' : 'NICHT_GEPRUEFT';
}

/** Wann und wie es für dich endete; `null`, wenn du gekauft, nie geprüft oder noch nicht entschieden hast. */
function entscheidung(
  s: Pick<Spielstand, 'deals'>,
  a: Angebot,
  w: AngebotsWissen,
): Pick<Schicksal, 'entschieden' | 'weg'> | null {
  const deals = Object.values(s.deals).filter((d) => d.angebotId === a.id);
  if (deals.some((d) => d.ende === undefined && d.status !== 'SICHTUNG')) return null;
  const letzter = deals
    .filter((d) => d.ende !== undefined)
    .sort((x, y) => x.seit - y.seit)
    .at(-1);
  const geprueft = w.erledigt.filter((e) => e.ergebnis === 'FERTIG');
  if (geprueft.length === 0 && (letzter?.gebote.length ?? 0) === 0) return null;
  if (letzter?.ende) {
    const weg =
      letzter.ende.grund === 'ABBRUCH' ? 'ABGELEHNT' : letzter.gebote.length > 0 ? 'ZU_SPAET' : 'OHNE_GEBOT';
    return { entschieden: letzter.ende.monat, weg };
  }
  const zuletzt = geprueft.reduce<number>((m, e) => Math.max(m, e.fertig), 0) as MonthIndex;
  return { entschieden: zuletzt, weg: 'OHNE_GEBOT' };
}

/** Auflösung eines Angebots, sobald sie fällig ist. */
export function schicksal(s: Spielstand, angebotId: string): Schicksal | null {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  const w = Object.hasOwn(s.wissen, angebotId) ? s.wissen[angebotId] : undefined;
  if (!a || !w || a.status === 'AKTIV') return null;
  const e = entscheidung(s, a, w);
  if (!e) return null;
  const faellig = plusMonate(e.entschieden, pw('aufloesung.nachMonaten'));
  if (s.uhr.monat < faellig) return null;

  const start = a.preise?.[0]?.preisCent ?? a.preisCent;
  const gezeigt = Math.round((start * EINS) / (EINS + a.verkaeufer.aufschlagBp));
  const abzug = a.wahr.maengel.reduce((x, m) => x + m.kostenCent, 0);
  const wert = Math.max(gezeigt - abzug, Math.round((gezeigt * pw('val.untergrenze')) / EINS));
  const abstandBp = Math.round(((a.preisCent - wert) * EINS) / wert);
  return {
    angebotId,
    ...e,
    ausgang: a.status === 'WEGGEKAUFT' ? 'VERKAUFT' : 'ZURUECKGEZOGEN',
    preisCent: a.preisCent,
    wertGezeigtCent: cents(gezeigt),
    wertCent: cents(wert),
    abstandBp,
    urteil:
      abstandBp >= pw('aufloesung.zuTeuerAb')
        ? 'ZU_TEUER'
        : abstandBp <= pw('aufloesung.guenstigBis')
          ? 'GUENSTIG'
          : 'FAIR',
    maengel: a.wahr.maengel.map((m) => {
      const bauteil = bauteilZu(m);
      const mangel = { ...m, ...(bauteil ? { bauteil } : {}) };
      const spuren = mangelSpuren(a.objektart, mangel, w, papierZu(w, a, s.meta.seed, m.code));
      return {
        code: m.code,
        ...(bauteil ? { bauteil } : {}),
        kostenCent: m.kostenCent,
        erkennbar: erkennbar(m.code, w, spuren),
        spuren,
      };
    }),
    marktBp: preisveraenderungBp(s, a.regionId, e.entschieden, faellig),
  };
}

export interface Aufloesungen {
  /** Höchstens `aufloesung.faelleJeJahr`, nach Monat geordnet. */
  faelle: Schicksal[];
  /** Alle geprüften und nicht gekauften Angebote, die sich in dem Jahr aufgelöst haben. */
  gesamt: number;
  zuTeuer: number;
  guenstig: number;
  /** Entscheidungen aus dem Jahr des Berichts selbst: Sie lösen sich im nächsten auf. */
  wartend: number;
}

/** Was du übersehen oder nicht geprüft hast, in Cent. */
function versaeumt(x: Schicksal): number {
  return x.maengel.reduce(
    (n, m) => n + (m.erkennbar === 'UEBERSEHEN' || m.erkennbar === 'NICHT_GEPRUEFT' ? m.kostenCent : 0),
    0,
  );
}

/**
 * Auflösungen im Bericht des Jahres `jahr`: Entscheidungen des Vorjahres. Zuerst je ein Fall mit Übersehenem, eine gute Absage und
 * ein günstiges Angebot, dann nach Abstand zwischen Preis und Wert. Ein fairer Preis ohne Mangel lehrt nichts und fehlt.
 */
export function aufloesungenDesJahres(s: Spielstand, jahr: number): Aufloesungen {
  const nach = pw('aufloesung.nachMonaten');
  const alle = Object.keys(s.wissen)
    .sort()
    .map((id) => schicksal(s, id))
    .filter((x): x is Schicksal => x !== null && jahrVon(plusMonate(x.entschieden, nach)) === jahr);
  const abstand = (x: Schicksal) => Math.abs(x.preisCent - x.wertCent);
  const lehrreich = alle.filter((x) => x.urteil !== 'FAIR' || x.maengel.length > 0);
  const gewaehlt: Schicksal[] = [];
  const nimm = (kandidaten: Schicksal[], mass: (x: Schicksal) => number) => {
    const bester = kandidaten
      .filter((x) => !gewaehlt.includes(x))
      .sort((x, y) => mass(y) - mass(x) || (x.angebotId < y.angebotId ? -1 : 1))[0];
    if (bester) gewaehlt.push(bester);
  };
  nimm(
    lehrreich.filter((x) => versaeumt(x) > 0),
    versaeumt,
  );
  nimm(
    lehrreich.filter((x) => x.urteil === 'ZU_TEUER'),
    abstand,
  );
  nimm(
    lehrreich.filter((x) => x.urteil === 'GUENSTIG'),
    abstand,
  );
  const wartend = Object.keys(s.wissen).filter((id) => {
    const a = s.angebote[id];
    const w = s.wissen[id];
    const e = a && w && a.status !== 'AKTIV' ? entscheidung(s, a, w) : null;
    return e !== null && jahrVon(e.entschieden) === jahr;
  }).length;
  const max = pw('aufloesung.faelleJeJahr');
  while (gewaehlt.length < max && gewaehlt.length < lehrreich.length) nimm(lehrreich, abstand);
  return {
    faelle: gewaehlt.slice(0, max).sort((x, y) => x.entschieden - y.entschieden),
    gesamt: alle.length,
    zuTeuer: alle.filter((x) => x.urteil === 'ZU_TEUER').length,
    guenstig: alle.filter((x) => x.urteil === 'GUENSTIG').length,
    wartend,
  };
}
