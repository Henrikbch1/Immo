/**
 * Ansicht der Kaufabwicklung (03 S-19, Z7 T9): neun Schritte mit Status, erwarteter Bandbreite und Akteur, dazu
 * Zahlungsplan mit Liquidität danach und die Inhalte des Prüfschritts vor der Beurkundung. Rein: liest Deal,
 * Darlehen, Konto und Spielersicht, nie `wahr` (INV-09). Bandbreiten kommen aus `zahlungsplan` und den
 * Dauer-Parametern, ohne Zufall.
 */
import {
  akquiseParameter,
  type Deal,
  dealIds,
  dealSicht,
  lebenshaltungCent,
  type MonthIndex,
  offenerDealZu,
  plusMonate,
  pw,
  type Spielstand,
  spielerSicht,
  type Welt,
  type Zahlung,
  zahlungsplan,
} from '@immo/sim-core';
import { euro, flaeche, monatLang } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/ansicht.ts';

/**
 * Reserve für die Liquiditätswarnung in Monaten Lebenshaltung (Registry `spieler.reserve.monate`, DESIGN), gleiche
 * Schwelle wie die Reserve-Kachel im Cockpit.
 */
export const RESERVE_MONATE = pw('spieler.reserve.monate');

export const SCHRITT_IDS = [
  'ZUSAGE',
  'ENTWURF',
  'BEURKUNDUNG',
  'VORKAUF',
  'VORMERKUNG',
  'KNK',
  'FAELLIGKEIT',
  'NLW',
  'GRUNDBUCH',
] as const;
export type SchrittId = (typeof SCHRITT_IDS)[number];

export type SchrittStatus = 'ERLEDIGT' | 'AKTIV' | 'WARTET' | 'BLOCKIERT' | 'ENTFAELLT';

export const STATUS_TEXT: Readonly<Record<SchrittStatus, string>> = {
  ERLEDIGT: 'erledigt',
  AKTIV: 'aktiv',
  WARTET: 'wartet',
  BLOCKIERT: 'blockiert',
  ENTFAELLT: 'entfällt',
};

export interface TrackerSchritt {
  id: SchrittId;
  titel: string;
  akteur: string;
  status: SchrittStatus;
  /** Erwarteter Monat oder Bandbreite, als Text zum Vorlesen („Februar bis März 2027“). */
  zeit: string;
  /** Satz zum Stand dieses Schritts mit Zahlen. */
  stand: string;
  kosten: string | null;
  /** „Warum dauert das?“ für den Lernmodus. */
  warum: string;
  /** Abweichung vom erwarteten Ablauf mit Grund (AK-S19-2), sonst `null`. */
  abweichung: string | null;
}

export interface ZahlungsZeile {
  id: string;
  zeit: string;
  von: MonthIndex;
  bis: MonthIndex;
  text: string;
  /** Negativ: geht ab, positiv: kommt herein. */
  betragCent: number;
}

export type Phase =
  | 'VERHANDLUNG'
  | 'ENTWURF'
  | 'TERMIN'
  | 'BEURKUNDET'
  | 'BEZAHLT'
  | 'BESTAND'
  | 'ABGEBROCHEN'
  | 'VERLOREN';

export interface TrackerAnsicht {
  dealId: string;
  titel: string;
  phase: Phase;
  /** Status in einem Satz für die Kopfzeile. */
  statusZeile: string;
  /** Was du in der Verhandlung als Nächstes tust („Neu bieten“); in den späteren Phasen leer. */
  naechsteAktion: string;
  schritte: TrackerSchritt[];
  aktiv: SchrittId | null;
  zahlungen: ZahlungsZeile[];
  /** Kontostand nach allen noch nicht gebuchten Zahlungen dieses Kaufs, `null` ohne Welt. */
  liquiditaetDanachCent: number | null;
  reserveCent: number;
  unterReserve: boolean;
  risiken: string[];
  /** Satz zum Nutzen-Lasten-Wechsel und Grundbuch, sobald es einen Plan gibt. */
  miete: string | null;
  kaufpreisCent: number | null;
  darlehenCent: number | null;
  hatZusage: boolean;
  beurkundenMoeglich: boolean;
  abbrechenMoeglich: boolean;
  abbrechenGrund: string;
}

