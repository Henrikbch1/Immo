/**
 * Texte der Bankentscheidung (03 S-17): der Kern liefert Begründungscodes mit Zahlen, die Oberfläche formuliert.
 * Du-Anrede, keine Gedankenstriche, Beträge nur über `@immo/ui`.
 */
import type { Begruendungscode, Entscheidung, Grund, Hebel } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro } from '../../spiel/texte.ts';

const z = (g: Grund, k: string): number => g.zahlen[k] ?? 0;

type SatzFn = (g: Grund) => string;

export const GRUND_SAETZE: Readonly<Record<Begruendungscode, SatzFn>> = {
  BESCHAEFTIGUNG_NICHT_GEFESTIGT: () =>
    'Dein Arbeitsverhältnis ist befristet oder noch in der Probezeit. Viele Banken finanzieren nur bei unbefristeter Beschäftigung; diese tut es nicht. Eine Übernahmezusage oder ein zweiter Kreditnehmer können helfen.',
  SELBSTSTAENDIG_ZU_KURZ: (g) =>
    `Du bist erst ${z(g, 'jahre')} Jahre selbständig. Diese Bank verlangt mindestens ${z(g, 'minJahre')} Jahre.`,
  SCHUFA: () =>
    'Die Schufa zeigt einen negativen Eintrag. In diesem Spiel finanziert diese Bank dann nicht (Annahme). Prüf deine Schufa vorab.',
  KAUFPREIS_UEBER_MARKTWERT: (g) =>
    `Der Kaufpreis ${euro(z(g, 'kaufpreisCent'), true)} liegt über dem Marktwert von ${euro(z(g, 'marktwertCent'), true)}. Das sind ${euro(z(g, 'differenzCent'), true)} mehr, die keine Sicherheit hinterlegen.`,
  NEBENKOSTEN_NICHT_FINANZIERBAR: (g) =>
    `Das Darlehen ${euro(z(g, 'darlehenCent'), true)} würde die Kaufnebenkosten von ${euro(z(g, 'knkCent'), true)} mitfinanzieren. Diese Bank finanziert höchstens ${euro(z(g, 'maxFormalCent'), true)}.`,
  DARLEHEN_UEBER_BELEIHUNGSWERT: (g) =>
    `Das Darlehen ${euro(z(g, 'darlehenCent'), true)} liegt über dem Beleihungswert von ${euro(z(g, 'beleihungswertCent'), true)}, also um ${euro(z(g, 'differenzCent'), true)}.`,
  EK_DECKT_NEBENKOSTEN_NICHT: (g) =>
    `Dein Eigenkapital im Objekt deckt die Kaufnebenkosten von ${euro(z(g, 'knkCent'), true)} nicht: Es fehlen ${euro(z(g, 'fehltCent'), true)}.`,
  VOLLFINANZIERUNG_OHNE_TOP_BONITAET: (g) =>
    `Du bringst nur ${formatProzentAusBp(z(g, 'ekQuoteBp'), 1)} Eigenkapital mit, die Bank wünscht ${formatProzentAusBp(z(g, 'gewuenschtBp'), 1)}. Üblich sind oft 20 bis 30 Prozent, je Bank verschieden. Darunter gibt es Geld nur bei sehr guter Bonität.`,
  HAUSHALT_UNTERDECKUNG_STRESS: (g) =>
    `Haushaltsüberschuss zum Prüfzins von ${formatProzentAusBp(z(g, 'stresszinsBp'), 2)}: ${euro(z(g, 'ueberschussCent'), true)} im Monat. Die Bank verlangt mindestens 0 €. Dein Haushalt trägt höchstens ${euro(z(g, 'haushaltsMaxCent'), true)} Darlehen.`,
  PORTFOLIO_TRAEGT: (g) =>
    `Dein Haushalt allein trägt das Darlehen nicht, aber die Bank schaut auf deinen Bestand: Alle Objekte liegen unter ${formatProzentAusBp(z(g, 'schwelleBp'), 0)} Beleihung (das höchste bei ${formatProzentAusBp(z(g, 'hoechsteBeleihungBp'), 1)}), die Gesamtbeleihung liegt bei ${formatProzentAusBp(z(g, 'gesamtBeleihungBp'), 1)} und der Cashflow des Bestands zum Vertragszins bei ${euro(z(g, 'portfolioCashflowMonatCent'), true)} im Monat. Die Kriterien sind Annahmen des Spiels.`,
  PORTFOLIO_BELEIHUNG_OBJEKT: (g) =>
    `Die Bank schaut auf deinen Bestand, aber ein Objekt ist mit ${formatProzentAusBp(z(g, 'hoechsteBeleihungBp'), 1)} beliehen. Gefordert ist eine Beleihung unter ${formatProzentAusBp(z(g, 'schwelleBp'), 0)} für jedes Objekt. Tilgen oder warten, bis der Wert steigt, hilft.`,
  PORTFOLIO_GESAMTBELEIHUNG: (g) =>
    `Mit dem neuen Darlehen läge die Gesamtbeleihung deines Bestands bei ${formatProzentAusBp(z(g, 'gesamtBeleihungBp'), 1)}. Die Bank akzeptiert höchstens ${formatProzentAusBp(z(g, 'gesamtMaxBp'), 0)}.`,
  PORTFOLIO_EINKOMMEN: (g) =>
    `Deine Schulden würden auf ${euro(z(g, 'schuldenNachKaufCent'), true)} steigen. Gemessen an deinem Einkommen akzeptiert die Bank höchstens ${euro(z(g, 'schuldenGrenzeCent'), true)}.`,
  PORTFOLIO_CASHFLOW: (g) =>
    `Der Cashflow deines Bestands zum Vertragszins wäre ${euro(z(g, 'portfolioCashflowMonatCent'), true)} im Monat. Die Bank verlangt, dass er nicht negativ ist.`,
  KEIN_LIQUIDITAETSPUFFER: (g) =>
    `Nach dem Kauf blieben dir ${euro(z(g, 'liquideNachKaufCent'), true)} liquide. In diesem Spiel verlangt die Bank mindestens ${euro(z(g, 'minPufferCent'), true)} (Praxisempfehlung 10 bis 20 Tausend Euro), es fehlen ${euro(z(g, 'fehltCent'), true)}.`,
};

