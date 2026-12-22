/**
 * Maßnahmen und Projekte (02 §2.11, 12 §4.3): Angebote mit Streuung nach Anbieterqualität und verdeckten Mehrkosten,
 * Abschläge, Erhaltungsanteil, Wertzuwachs (INV-20) und der Fortschritt für den Tracker. Die Wahrheit der Mehrkosten
 * (`mehrkostenCent`) bleibt bis zur Abnahme verdeckt; die Angebote zeigen nur Preis, Dauer und Qualität.
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { alterMonate, austauschKostenCent, lebensdauerMonate } from './bauteile.ts';
import type { Bauprojekt, Bauteil, BauteilTyp, Gebaeude, MassnahmeUmfang, ProjektAngebot } from './typen.ts';

const EINS = 10_000;

export function projektId(objektId: string, nr: number): string {
  return `PRJ-${objektId}-${nr}`;
}

/** Richtwert des Preises: gleichartiger Ersatz, bei einer Modernisierung mit Aufschlag für die bessere Ausführung. */
export function richtpreisCent(
  g: Pick<Gebaeude, 'flaecheM2x100'>,
  b: Bauteil,
  umfang: MassnahmeUmfang,
): Cents {
  const basis = austauschKostenCent(g, b);
  return umfang === 'MODERNISIERUNG'
    ? cents(roundHalfAwayFromZero((basis * (EINS + pw('building.modernisierung.aufschlag'))) / EINS))
    : basis;
}

/**
 * Drei Angebote, Qualität 1 bis 3: Preis = Richtwert × (1 + (Qualität − 2) × Preisstufe + Streuung), Dauer = Bauzeit des
 * Bauteils plus Streuung. Der Würfel kommt vom Aufrufer (Strom `BUILDING`, Schlüssel Projekt), die Folge ist deterministisch.
 */
export function erzeugeProjektAngebote(
  g: Pick<Gebaeude, 'flaecheM2x100'>,
  b: Bauteil,
  umfang: MassnahmeUmfang,
  z: Zufall,
  /** Preisabschlag über deinen Handwerker (Netzwerk); er senkt jedes Angebot, nicht das Risiko oder die Dauer. */
  nachlassBp = 0,
): ProjektAngebot[] {
  const richt = richtpreisCent(g, b, umfang);
  const streu = pw('building.angebote.streuung');
  const stufe = pw('building.angebote.preisstufe');
  const dauerMax = pw('building.angebote.dauerStreuung');
  return ([1, 2, 3] as const).map((q, i) => {
    const abw = z.ganz(-streu, streu, i * 2);
    const faktor = EINS + (q - 2) * stufe + abw;
    return {
      nr: q,
      kostenCent: mitNachlass(roundHalfAwayFromZero((richt * faktor) / EINS), nachlassBp),
      dauerMonate: pw(`building.dauer.${b.typ}`) + z.ganz(0, dauerMax, i * 2 + 1),
      zusatzRisikoBp: pw(`building.angebote.zusatzRisiko.${q}`),
      qualitaet: q,
    };
  });
}

function mitNachlass(preisCent: number, nachlassBp: number): Cents {
  return cents(preisCent - roundHalfAwayFromZero((preisCent * nachlassBp) / EINS));
}

/** Verdeckte Mehrkosten im Bau: mit der Wahrscheinlichkeit des Angebots bis zum Höchstwert der Angebotssumme. */
export function wuerfleMehrkosten(angebot: ProjektAngebot, z: Zufall): Cents {
  if (z.ganz(0, EINS - 1, 0) >= angebot.zusatzRisikoBp) return cents(0);
  const anteil = z.ganz(1, pw('building.angebote.mehrkostenMax'), 1);
  return cents(roundHalfAwayFromZero((angebot.kostenCent * anteil) / EINS));
}

/** Anteil der Kosten, der ohnehin Instandhaltung gewesen wäre: Alter durch Lebensdauer, höchstens 100 %. */
export function erhaltungsanteilBp(b: Bauteil, monat: MonthIndex): number {
  const leb = lebensdauerMonate(b);
  return Math.min(EINS, Math.floor((alterMonate(b, monat) * EINS) / leb));
}

