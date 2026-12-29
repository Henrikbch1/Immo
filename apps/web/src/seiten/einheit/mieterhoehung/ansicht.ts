/**
 * Mieterhöhungs-Assistent (S-22): reine Ansicht auf `pruefeErhoehung`. Der Kern entscheidet, die Ansicht übersetzt
 * Wege, Gründe, Grenzen und Sperrfristen in Text. Der Assistent bietet nie einen Betrag über dem Maximum an (AK-S22-1).
 */
import {
  ALLE_PARAMETER,
  type ErhoehungsPruefung,
  type GrundCode,
  type MonthIndex,
  pruefeErhoehung,
  type Rechtsgrundlage,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp, formatZahl, parseDeZahl } from '@immo/ui';
import { euro, monatLang } from '../../../spiel/texte.ts';
import { INDEX_DECKEL_STAND } from '../../vermietung/texte.ts';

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
  VPI_FEHLT: 'Für diesen Vertrag ist kein Basisindex hinterlegt.',
  NUR_NACH_MODERNISIERUNG: 'Geht nur nach einer abgenommenen Modernisierung dieser Wohnung.',
  SPERRE_559C: 'Nach dem vereinfachten Verfahren ist eine weitere Umlage grundsätzlich fünf Jahre gesperrt.',
  KAPPUNG_AUSGESCHOEPFT: 'Die Kappung in sechs Jahren ist ausgeschöpft.',
  UEBER_UMLAGE_ERKLAEREN: 'Die Modernisierungsumlage erklärst du bei der Maßnahme, nicht als freie Erhöhung.',
  BETRIEBSKOSTEN_SPAETER: 'Die Betriebskostenanpassung kommt in einer späteren Ausbaustufe.',
  UMLAGE_BEI_INDEXMIETE:
    'Indexmiete vereinbart: Umlegen darfst du nur Maßnahmen, die du nicht zu vertreten hast. Eine frei gewählte Modernisierung gehört nicht dazu.',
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

/** Weg, den der Assistent führt: § 558 bei Standardverträgen, § 557b bei Indexmiete. */
export type AktiverWeg = 'VERGLEICHSMIETE_558' | 'INDEX_557B';

export interface IndexAnsicht {
  mieteCent: number;
  wirksamAb: MonthIndex;
  /** Rechenweg als Satz: Miete mal neuer Index durch Basisindex. */
  rechnung: string;
  /** Satz zum Deckel, wenn er die Anpassung verkleinert. */
  deckel: string | null;
}