/** „Februar 2027“ oder „Februar bis März 2027“ (mit Jahr an beiden Seiten, wenn sie verschieden sind). */
export function bandText(von: MonthIndex, bis: MonthIndex): string {
  if (von === bis) return monatLang(von);
  const a = monatLang(von);
  const b = monatLang(bis);
  const jahrA = a.split(' ').at(-1);
  const jahrB = b.split(' ').at(-1);
  return jahrA === jahrB ? `${a.replace(` ${jahrA}`, '')} bis ${b}` : `${a} bis ${b}`;
}

/** Satzteil für Zeiträume: „im Juli 2027“ oder „zwischen Juli und September 2027“. */
export function zwischenText(von: MonthIndex, bis: MonthIndex): string {
  if (von === bis) return `im ${monatLang(von)}`;
  const a = monatLang(von);
  const b = monatLang(bis);
  const jahrA = a.split(' ').at(-1);
  const jahrB = b.split(' ').at(-1);
  return `zwischen ${jahrA === jahrB ? a.replace(` ${jahrA}`, '') : a} und ${b}`;
}

function summe(z: readonly Zahlung[], arten: readonly Zahlung['art'][]): number {
  return z.filter((x) => arten.includes(x.art)).reduce((n, x) => n + Math.abs(x.betragCent), 0);
}

function sichtTitel(s: Spielstand, d: Deal, welt: Welt | null): string {
  try {
    const sicht = spielerSicht(s, d.angebotId);
    const region = welt?.regionen.find((r) => r.id === sicht.regionId)?.name ?? sicht.regionId;
    const art = sicht.objektart === 'MFH' ? 'Mehrfamilienhaus' : 'Eigentumswohnung';
    return `${art} mit ${flaeche(sicht.expose.flaecheM2x100)}, ${region}`;
  } catch {
    return 'Objekt';
  }
}

function phaseVon(d: Deal): Phase {
  if (d.status === 'BESTAND') return 'BESTAND';
  if (d.status === 'ABGELEHNT') return 'ABGEBROCHEN';
  if (d.status === 'VERLOREN') return 'VERLOREN';
  if (d.unter === 'BEZAHLT') return 'BEZAHLT';
  if (d.unter === 'BEURKUNDET') return 'BEURKUNDET';
  if (d.unter === 'TERMIN') return 'TERMIN';
  if (d.unter === 'ENTWURF') return 'ENTWURF';
  return 'VERHANDLUNG';
}

function naechsteAktionVon(d: Deal): string {
  const g = d.gebote.at(-1);
  if (!g) return 'Gebot abgeben';
  if (g.antwort === undefined) return 'Antwort des Verkäufers abwarten';
  if (g.antwort === 'GEGEN') return 'Gegenangebot im Posteingang beantworten';
  return 'Neu bieten';
}

const ENDE_GRUND_TEXT: Readonly<Record<NonNullable<Deal['ende']>['grund'], string>> = {
  ABBRUCH: 'Du hast den Kauf abgebrochen.',
  WEGGEKAUFT: 'Ein anderer Käufer hat den Zuschlag bekommen.',
  FRIST: 'Du hast den Notartermin nicht rechtzeitig wahrgenommen.',
  ZURUECKGEZOGEN: 'Der Verkäufer hat das Angebot zurückgezogen.',
};

function dealZeile(s: Spielstand, d: Deal, phase: Phase, preis: number | null, band: Bands): string {
  switch (phase) {
    case 'VERHANDLUNG': {
      const g = d.gebote.at(-1);
      if (!g) return 'Du hast noch kein Gebot abgegeben.';
      if (g.antwort === undefined)
        return `Dein Gebot über ${euro(g.preisCent, true)} wartet auf die Antwort des Verkäufers.`;
      if (g.antwort === 'GEGEN')
        return `Der Verkäufer hat dir ${euro(g.gegenCent ?? 0, true)} geboten. Antworte im Posteingang.`;
      return `Der Verkäufer hat dein Gebot über ${euro(g.preisCent, true)} abgelehnt. Du kannst neu bieten.`;
    }
    case 'ENTWURF':
      return `Einigung auf ${euro(preis ?? 0, true)}. Der Notar schickt den Entwurf ${monatLang(d.termine.entwurfFertig ?? s.uhr.monat)}.`;
    case 'TERMIN':
      return `Beurkundung steht an, spätestens ${monatLang(d.termine.terminBis ?? s.uhr.monat)}.`;
    case 'BEURKUNDET':
      return `Beurkundet. Der Kaufpreis wird ${band.faelligSatz} fällig.`;
    case 'BEZAHLT':
      return `Bezahlt. Die Übergabe folgt ${monatLang(d.termine.nlw ?? s.uhr.monat)}.`;
    case 'BESTAND':
      return 'Abgeschlossen: Das Objekt ist in deinem Bestand. Besitz, Nutzen und Lasten sind übergegangen, im Grundbuch stehst du erst später.';
    case 'ABGEBROCHEN':
    case 'VERLOREN':
      return d.ende ? ENDE_GRUND_TEXT[d.ende.grund] : 'Der Kauf ist beendet.';
  }
}

