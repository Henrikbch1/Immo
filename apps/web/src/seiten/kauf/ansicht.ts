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
  type MonthIndex,
  offenerDealZu,
  plusMonate,
  type Spielstand,
  spielerSicht,
  type Welt,
  type Zahlung,
  zahlungsplan,
} from '@immo/sim-core';
import { euro, flaeche, monatLang } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/ansicht.ts';

/**
 * Reserve für die Liquiditätswarnung in Monaten Lebenshaltung. DESIGN, gleiche Schwelle wie die Reserve-Kachel
 * im Cockpit (unter 3 Monaten kritisch).
 */
export const RESERVE_MONATE = 3;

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
}

export interface ZahlungsZeile {
  id: string;
  zeit: string;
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

function summe(z: readonly Zahlung[], arten: readonly Zahlung['art'][]): number {
  return z.filter((x) => arten.includes(x.art)).reduce((n, x) => n + Math.abs(x.betragCent), 0);
}

function sichtTitel(s: Spielstand, d: Deal, welt: Welt | null): string {
  try {
    const sicht = spielerSicht(s, d.angebotId);
    const region = welt?.regionen.find((r) => r.id === sicht.regionId)?.name ?? sicht.regionId;
    return `Eigentumswohnung mit ${flaeche(sicht.expose.flaecheM2x100)}, ${region}`;
  } catch {
    return 'Eigentumswohnung';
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
      return `Beurkundet. Der Kaufpreis wird ${band.faellig} fällig.`;
    case 'BEZAHLT':
      return `Bezahlt. Die Übergabe folgt ${monatLang(d.termine.nlw ?? s.uhr.monat)}.`;
    case 'BESTAND':
      return 'Abgeschlossen: Die Wohnung ist in deinem Bestand. Besitz, Nutzen und Lasten sind übergegangen, im Grundbuch stehst du erst später.';
    case 'ABGEBROCHEN':
    case 'VERLOREN':
      return d.ende ? ENDE_GRUND_TEXT[d.ende.grund] : 'Der Kauf ist beendet.';
  }
}

interface Bands {
  faellig: string;
  nlw: string;
  grundbuch: string;
  knk: string;
}

function baender(s: Spielstand, d: Deal, plan: Zahlung[]): Bands {
  const p = akquiseParameter();
  const kauf = plan.find((z) => z.art === 'KAUFPREIS');
  const fVon = kauf?.von ?? s.uhr.monat;
  const fBis = kauf?.bis ?? s.uhr.monat;
  const knk = plan.find((z) => z.art !== 'KAUFPREIS');
  return {
    faellig: bandText(fVon, fBis),
    nlw:
      d.termine.nlw !== undefined
        ? monatLang(d.termine.nlw)
        : bandText(plusMonate(fVon, 1), plusMonate(fBis, 1)),
    grundbuch: d.termine.grundbuch
      ? bandText(d.termine.grundbuch[0], d.termine.grundbuch[1])
      : bandText(plusMonate(fVon, p.dauerGrundbuchMin), plusMonate(fBis, p.dauerGrundbuchMax)),
    knk: knk ? bandText(knk.von, knk.bis) : bandText(fVon, fBis),
  };
}

/** Noch nicht gebuchte Zahlungen: bis zum Monatsabschluss des Fälligkeitsmonats steht das Geld noch auf dem Konto. */
function offen(z: Zahlung, monat: MonthIndex): boolean {
  return z.bis >= monat;
}

export function trackerAnsicht(s: Spielstand, dealId: string, welt: Welt | null): TrackerAnsicht | null {
  if (!Object.hasOwn(s.deals, dealId)) return null;
  const d = s.deals[dealId] as Deal;
  const sicht = dealSicht(s, dealId, welt);
  const phase = phaseVon(d);
  const monat = s.uhr.monat;
  const beendet = phase === 'ABGEBROCHEN' || phase === 'VERLOREN';
  const plan = zahlungsplan(s, dealId, welt);
  const b = baender(s, d, plan);
  const preis = d.einigungCent ?? null;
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
        ? `bis ${p.fristBeurkundung} Monate nach dem Entwurf`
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
      zeit: beurkundet ? `bis ${b.faellig}` : 'nach der Beurkundung',
      stand:
        'Die Gemeinde prüft, ob sie ihr Vorkaufsrecht nutzt. Im Spiel hat dieser Schritt keine Folgen für dich.',
      kosten: null,
      warum:
        'Die Gemeinde hat nach dem Vertrag eine Frist zur Prüfung. Vorher wird der Kaufpreis nicht fällig.',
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
      zeit: beurkundet ? `bis ${b.faellig}` : 'nach der Beurkundung',
      stand: 'Eine Vormerkung im Grundbuch sichert deinen Anspruch, bevor du zahlst.',
      kosten: null,
      warum:
        'Der Notar lässt die Vormerkung eintragen, bevor er die Fälligkeit mitteilt. Das schützt dich vor einem Doppelverkauf.',
    },
    {
      id: 'KNK',
      titel: 'Grunderwerbsteuer und Nebenkosten',
      akteur: 'Finanzamt und Notar',
      status: knkBezahlt ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : warte(beurkundet),
      zeit: b.knk,
      stand:
        knkSumme > 0
          ? `Grunderwerbsteuer ${euro(grestSumme, true)} und Notar mit Grundbuch ${euro(notarSumme, true)} werden ${b.knk} fällig.`
          : 'Die Nebenkosten stehen fest, sobald die Regionaldaten geladen sind.',
      kosten: knkSumme > 0 ? euro(knkSumme, true) : null,
      warum:
        'Das Finanzamt schickt den Bescheid erst nach der Beurkundung. Notar und Grundbuch rechnen danach ab.',
    },
    {
      id: 'FAELLIGKEIT',
      titel: 'Kaufpreisfälligkeit',
      akteur: 'Verkäufer und Bank',
      status: bezahlt || phase === 'BEZAHLT' ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : warte(beurkundet),
      zeit: b.faellig,
      stand: `${euro(kaufSumme, true)} werden ${b.faellig} fällig${hatZusage ? ', das Darlehen wird zu diesem Termin ausgezahlt' : ''}.`,
      kosten: euro(kaufSumme, true),
      warum:
        'Der Notar teilt die Fälligkeit mit, wenn alle Voraussetzungen erfüllt sind. Das braucht geschätzt ein bis zwei Monate.',
    },
    {
      id: 'NLW',
      titel: 'Nutzen-Lasten-Wechsel und Übergabe',
      akteur: 'Verkäufer',
      status: d.status === 'BESTAND' ? 'ERLEDIGT' : beendet ? 'ENTFAELLT' : 'WARTET',
      zeit: b.nlw,
      stand: `Ab ${b.nlw} gehören dir Miete und Kosten.`,
      kosten: null,
      warum:
        'Im Spiel geht der Besitz am Monatsersten nach der Zahlung über; im echten Vertrag steht der Stichtag. Im Grundbuch stehst du erst später.',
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
      stand: `Das Grundbuchamt trägt dich ${b.grundbuch} als Eigentümer ein.`,
      kosten: null,
      warum: 'Die Grundbuchämter sind ausgelastet. Der Eintrag dauert, bis alle Unterlagen geprüft sind.',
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
      text: 'Kaufpreis',
      betragCent: kauf.betragCent,
    });
    if (darlehenCent !== null) {
      zahlungen.push({
        id: 'DARLEHEN',
        zeit: bandText(kauf.von, kauf.bis),
        text: 'Auszahlung Darlehen',
        betragCent: darlehenCent,
      });
    }
  }

  const offenSumme = plan.filter((z) => offen(z, monat)).reduce((n, z) => n + z.betragCent, 0);
  const darlehenOffen = darlehen?.status === 'ZUGESAGT' && !beendet ? (darlehenCent ?? 0) : 0;
  const liquiditaetDanachCent =
    beendet || phase === 'BESTAND' || knkSumme === 0 ? null : s.konten.giroCent + offenSumme + darlehenOffen;
  const reserveCent = RESERVE_MONATE * s.spieler.lebenshaltungMonatCent;
  const unterReserve = liquiditaetDanachCent !== null && liquiditaetDanachCent < reserveCent;

  const risiken: string[] = [];
  if (!beendet && !beurkundet) {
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
      `Nach allen Zahlungen bleiben ${euro(liquiditaetDanachCent, true)} auf dem Konto. Das ist weniger als ${RESERVE_MONATE} Monate Lebenshaltung (${euro(reserveCent, true)}).`,
    );

  const nlwText =
    beendet || preis === null
      ? null
      : `Ab ${b.nlw} gehören dir Miete und Kosten (Nutzen-Lasten-Wechsel). Im Grundbuch stehst du erst ${b.grundbuch}.`;

  return {
    dealId,
    titel: sichtTitel(s, d, welt),
    phase,
    statusZeile: dealZeile(s, d, phase, preis, b),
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
  zahlungsText: string | null;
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
      return {
        dealId: id,
        titel: t.titel,
        phase: t.phase,
        statusZeile: t.statusZeile,
        naechster: naechst ? `${naechst.titel}, ${naechst.zeit}` : 'nichts offen',
        zahlungsText: z ? `${euro(Math.abs(z.betragCent), true)} ${z.zeit}` : null,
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
    ...t.zahlungen
      .filter((z) => z.id !== 'DARLEHEN')
      .map((z) => `${z.zeit}: ${z.text} ${euro(Math.abs(z.betragCent), true)}`),
    ...(t.liquiditaetDanachCent !== null
      ? [`Kontostand nach allen Zahlungen: ${euro(t.liquiditaetDanachCent, true)}`]
      : []),
  ];
  return {
    frage: 'Kaufvertrag beurkunden?',
    zusammenfassung,
    offenePunkte: t.risiken,
    aktionText: `Kaufvertrag über ${euro(t.kaufpreisCent, true)} beurkunden`,
  };
}

/** Der Kauf zu einem Angebot, den der Spieler gerade verfolgt; sonst `undefined`. */
export function laufenderKauf(s: Spielstand, angebotId: string): Deal | undefined {
  return offenerDealZu(s, angebotId);
}
