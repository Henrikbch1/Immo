/**
 * Mieterhöhungs-Assistent (S-22): reine Ansicht auf `pruefeErhoehung`. Der Kern entscheidet, die Ansicht übersetzt
 * Wege, Gründe, Grenzen und Sperrfristen in Text. Der Assistent bietet nie einen Betrag über dem Maximum an (AK-S22-1).
 */
import {
  type ErhoehungsPruefung,
  type GrundCode,
  type MonthIndex,
  pruefeErhoehung,
  type Rechtsgrundlage,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp, parseDeZahl } from '@immo/ui';
import { euro, monatLang } from '../../../spiel/texte.ts';

export const WEG_TITEL: Readonly<Record<Rechtsgrundlage, string>> = {
  VERGLEICHSMIETE_558: 'Anpassung an die ortsübliche Vergleichsmiete (§ 558 BGB)',
  INDEX_557B: 'Indexanpassung (§ 557b BGB)',
  STAFFEL_557A: 'Staffelmiete (§ 557a BGB)',
  MODERNISIERUNG_559: 'Modernisierungsumlage (§ 559 BGB)',
  BETRIEBSKOSTEN_560: 'Betriebskostenanpassung (§ 560 BGB)',
};

export const GRUND_TEXT: Readonly<Record<GrundCode, string>> = {
  EINHEIT_NICHT_AKTIV: 'Die Einheit ist nicht vermietet.',
  KUENDIGUNG_LAEUFT: 'Es läuft eine Kündigung. Eine Erhöhung ergibt jetzt keinen Sinn.',
  STAFFEL_VEREINBART: 'Staffelmiete vereinbart: Eine Erhöhung auf die Vergleichsmiete ist ausgeschlossen.',
  INDEX_VEREINBART: 'Indexmiete vereinbart: Eine Erhöhung auf die Vergleichsmiete ist ausgeschlossen.',
  KEIN_INDEXVERTRAG: 'Der Vertrag ist kein Indexmietvertrag.',
  KEINE_STAFFEL: 'Der Vertrag enthält keine Staffel.',
  STAFFEL_AUTOMATISCH: 'Die Staffel greift zu den vereinbarten Terminen von selbst.',
  SPERRFRIST: 'Die Sperrfristen sind noch nicht erfüllt.',
  KEIN_SPIELRAUM: 'Die Miete liegt schon an der zulässigen Grenze.',
  VPI_FEHLT: 'Der Verbraucherpreisindex ist in diesem Spiel noch nicht hinterlegt.',
  NUR_NACH_MODERNISIERUNG: 'Geht nur nach einer Modernisierung. Die gibt es in diesem Spielstand noch nicht.',
  BETRIEBSKOSTEN_SPAETER: 'Die Betriebskostenanpassung kommt in einer späteren Ausbaustufe.',
  BEREITS_VERSANDT: 'Es läuft schon eine Mieterhöhung für diese Einheit.',
};

export interface WegZeile {
  weg: Rechtsgrundlage;
  titel: string;
  zulaessig: boolean;
  grund: string | null;
}

export interface GrenzenAnsicht {
  aktuellCent: number;
  kappungCent: number;
  vergleichsmieteCent: number;
  maximumCent: number;
  kappungText: string;
  quelleText: string;
  konflikt: string | null;
  /** Welche Grenze das Maximum bestimmt. */
  engsteGrenze: 'KAPPUNG' | 'VERGLEICHSMIETE';
}

export interface ErhoehungsAnsicht {
  mvId: string;
  aktuelleMieteCent: number;
  wege: WegZeile[];
  vergleichsmieteZulaessig: boolean;
  grenzen: GrenzenAnsicht | null;
  sperrfristen: string[];
  /** Erster Versandmonat, in dem alle Sperrfristen erfüllt sind. */
  fruehesterVersand: MonthIndex;
  wirksamAb: MonthIndex;
  /** Nur gesetzt, wenn der Versand erst später möglich ist. */
  fruehestensText: string | null;
}