interface Bands {
  /** Bandbreiten als Überschrift („Juli bis September 2027“). */
  faellig: string;
  nlw: string;
  grundbuch: string;
  knk: string;
  /** Dieselben Zeiträume als Satzteil („zwischen Juli und September 2027“). */
  faelligSatz: string;
  nlwSatz: string;
  grundbuchSatz: string;
  knkSatz: string;
}

function baender(s: Spielstand, d: Deal, plan: Zahlung[]): Bands {
  if (plan.length === 0) {
    const t = 'nach der Einigung';
    return {
      faellig: t,
      nlw: t,
      grundbuch: t,
      knk: t,
      faelligSatz: t,
      nlwSatz: t,
      grundbuchSatz: t,
      knkSatz: t,
    };
  }
  const p = akquiseParameter();
  const kauf = plan.find((z) => z.art === 'KAUFPREIS');
  const fVon = kauf?.von ?? s.uhr.monat;
  const fBis = kauf?.bis ?? s.uhr.monat;
  const knk = plan.find((z) => z.art !== 'KAUFPREIS');
  const nlw: [MonthIndex, MonthIndex] =
    d.termine.nlw !== undefined ? [d.termine.nlw, d.termine.nlw] : [plusMonate(fVon, 1), plusMonate(fBis, 1)];
  const gb: [MonthIndex, MonthIndex] = d.termine.grundbuch
    ? [d.termine.grundbuch[0], d.termine.grundbuch[1]]
    : [plusMonate(fVon, p.dauerGrundbuchMin), plusMonate(fBis, p.dauerGrundbuchMax)];
  const k: [MonthIndex, MonthIndex] = knk ? [knk.von, knk.bis] : [fVon, fBis];
  return {
    faellig: bandText(fVon, fBis),
    nlw: bandText(...nlw),
    grundbuch: bandText(...gb),
    knk: bandText(...k),
    faelligSatz: zwischenText(fVon, fBis),
    nlwSatz: zwischenText(...nlw),
    grundbuchSatz: zwischenText(...gb),
    knkSatz: zwischenText(...k),
  };
}

/** Noch nicht gebuchte Zahlungen: bis zum Monatsabschluss des Fälligkeitsmonats steht das Geld noch auf dem Konto. */
function offen(z: Zahlung, monat: MonthIndex): boolean {
  return z.bis >= monat;
}

/**
 * Geld, das andere laufende Käufe mit Einigung noch binden: ihre offenen Zahlungen abzüglich zugesagter, noch nicht
 * ausgezahlter Darlehen (mindestens 0). Höchstpreis und Liquiditätswarnung rechnen damit, damit zwei parallele Käufe
 * nicht dasselbe Eigenkapital verplanen.
 */
export function gebundenInAnderenKaeufen(
  s: Spielstand,
  ohneDealId: string | null,
  welt: Welt | null,
): number {
  let netto = 0;
  for (const id of dealIds(s)) {
    if (id === ohneDealId) continue;
    const d = s.deals[id] as Deal;
    const phase = phaseVon(d);
    if (
      phase === 'ABGEBROCHEN' ||
      phase === 'VERLOREN' ||
      phase === 'BESTAND' ||
      d.einigungCent === undefined
    )
      continue;
    const offenSumme = zahlungsplan(s, id, welt)
      .filter((z) => offen(z, s.uhr.monat))
      .reduce((n, z) => n + z.betragCent, 0);
    const l = d.darlehenId !== undefined ? s.darlehen[d.darlehenId] : undefined;
    netto += offenSumme + (l?.status === 'ZUGESAGT' ? l.ursprungCent : 0);
  }
  return Math.max(0, -netto);
}