/** Förderung: beim Heizungstausch als Modernisierung ein fester Anteil der Kosten, sonst keine. */
export function foerderungCent(typ: BauteilTyp, umfang: MassnahmeUmfang, kostenCent: Cents): Cents {
  if (typ !== 'HEIZUNG' || umfang !== 'MODERNISIERUNG') return cents(0);
  return cents(roundHalfAwayFromZero((kostenCent * pw('building.foerderung.HEIZUNG')) / EINS));
}

/** Gesamtkosten der Abnahme: Angebot plus Mehrkosten. */
export function gesamtkostenCent(p: Pick<Bauprojekt, 'kostenCent' | 'mehrkostenCent'>): Cents {
  return cents(p.kostenCent + p.mehrkostenCent);
}

/** Abschlag je Bauzeitmonat: Angebotssumme ohne Einbehalt, gleichmäßig verteilt. */
export function abschlagCent(p: Pick<Bauprojekt, 'kostenCent' | 'dauerMonate'>): Cents {
  const ohneEinbehalt = roundHalfAwayFromZero(
    (p.kostenCent * (EINS - pw('building.abschlag.einbehalt'))) / EINS,
  );
  return cents(Math.floor(ohneEinbehalt / Math.max(1, p.dauerMonate)));
}

/** Letzter Bauzeitmonat (die Abnahme folgt im Monat danach). */
export function abnahmeMonatPlan(baubeginn: MonthIndex, dauerMonate: number): MonthIndex {
  return plusMonate(baubeginn, dauerMonate);
}

/**
 * Wertzuwachs der Immobilie durch die Maßnahme (INV-20): höchstens Kosten mal Faktor, der Faktor liegt unter der
 * Obergrenze. Gilt nur für abgenommene Projekte; Marktbewegung ist davon getrennt (02 §2.16).
 */
export function wertzuwachsCent(
  p: Pick<Bauprojekt, 'umfang' | 'status' | 'kostenCent' | 'mehrkostenCent'>,
): Cents {
  if (p.status !== 'ABGENOMMEN') return cents(0);
  const faktor = Math.min(pw(`building.wert.faktor.${p.umfang}`), pw('building.wert.faktor.max'));
  return cents(roundHalfAwayFromZero((gesamtkostenCent(p) * faktor) / EINS));
}

export interface ProjektFortschritt {
  status: Bauprojekt['status'];
  /** Schritte des Ablaufs, geordnet: Index des aktuellen Schritts (0 = geplant) und Zahl der Schritte. */
  schritt: number;
  schritte: number;
  /** Monate bis zur Abnahme (0 nach der Abnahme; null, solange der Zeitplan fehlt). */
  restMonate: number | null;
  /** Anteil der Bauzeit in bp (0 bis 10.000). */
  baufortschrittBp: number;
}

const ABLAUF: readonly Bauprojekt['status'][] = [
  'GEPLANT',
  'ANGEBOTE',
  'ANGEKUENDIGT',
  'BEAUFTRAGT',
  'BAU',
  'ABGENOMMEN',
];

/** Sicht für den Tracker (K-14): Schritt, Restzeit und Baufortschritt, ohne verdeckte Mehrkosten. */
export function projektFortschritt(p: Bauprojekt, monat: MonthIndex): ProjektFortschritt {
  const schritt = ABLAUF.indexOf(p.status);
  let rest: number | null = null;
  let fortschritt = 0;
  if (p.status === 'ABGENOMMEN') {
    rest = 0;
    fortschritt = EINS;
  } else if (p.baubeginn !== undefined) {
    const ende = abnahmeMonatPlan(p.baubeginn, p.dauerMonate);
    rest = Math.max(0, ende - monat);
    fortschritt = Math.min(
      EINS,
      Math.max(0, Math.floor(((monat - p.baubeginn) * EINS) / Math.max(1, p.dauerMonate))),
    );
  }
  return {
    status: p.status,
    schritt,
    schritte: ABLAUF.length,
    restMonate: rest,
    baufortschrittBp: fortschritt,
  };
}