function grenzenAus(p: ErhoehungsPruefung): GrenzenAnsicht | null {
  const g = p.grenzen;
  if (!g) return null;
  const k = g.kappung;
  return {
    aktuellCent: p.aktuelleMieteCent,
    kappungCent: g.kappungCent,
    vergleichsmieteCent: g.vergleichsmieteCent,
    maximumCent: g.maximumCent,
    kappungText: `Kappungsgrenze ${formatProzentAusBp(k.wert, 0)} in drei Jahren`,
    quelleText: `${k.quelle}, Stand ${k.stand}`,
    konflikt: k.konflikt ?? null,
    engsteGrenze: g.kappungCent <= g.vergleichsmieteCent ? 'KAPPUNG' : 'VERGLEICHSMIETE',
  };
}

export function erhoehungsAnsicht(s: Spielstand, welt: Welt, mvId: string): ErhoehungsAnsicht {
  const p = pruefeErhoehung(s, welt, mvId, s.uhr.monat);
  const wege = p.wege.map<WegZeile>((w) => ({
    weg: w.weg,
    titel: WEG_TITEL[w.weg],
    zulaessig: w.zulaessig,
    grund: w.grund ? GRUND_TEXT[w.grund] : null,
  }));
  const spaeter = p.fruehesterVersand > s.uhr.monat;
  const sperren = [
    p.sperrfristen.unveraendert15ErfuelltAb <= s.uhr.monat
      ? 'Die Miete ist bis zur Wirksamkeit seit mindestens 15 Monaten unverändert: erfüllt.'
      : `Die Miete muss bis zur Wirksamkeit 15 Monate unverändert sein: erfüllt für einen Versand ab ${monatLang(p.sperrfristen.unveraendert15ErfuelltAb)}.`,
    p.sperrfristen.seitLetzter12ErfuelltAb <= s.uhr.monat
      ? 'Seit der letzten Erhöhung sind mindestens 12 Monate vergangen: erfüllt.'
      : `Seit der letzten Erhöhung müssen 12 Monate vergangen sein: erfüllt für einen Versand ab ${monatLang(p.sperrfristen.seitLetzter12ErfuelltAb)}.`,
  ];
  return {
    mvId,
    aktuelleMieteCent: p.aktuelleMieteCent,
    wege,
    vergleichsmieteZulaessig: wege.find((w) => w.weg === 'VERGLEICHSMIETE_558')?.zulaessig ?? false,
    grenzen: grenzenAus(p),
    sperrfristen: sperren,
    fruehesterVersand: p.fruehesterVersand,
    wirksamAb: p.wirksamAb,
    fruehestensText: spaeter
      ? `Frühestens möglich: Versand ${monatLang(p.fruehesterVersand)}, wirksam ab ${monatLang(p.wirksamAb)}.`
      : null,
  };
}

/** Betrag in Cent, auf Maximum und Aktuell begrenzt; `null` bei leerer oder ungültiger Eingabe. */
export function begrenzterBetrag(eingabe: string, a: ErhoehungsAnsicht): number | null {
  if (!a.grenzen) return null;
  const zahl = parseDeZahl(eingabe);
  if (zahl === null || zahl <= 0) return null;
  const cent = Math.round(zahl * 100);
  return Math.min(Math.max(cent, a.aktuelleMieteCent), a.grenzen.maximumCent);
}

/** Gesetzte Textalternative des Zahlenstrahls (A11y): dieselben Zahlen als Satz. */
export function zahlenstrahlText(g: GrenzenAnsicht): string {
  return `Aktuelle Miete ${euro(g.aktuellCent, true)}, ${g.kappungText} ergibt ${euro(g.kappungCent, true)}, Vergleichsmiete etwa ${euro(g.vergleichsmieteCent, true)} (geschätzt), zulässig höchstens ${euro(g.maximumCent, true)}.`;
}