export interface ErhoehungsAnsicht {
  mvId: string;
  aktuelleMieteCent: number;
  wege: WegZeile[];
  vergleichsmieteZulaessig: boolean;
  /** Geführter Weg; `null`, wenn gerade keiner zulässig ist. */
  weg: AktiverWeg | null;
  /** Höchstbetrag des geführten Wegs (Kappung und Vergleichsmiete oder Indexmiete). */
  maximumCent: number | null;
  /** Wirksamkeit bei Versand in diesem Monat für den geführten Weg. */
  wirksamJetzt: MonthIndex;
  index: IndexAnsicht | null;
  /** Spielregel zur Zustimmung (Parameter, kein verdeckter Wert des Mieters, INV-09). */
  zustimmungText: string;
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
    kappungText: `Kappungsgrenze von ${formatProzentAusBp(k.wert, 0)} in drei Jahren`,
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
  const zulaessig = (w: Rechtsgrundlage) => wege.find((x) => x.weg === w)?.zulaessig ?? false;
  const weg: AktiverWeg | null = zulaessig('VERGLEICHSMIETE_558')
    ? 'VERGLEICHSMIETE_558'
    : zulaessig('INDEX_557B')
      ? 'INDEX_557B'
      : null;
  // Indexvertrag mit Basis: es gelten die Fristen des § 557b, nicht die des § 558.
  const idx = p.index;
  const index: IndexAnsicht | null = idx
    ? {
        mieteCent: idx.mieteCent,
        wirksamAb: idx.wirksamAb,
        rechnung: `${euro(p.aktuelleMieteCent, true)} mal ${indexText(idx.aktuell)} durch ${indexText(idx.basis)} ergibt ${euro(idx.ohneDeckelCent ?? idx.mieteCent, true)}.`,
        deckel:
          idx.ohneDeckelCent !== undefined
            ? `Vom Anstieg über ${formatProzentAusBp(ALLE_PARAMETER['lease.index.deckel.schwelle'].wert, 0)} im Jahr zählt hier nur die Hälfte: Erlaubt sind ${euro(idx.mieteCent, true)}. ${INDEX_DECKEL_STAND}`
            : null,
      }
    : null;
  const versand = idx ? idx.fruehesterVersand : p.fruehesterVersand;
  const wirksam = idx ? idx.wirksamAb : p.wirksamAb;
  const spaeter = versand > s.uhr.monat;
  const sperren = idx
    ? [
        idx.fruehesterVersand <= s.uhr.monat
          ? 'Die Miete ist bis zur Wirksamkeit mindestens ein Jahr unverändert: erfüllt.'
          : `Die Miete bleibt nach einer Anpassung mindestens ein Jahr gleich: erfüllt für einen Versand ab ${monatLang(idx.fruehesterVersand)}.`,
      ]
    : [
        p.sperrfristen.unveraendert15ErfuelltAb <= s.uhr.monat
          ? 'Die Miete ist bis zur Wirksamkeit seit mindestens 15 Monaten unverändert: erfüllt.'
          : `Die Miete muss bis zur Wirksamkeit 15 Monate unverändert sein: erfüllt für einen Versand ab ${monatLang(p.sperrfristen.unveraendert15ErfuelltAb)}.`,
        p.sperrfristen.seitLetzter12ErfuelltAb <= s.uhr.monat
          ? 'Seit der letzten Erhöhung sind mindestens 12 Monate vergangen: erfüllt.'
          : `Seit der letzten Erhöhung müssen 12 Monate vergangen sein: erfüllt für einen Versand ab ${monatLang(p.sperrfristen.seitLetzter12ErfuelltAb)}.`,
      ];
  const quote = (id: 'lease.zustimmung.quote' | 'lease.klage.quote') =>
    formatZahl(ALLE_PARAMETER[id].wert / 1_000, 0);
  return {
    mvId,
    aktuelleMieteCent: p.aktuelleMieteCent,
    wege,
    vergleichsmieteZulaessig: zulaessig('VERGLEICHSMIETE_558'),
    weg,
    maximumCent: weg === 'INDEX_557B' ? (index?.mieteCent ?? null) : (p.grenzen?.maximumCent ?? null),
    wirksamJetzt: weg === 'INDEX_557B' && index ? index.wirksamAb : p.wirksamAb,
    index,
    zustimmungText:
      weg === 'INDEX_557B'
        ? 'Eine Indexanpassung braucht keine Zustimmung. Die Erklärung in Textform genügt.'
        : `Im Spiel stimmen etwa ${quote('lease.zustimmung.quote')} von 10 Mietern einer zulässigen Erhöhung zu (geschätzt, Vereinfachung). Lehnt der Mieter ab, kannst du auf Zustimmung klagen; etwa ${quote('lease.klage.quote')} von 10 Klagen haben Erfolg.`,
    grenzen: grenzenAus(p),
    sperrfristen: sperren,
    fruehesterVersand: versand,
    wirksamAb: wirksam,
    fruehestensText: spaeter
      ? `Frühestens möglich: Versand ${monatLang(versand)}, wirksam ab ${monatLang(wirksam)}.`
      : null,
  };
}

/** Betrag in Cent, auf Maximum und Aktuell begrenzt; `null` bei leerer oder ungültiger Eingabe. */
export function begrenzterBetrag(eingabe: string, a: ErhoehungsAnsicht): number | null {
  if (a.maximumCent === null) return null;
  const zahl = parseDeZahl(eingabe);
  if (zahl === null || zahl <= 0) return null;
  const cent = Math.round(zahl * 100);
  return Math.min(Math.max(cent, a.aktuelleMieteCent), a.maximumCent);
}

/** Erhöhung möglich: ein Weg ist zulässig und das Maximum liegt über der aktuellen Miete. */
export function erhoehungMoeglich(a: ErhoehungsAnsicht): boolean {
  return a.weg !== null && a.maximumCent !== null && a.maximumCent > a.aktuelleMieteCent;
}

/** VPI-Niveau (Basis 1 000 000 = 100,0) als „104,2“. */
function indexText(niveau: number): string {
  return formatZahl(niveau / 10_000, 1);
}

/** Gesetzte Textalternative des Zahlenstrahls (A11y): dieselben Zahlen als Satz. */
export function zahlenstrahlText(g: GrenzenAnsicht): string {
  return `Aktuelle Miete ${euro(g.aktuellCent, true)}, ${g.kappungText} ergibt ${euro(g.kappungCent, true)}, Vergleichsmiete etwa ${euro(g.vergleichsmieteCent, true)} (geschätzt), zulässig höchstens ${euro(g.maximumCent, true)}.`;
}