export function grundSatz(g: Grund): string {
  return GRUND_SAETZE[g.code](g);
}

export const ERGEBNIS_TEXT: Readonly<Record<Entscheidung['typ'] | 'LAEUFT', string>> = {
  ZUSAGE: 'Zusage',
  GEGENANGEBOT: 'Gegenangebot',
  RUECKFRAGE: 'Rückfrage',
  ABSAGE: 'Absage',
  LAEUFT: 'Bank prüft',
};

export const AUFLAGEN_TEXT: Readonly<Record<string, string>> = {
  BESTAETIGUNG_VOR_NOTAR: 'Die Bank bestätigt die Zusage vor dem Notartermin schriftlich.',
  MIETVERTRAG_NACHREICHEN: 'Mietvertrag nachreichen.',
};

export function auflageText(id: string): string {
  return AUFLAGEN_TEXT[id] ?? id;
}

/** Kopf vor dem Hauptgrund: je Ergebnisart anders, damit eine Zusage nicht wie eine Absage klingt. */
export const GRUND_KOPF: Readonly<Record<Entscheidung['typ'] | 'LAEUFT', string>> = {
  ABSAGE: 'Hauptgrund',
  GEGENANGEBOT: 'Die Bank bietet weniger an, weil',
  ZUSAGE: 'Zur Zusage',
  RUECKFRAGE: 'Rückfrage',
  LAEUFT: '',
};

/**
 * Hebel in einem Satz mit berechneter Wirkung. Der Überschuss steht nur, wenn er sich ändert; bei Hebeln, die nur
 * die Liquidität betreffen, wäre „+0,00 €“ Rauschen.
 */
export function hebelText(h: Hebel): string {
  const d = h.wirkung.ueberschussDeltaCent;
  const wirkung = d === 0 ? '' : `Überschuss ${d > 0 ? '+' : '−'}${euro(Math.abs(d))} im Monat, `;
  const betrag = euro(h.betragCent, true);
  const folge =
    h.wirkung.ergebnisNeu === 'ZUSAGE'
      ? 'dann sagt die Bank zu'
      : h.wirkung.ergebnisNeu === 'GEGENANGEBOT'
        ? 'dann macht die Bank ein Gegenangebot'
        : 'das reicht noch nicht';
  switch (h.art) {
    case 'EK_ERHOEHEN':
      return `${betrag} mehr Erspartes auf dem Konto haben: ${wirkung}${folge}.`;
    case 'DARLEHEN_ERHOEHEN':
      return `Darlehen um ${betrag} erhöhen, dann bleibt mehr Geld liquide: ${wirkung}${folge}.`;
    case 'DARLEHEN_SENKEN':
      return `Darlehen um ${betrag} senken: ${wirkung}${folge}.`;
    case 'RAHMEN_KUENDIGEN':
      return `Dispo und Kreditkartenrahmen von ${betrag} kündigen: ${wirkung}${folge}.`;
    case 'KAUFPREIS_SENKEN':
      return `Kaufpreis um ${betrag} verhandeln: ${wirkung}${folge}.`;
  }
}

export const KEIN_HEBEL_TEXT = 'Mit diesem Profil finanziert keine Bank dieses Objekt.';