/**
 * Abweichung der Finanzierung vom erwarteten Ablauf (AK-S19-2): die angenommene Antwort kam später als die
 * Bearbeitungsdauer der Bank (Grund: Rückfrage), oder die Bank hat mit einem anderen Kaufpreis gerechnet als dem
 * vereinbarten. Weitere Abweichungen (Erwartung gegen Ist je Schritt) folgen mit dem Kauf-Review.
 */
function finanzierungsAbweichung(s: Spielstand, d: Deal): string | null {
  const k = Object.values(s.bank.antraege).find((x) => x.dealId === d.id && x.status === 'ANGENOMMEN');
  if (!k) return null;
  const teile: string[] = [];
  const bis = s.bank.banken[k.bankId]?.werte.bearbeitungMonate[1];
  if (bis !== undefined && k.antwortMonat > plusMonate(k.gestellt, bis)) {
    teile.push(
      `Die Zusage kam im ${monatLang(k.antwortMonat)} statt spätestens im ${monatLang(plusMonate(k.gestellt, bis))}, weil die Bank Unterlagen nachgefordert hat.`,
    );
  }
  const bankPreis = k.eingabe.objekt.kaufpreisCent;
  if (d.einigungCent !== undefined && d.einigungCent !== bankPreis) {
    teile.push(
      `Die Bank hat mit ${euro(bankPreis, true)} Kaufpreis gerechnet, vereinbart sind ${euro(d.einigungCent, true)}. ${
        d.einigungCent > bankPreis
          ? 'Den Unterschied zahlst du aus eigenen Mitteln.'
          : 'Das Darlehen bleibt, wie zugesagt.'
      }`,
    );
  }
  return teile.length > 0 ? teile.join(' ') : null;
}

export function trackerAnsicht(s: Spielstand, dealId: string, welt: Welt | null): TrackerAnsicht | null {
  if (!Object.hasOwn(s.deals, dealId)) return null;
  const d = s.deals[dealId] as Deal;
  const sicht = dealSicht(s, dealId, welt);
  const phase = phaseVon(d);
  const monat = s.uhr.monat;
  const beendet = phase === 'ABGEBROCHEN' || phase === 'VERLOREN';
  const preis = d.einigungCent ?? null;
  // Ohne Einigung gibt es keinen Preis, also auch keinen Zahlungsplan (kein „Kaufpreis fällig“ nach einer Absage).
  const plan = preis === null ? [] : zahlungsplan(s, dealId, welt);
  const b = baender(s, d, plan);
  const darlehen = d.darlehenId !== undefined ? (s.darlehen[d.darlehenId] ?? null) : null;
  const hatZusage = darlehen !== null;
  const einigung = preis !== null;
  const beurkundet = d.termine.beurkundet !== undefined;
  const faelligFest = d.termine.kaufpreisFaellig;
  const bezahlt = faelligFest !== undefined && monat > faelligFest;
  const knkBezahlt = d.termine.knkFaellig !== undefined && monat > d.termine.knkFaellig;
  const kaufSumme = summe(plan, ['KAUFPREIS']);
  const knkSumme = summe(plan, ['GREST', 'NOTAR_GRUNDBUCH', 'MAKLER_KAUF']);
  const grestSumme = summe(plan, ['GREST']);
  const notarSumme = summe(plan, ['NOTAR_GRUNDBUCH']);
  const p = akquiseParameter();
  const erwartetEntwurf =
    d.termine.entwurfFertig !== undefined ? monatLang(d.termine.entwurfFertig) : 'nach der Einigung';
  const terminText =
    d.termine.terminBis !== undefined
      ? `spätestens ${monatLang(d.termine.terminBis)}`
      : einigung
        ? `bis ${p.fristBeurkundung} Monate nach dem Entwurf`
        : 'nach der Einigung';

  const warte = (ok: boolean): SchrittStatus => (beendet ? 'ENTFAELLT' : ok ? 'AKTIV' : 'WARTET');

  const schritte: TrackerSchritt[] = [
    {
      id: 'ZUSAGE',
      titel: 'Finanzierungszusage',
      akteur: 'Bank',
      status: hatZusage ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : einigung ? 'BLOCKIERT' : 'WARTET',
      zeit: hatZusage ? 'liegt vor' : 'vor der Beurkundung',
      stand: darlehen
        ? `Zusage ${bankName(darlehen.bankId)}: ${euro(darlehen.ursprungCent, true)} Darlehen zu ${(darlehen.sollzinsBp / 100).toLocaleString('de-DE')} Prozent Sollzins.`
        : einigung
          ? 'Ohne Zusage riskierst du, den Kaufpreis nicht zahlen zu können. Erst Finanzierung klären.'
          : 'Du kannst die Finanzierung anfragen, sobald du ein Objekt im Blick hast. Eine Zusage hilft bei der Verhandlung.',
      kosten: null,
      warum:
        'Die Bank prüft Haushalt, Objekt und Unterlagen. Das dauert, weil sie jeden Antrag einzeln bewertet.',
      abweichung: hatZusage && !beendet ? finanzierungsAbweichung(s, d) : null,
    },
    {
      id: 'ENTWURF',
      titel: 'Kaufvertragsentwurf',
      akteur: 'Notar',
      status: beendet
        ? beurkundet || d.unter === 'TERMIN'
          ? 'ERLEDIGT'
          : 'ENTFAELLT'
        : d.unter === 'TERMIN' || beurkundet
          ? 'ERLEDIGT'
          : einigung
            ? 'AKTIV'
            : 'WARTET',
      zeit: d.termine.entwurfFertig !== undefined ? monatLang(d.termine.entwurfFertig) : 'nach der Einigung',
      stand:
        d.unter === 'TERMIN' || beurkundet
          ? 'Der Entwurf liegt vor. Lies Kaufpreisaufteilung, Inventar und Anliegerbeiträge.'
          : einigung
            ? `Der Notar erstellt den Entwurf, er liegt ${erwartetEntwurf} vor.`
            : 'Der Notar beginnt erst nach der Einigung auf einen Preis.',
      kosten: null,
      warum:
        'Der Notar muss beide Seiten neutral beraten und den Vertrag vorher schicken. So haben alle Zeit zum Lesen.',
      abweichung: null,
    },
    {
      id: 'BEURKUNDUNG',
      titel: 'Beurkundung',
      akteur: 'Notar',
      status: beurkundet ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : d.unter === 'TERMIN' ? 'AKTIV' : 'WARTET',
      zeit: beurkundet ? monatLang(d.termine.beurkundet as MonthIndex) : terminText,
      stand: beurkundet
        ? `Der Kaufvertrag über ${euro(preis ?? 0, true)} ist beurkundet. Im Spiel gibt es ab jetzt keinen Rückzieher mehr.`
        : d.unter === 'TERMIN'
          ? `Beurkunde den Kaufvertrag über ${euro(preis ?? 0, true)}. Vorher zeigt dir ein Prüfschritt alle Zahlungen.`
          : 'Beurkundet wird, sobald der Entwurf da ist.',
      kosten: knkSumme > 0 ? `Notar und Grundbuch ${euro(notarSumme, true)}` : null,
      warum: 'Nur der Notar kann einen Grundstückskauf rechtsgültig beurkunden. Termine sind knapp.',
      abweichung: null,
    },
    {
      id: 'VORKAUF',
      titel: 'Vorkaufsrecht und Negativattest',
      akteur: 'Gemeinde',
      status:
        faelligFest !== undefined && monat >= faelligFest
          ? 'ERLEDIGT'
          : beendet
            ? 'ENTFAELLT'
            : warte(beurkundet),
      zeit: beurkundet ? b.faellig : 'nach der Beurkundung',
      stand:
        'Die Gemeinde prüft, ob sie ihr Vorkaufsrecht nutzt. Im Spiel hat dieser Schritt keine Folgen für dich.',
      kosten: null,
      warum:
        'Die Gemeinde hat nach dem Vertrag eine Frist zur Prüfung. Vorher wird der Kaufpreis nicht fällig.',
      abweichung: null,
    },
    {
      id: 'VORMERKUNG',
      titel: 'Auflassungsvormerkung',
      akteur: 'Notar und Grundbuchamt',
      status:
        faelligFest !== undefined && monat >= faelligFest
          ? 'ERLEDIGT'
          : beendet
            ? 'ENTFAELLT'
            : warte(beurkundet),
      zeit: beurkundet ? b.faellig : 'nach der Beurkundung',
      stand: 'Eine Vormerkung im Grundbuch sichert deinen Anspruch, bevor du zahlst.',
      kosten: null,
      warum:
        'Der Notar lässt die Vormerkung eintragen, bevor er die Fälligkeit mitteilt. Das schützt dich vor einem Doppelverkauf.',
      abweichung: null,
    },
    {
      id: 'KNK',
      titel: 'Grunderwerbsteuer und Nebenkosten',
      akteur: 'Finanzamt und Notar',
      status: knkBezahlt ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : warte(beurkundet),
      zeit: b.knk,
      stand:
        knkSumme > 0
          ? `Grunderwerbsteuer ${euro(grestSumme, true)} und Notar mit Grundbuch ${euro(notarSumme, true)} werden ${b.knkSatz} fällig.`
          : 'Die Nebenkosten stehen fest, sobald die Regionaldaten geladen sind.',
      kosten: knkSumme > 0 ? euro(knkSumme, true) : null,
      warum:
        'Das Finanzamt schickt den Bescheid erst nach der Beurkundung. Notar und Grundbuch rechnen danach ab.',
      abweichung: null,
    },
    {
      id: 'FAELLIGKEIT',
      titel: 'Kaufpreisfälligkeit',
      akteur: 'Verkäufer und Bank',
      status: bezahlt || phase === 'BEZAHLT' ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : warte(beurkundet),
      zeit: b.faellig,
      stand: einigung
        ? `${euro(kaufSumme, true)} werden ${b.faelligSatz} fällig${hatZusage ? ', das Darlehen wird zu diesem Termin ausgezahlt' : ''}.`
        : 'Der Kaufpreis steht fest, sobald ihr euch auf einen Preis geeinigt habt.',
      kosten: einigung ? euro(kaufSumme, true) : null,
      warum:
        'Der Notar teilt die Fälligkeit mit, wenn alle Voraussetzungen erfüllt sind. Das braucht geschätzt ein bis zwei Monate.',
      abweichung: null,
    },
    {
      id: 'NLW',
      titel: 'Nutzen-Lasten-Wechsel und Übergabe',
      akteur: 'Verkäufer',
      status: d.status === 'BESTAND' ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : 'WARTET',
      zeit: b.nlw,
      stand: einigung
        ? `Miete und Kosten gehören dir ${b.nlwSatz}.`
        : 'Das steht fest, sobald ihr euch auf einen Preis geeinigt habt.',
      kosten: null,
      warum:
        'Im Spiel geht der Besitz am Monatsersten nach der Zahlung über; im echten Vertrag steht der Stichtag. Im Grundbuch stehst du erst später.',
      abweichung: null,
    },
    {
      id: 'GRUNDBUCH',
      titel: 'Grundbucheintrag',
      akteur: 'Grundbuchamt',
      status:
        d.termine.grundbuch !== undefined && monat > d.termine.grundbuch[1]
          ? 'ERLEDIGT'
          : beendet
            ? 'ENTFAELLT'
            : 'WARTET',
      zeit: b.grundbuch,
      stand: einigung
        ? `Das Grundbuchamt trägt dich ${b.grundbuchSatz} als Eigentümer ein.`
        : 'Das steht fest, sobald ihr euch auf einen Preis geeinigt habt.',
      kosten: null,
      warum: 'Die Grundbuchämter sind ausgelastet. Der Eintrag dauert, bis alle Unterlagen geprüft sind.',
      abweichung: null,
    },
  ];

  // Aktiv ist der erste noch offene Schritt, der dich oder die Zeit braucht (die Zusage läuft parallel).
  const aktivSchritt = beendet
    ? undefined
    : schritte.find((x) => x.id !== 'ZUSAGE' && x.status !== 'ERLEDIGT' && x.status !== 'ENTFAELLT');
  const aktiv = aktivSchritt?.id ?? null;
  if (aktivSchritt && aktivSchritt.status === 'WARTET' && beurkundet) aktivSchritt.status = 'AKTIV';

  const darlehenCent = darlehen?.ursprungCent ?? null;
  const zahlungen: ZahlungsZeile[] = [];
  const kauf = plan.find((z) => z.art === 'KAUFPREIS');
  if (kauf && !beendet) {
    for (const z of plan) {
      if (z.art === 'KAUFPREIS') continue;
      zahlungen.push({
        id: z.art,
        zeit: bandText(z.von, z.bis),
        von: z.von,
        bis: z.bis,
        text:
          z.art === 'GREST'
            ? 'Grunderwerbsteuer'
            : z.art === 'NOTAR_GRUNDBUCH'
              ? 'Notar und Grundbuch'
              : 'Makler',
        betragCent: z.betragCent,
      });
    }
    zahlungen.push({
      id: 'KAUFPREIS',
      zeit: bandText(kauf.von, kauf.bis),
      von: kauf.von,
      bis: kauf.bis,
      text: 'Kaufpreis',
      betragCent: kauf.betragCent,
    });
    if (darlehenCent !== null) {
      zahlungen.push({
        id: 'DARLEHEN',
        zeit: bandText(kauf.von, kauf.bis),
        von: kauf.von,
        bis: kauf.bis,
        text: 'Auszahlung Darlehen',
        betragCent: darlehenCent,
      });
    }
  }

  const offenSumme = plan.filter((z) => offen(z, monat)).reduce((n, z) => n + z.betragCent, 0);
  const darlehenOffen = darlehen?.status === 'ZUGESAGT' && !beendet ? (darlehenCent ?? 0) : 0;
  const liquiditaetDanachCent =
    beendet || phase === 'BESTAND' || knkSumme === 0
      ? null
      : s.konten.giroCent + offenSumme + darlehenOffen - gebundenInAnderenKaeufen(s, dealId, welt);
  const reserveCent = RESERVE_MONATE * lebenshaltungCent(s);
  const unterReserve = liquiditaetDanachCent !== null && liquiditaetDanachCent < reserveCent;

  const risiken: string[] = [];
  if (!beendet && !beurkundet) {
    const papier = papierRisiko(s, d);
    if (papier) risiken.push(papier);
    if (!hatZusage && einigung)
      risiken.push('Ohne Finanzierungszusage kann es sein, dass du den Kaufpreis nicht zahlen kannst.');
    risiken.push(
      d.termine.terminBis !== undefined
        ? `Wartest du über ${monatLang(d.termine.terminBis)} hinaus, verfällt der Kauf.`
        : 'Bis zur Beurkundung kann der Verkäufer zurückziehen oder ein anderer Käufer den Zuschlag bekommen.',
    );
  }
  if (beurkundet && !hatZusage && d.status !== 'BESTAND')
    risiken.push(
      'Du hast ohne Finanzierungszusage beurkundet. Die Zahlung musst du aus eigenen Mitteln stemmen.',
    );
  if (unterReserve && liquiditaetDanachCent !== null && !beendet)
    risiken.push(
      `Nach allen Zahlungen bleiben ${euro(liquiditaetDanachCent, true)} auf dem Konto. Das ist weniger als ${RESERVE_MONATE} Monate Lebenshaltung (${euro(reserveCent, true)}).`,
    );

  const nlwText =
    beendet || preis === null
      ? null
      : `Miete und Kosten gehören dir ${b.nlwSatz} (Nutzen-Lasten-Wechsel). Im Grundbuch stehst du erst ${b.grundbuchSatz}.`;

  return {
    dealId,
    titel: sichtTitel(s, d, welt),
    phase,
    statusZeile: dealZeile(s, d, phase, preis, b),
    naechsteAktion: naechsteAktionVon(d),
    schritte,
    aktiv,
    zahlungen,
    liquiditaetDanachCent,
    reserveCent,
    unterReserve,
    risiken,
    miete: nlwText,
    kaufpreisCent: preis,
    darlehenCent,
    hatZusage,
    beurkundenMoeglich: sicht.aktionen.beurkunden,
    abbrechenMoeglich: sicht.aktionen.abbrechen,
    abbrechenGrund:
      d.status === 'BEURKUNDUNG'
        ? 'Der Kaufvertrag ist beurkundet. Zurücktreten geht nicht mehr.'
        : 'Du kannst vor der Beurkundung zurücktreten. Im Spiel kostet das nichts, aber das Angebot kann bis dahin weg sein.',
  };
}

export interface KaufZeile {
  dealId: string;
  titel: string;
  phase: Phase;
  statusZeile: string;
  naechster: string;
  /** Fälliger Kaufpreis, oder „Noch kein Preis vereinbart“, solange es keine Einigung gibt. */
  zahlungsText: string;
  /** Wann der nächste Meilenstein erwartet wird („Februar bis März 2027“), `null` ohne Plan. */
  erwartet: string | null;
  /** Das wichtigste offene Risiko, `null` wenn keins. */
  risiko: string | null;
  beendet: boolean;
}

/** Liste der Käufe: laufende zuerst, beendete danach. */
export function kaeufeAnsicht(s: Spielstand, welt: Welt | null): KaufZeile[] {
  const zeilen = dealIds(s)
    .map((id) => {
      const t = trackerAnsicht(s, id, welt);
      if (!t) return null;
      const naechst = t.schritte.find((x) => x.id === t.aktiv);
      const z = t.zahlungen.find((x) => x.id === 'KAUFPREIS');
      const verhandlung = t.phase === 'VERHANDLUNG';
      return {
        dealId: id,
        titel: t.titel,
        phase: t.phase,
        statusZeile: t.statusZeile,
        naechster: verhandlung ? t.naechsteAktion : naechst ? naechst.titel : 'nichts offen',
        zahlungsText: z
          ? `${euro(Math.abs(z.betragCent), true)} ${zwischenText(z.von, z.bis)}`
          : 'Noch kein Preis vereinbart',
        erwartet: !verhandlung && naechst ? naechst.zeit : null,
        risiko: t.risiken[0] ?? null,
        beendet: t.phase === 'ABGEBROCHEN' || t.phase === 'VERLOREN' || t.phase === 'BESTAND',
      } satisfies KaufZeile;
    })
    .filter((z): z is KaufZeile => z !== null);
  return [...zeilen.filter((z) => !z.beendet), ...zeilen.filter((z) => z.beendet)];
}

export interface Pruefung {
  frage: string;
  zusammenfassung: string[];
  offenePunkte: string[];
  aktionText: string;
}

/** Was vor dem Termin bei den Unterlagen noch fehlt (Z25). Warnt nur, gesperrt wird nichts. */
function papierRisiko(s: Spielstand, d: Deal): string | null {
  const w = s.wissen[d.angebotId];
  const da = w?.erledigt.some((e) => e.art === 'UNTERLAGEN' && e.ergebnis === 'FERTIG') ?? false;
  if (!da)
    return w?.laufend.some((x) => x.art === 'UNTERLAGEN')
      ? 'Die Unterlagen zum Objekt sind noch unterwegs. Beurkundest du jetzt, erfährst du zu spät, was darin steht.'
      : 'Du hast keine Unterlagen zum Objekt angefordert. Hausgeld, Rückstände und Baulasten kennst du also nicht.';
  if (!w?.dokumente?.offen) return null;
  return w.dokumente.gelesen.length > 0
    ? 'Dein Stapel Unterlagen ist noch offen. Deine Anstriche zählen erst, wenn du ihn abschließt.'
    : 'Die Unterlagen liegen ungelesen da.';
}

/** Inhalte des Prüfschritts vor der Beurkundung (O-05): Zusammenfassung, offene Punkte, konkreter Knopftext. */
export function beurkundungsPruefung(s: Spielstand, dealId: string, welt: Welt | null): Pruefung | null {
  const t = trackerAnsicht(s, dealId, welt);
  if (!t || t.kaufpreisCent === null) return null;
  const knk = t.zahlungen.filter(
    (z) => z.id === 'GREST' || z.id === 'NOTAR_GRUNDBUCH' || z.id === 'MAKLER_KAUF',
  );
  const knkSumme = knk.reduce((n, z) => n + Math.abs(z.betragCent), 0);
  const eigenanteil = t.kaufpreisCent + knkSumme - (t.darlehenCent ?? 0);
  const zusammenfassung = [
    `Kaufpreis: ${euro(t.kaufpreisCent, true)}`,
    `Grunderwerbsteuer, Notar und Grundbuch: ${euro(knkSumme, true)}`,
    t.darlehenCent !== null
      ? `Darlehen: ${euro(t.darlehenCent, true)}`
      : 'Darlehen: keins, du zahlst aus eigenen Mitteln',
    `Eigenanteil: ${euro(eigenanteil, true)}`,
    ...(t.liquiditaetDanachCent !== null
      ? [`Kontostand nach allen Zahlungen: ${euro(t.liquiditaetDanachCent, true)}`]
      : []),
  ];
  return {
    frage: `Kaufvertrag über ${euro(t.kaufpreisCent, true)} beurkunden?`,
    zusammenfassung,
    offenePunkte: t.risiken,
    aktionText: `Kaufvertrag über ${euro(t.kaufpreisCent, true)} beurkunden`,
  };
}

/** Der Kauf zu einem Angebot, den der Spieler gerade verfolgt; sonst `undefined`. */
export function laufenderKauf(s: Spielstand, angebotId: string): Deal | undefined {
  return offenerDealZu(s, angebotId);
}
