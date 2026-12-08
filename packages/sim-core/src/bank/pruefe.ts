/**
 * Kreditentscheidung `pruefe` (02 §2.6, research/10 §2.4): Prüfschritte PS0 bis PS9. PS7 (Portfoliobetrachtung, Z15) greift
 * nur bei Haushaltsunterdeckung und Bestand und hebt allein die Unterdeckung aus PS5 auf (INV-14). Rein und zufallsfrei (INV-10): gleiche Eingabe, gleiche Entscheidung. Bonität und
 * Person wirken nur auf Zusage oder Absage und auf Spreads, nie auf die Haushaltsrechnung selbst.
 * Abweichungen vom Plan: `NEBENKOSTEN_NICHT_FINANZIERBAR` (Darlehen über der formalen Grenze) ist ein harter Mangel, in
 * research/10 steht es nur als Hinweis und ließe eine Zusage über dem Kaufpreis plus Nebenkosten zu. `maxDarlehen` deckelt zusätzlich auf die Eigenkapitalquote, die die Bank bei fehlender sehr guter
 * Bonität verlangt; sonst wäre das Gegenangebot selbst wieder ablehnungsreif.
 */

import type { Bankrechnung } from '../kalkulation/bankkennzahlen.ts';
import {
  type AntragEingabe,
  bankrechnung,
  PERSOENLICHE_UNTERLAGEN,
  type UnterlagenId,
} from '../kalkulation/bankkennzahlen.ts';
import { monatsrate } from '../kalkulation/darlehen.ts';
import { type Bp, type Cents, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { basiszins, konditionen } from './konditionen.ts';
import { type PortfolioErgebnis, portfolioTraegt } from './portfolio.ts';
import { bankAnsatz } from './profile.ts';
import type { Bank, Begruendungscode, Entscheidung, Grund } from './typen.ts';

export type PruefSchrittId = 'PS0' | 'PS1' | 'PS2' | 'PS3' | 'PS4' | 'PS5' | 'PS6' | 'PS7' | 'PS8' | 'PS9';

export interface Pruefergebnis {
  entscheidung: Entscheidung;
  rechnung: Bankrechnung;
  schritte: Array<{ id: PruefSchrittId; ok: boolean; gruende: Grund[] }>;
}

/** Pflichtunterlagen: alle persönlichen, vom Objekt Exposé und Grundbuchauszug, bei vermietetem Objekt der Mietvertrag. */
export function pflichtUnterlagen(a: Pick<AntragEingabe, 'objekt'>): UnterlagenId[] {
  const objekt: UnterlagenId[] = ['EXPOSE', 'GRUNDBUCHAUSZUG'];
  if (a.objekt.mietvertragVorhanden) objekt.push('MIETVERTRAG');
  return [...PERSOENLICHE_UNTERLAGEN, ...objekt];
}

/** Eigenkapital im Objekt: Kaufpreis plus Nebenkosten minus Darlehen (mindestens 0). */
function ekBedarf(kaufpreis: Cents, knk: Cents, darlehen: Cents): Cents {
  return cents(Math.max(0, kaufpreis + knk - darlehen));
}

interface Kontext {
  a: AntragEingabe;
  b: Bank;
  r: Bankrechnung;
  bw: number;
  knk: number;
  formal: number;
  /** Darlehen über dem Kaufpreis: Kaufnebenkosten werden mitfinanziert. */
  finanziertKnk: boolean;
  ueberMarktwert: boolean;
  vollfinanzierung: boolean;
  sehrGut: boolean;
  puffer: number;
  ueberschuss: number;
  haushaltsMax: number;
}

/** Eingabe mit konsistentem Eigenkapital (EK = Kaufpreis + KNK − Darlehen) neu rechnen. */
function rechne(a: AntragEingabe, b: Bank): Kontext {
  const erst = bankrechnung(a, bankAnsatz(b.werte, a.person.personen, b.profil));
  const knk = erst.knk.wert;
  const ek = ekBedarf(a.objekt.kaufpreisCent, cents(knk), a.darlehenWunschCent);
  const r =
    ek === a.ekEinsatzCent
      ? erst
      : bankrechnung({ ...a, ekEinsatzCent: ek }, bankAnsatz(b.werte, a.person.personen, b.profil));
  const kp = a.objekt.kaufpreisCent;
  const d = a.darlehenWunschCent;
  const finanziertKnk = kp <= b.werte.knkFinanzierbarBisCent;
  const ueberschuss = r.ueberschuss.wert;
  return {
    a: { ...a, ekEinsatzCent: ek },
    b,
    r,
    bw: r.beleihungswert.wert,
    knk,
    formal: finanziertKnk ? kp + knk : kp,
    finanziertKnk,
    ueberMarktwert: kp > a.objekt.marktwertCent,
    // EK-Quote unter dem Wunsch der Bank: (Kaufpreis − Darlehen) ÷ Kaufpreis < Wunsch, ganzzahlig gerechnet.
    vollfinanzierung: (kp - d) * 10_000 < b.werte.ekQuoteWunschBp * kp,
    sehrGut: ueberschuss >= pw('bank.sehrGuteBonitaet.reserve'),
    puffer: b.werte.minPufferCent,
    ueberschuss,
    haushaltsMax: r.haushaltsMax.wert,
  };
}

const g = (code: Begruendungscode, zahlen: Record<string, number>): Grund => ({ code, zahlen });

function gruendeVon(k: Kontext): Record<Begruendungscode, Grund | null> {
  const { a, b, r } = k;
  const kp = a.objekt.kaufpreisCent;
  const d = a.darlehenWunschCent;
  const ekImObjekt = kp + k.knk - d;
  const liquide = r.liquideNachKauf.wert;
  return {
    BESCHAEFTIGUNG_NICHT_GEFESTIGT: null,
    SELBSTSTAENDIG_ZU_KURZ: null,
    SCHUFA: null,
    KAUFPREIS_UEBER_MARKTWERT: k.ueberMarktwert
      ? g('KAUFPREIS_UEBER_MARKTWERT', {
          kaufpreisCent: kp,
          marktwertCent: a.objekt.marktwertCent,
          differenzCent: kp - a.objekt.marktwertCent,
        })
      : null,
    // Ohne Mitfinanzierung der Nebenkosten ist „Darlehen über dem Kaufpreis“ derselbe Sachverhalt wie
    // EK_DECKT_NEBENKOSTEN_NICHT; dann nennt die Bank nur diesen einen Grund (Fachprüfung Z7).
    NEBENKOSTEN_NICHT_FINANZIERBAR:
      d > k.formal && k.finanziertKnk
        ? g('NEBENKOSTEN_NICHT_FINANZIERBAR', { darlehenCent: d, maxFormalCent: k.formal, knkCent: k.knk })
        : null,
    PORTFOLIO_TRAEGT: null,
    PORTFOLIO_BELEIHUNG_OBJEKT: null,
    PORTFOLIO_GESAMTBELEIHUNG: null,
    PORTFOLIO_EINKOMMEN: null,
    PORTFOLIO_CASHFLOW: null,
    DARLEHEN_UEBER_BELEIHUNGSWERT:
      d > k.bw
        ? g('DARLEHEN_UEBER_BELEIHUNGSWERT', {
            darlehenCent: d,
            beleihungswertCent: k.bw,
            differenzCent: d - k.bw,
          })
        : null,
    EK_DECKT_NEBENKOSTEN_NICHT:
      ekImObjekt < k.knk && !k.finanziertKnk
        ? g('EK_DECKT_NEBENKOSTEN_NICHT', {
            ekImObjektCent: ekImObjekt,
            knkCent: k.knk,
            fehltCent: k.knk - ekImObjekt,
          })
        : null,
    VOLLFINANZIERUNG_OHNE_TOP_BONITAET:
      k.vollfinanzierung && b.werte.vollfinanzierungNurTopBonitaet && !k.sehrGut
        ? g('VOLLFINANZIERUNG_OHNE_TOP_BONITAET', {
            ekQuoteBp: Math.floor(((kp - d) * 10_000) / kp),
            gewuenschtBp: b.werte.ekQuoteWunschBp,
            ueberschussCent: k.ueberschuss,
            reserveCent: pw('bank.sehrGuteBonitaet.reserve'),
          })
        : null,
    HAUSHALT_UNTERDECKUNG_STRESS:
      k.ueberschuss < 0
        ? g('HAUSHALT_UNTERDECKUNG_STRESS', {
            ueberschussCent: k.ueberschuss,
            darlehenCent: d,
            haushaltsMaxCent: k.haushaltsMax,
            stresszinsBp: b.werte.stresszinsBp,
          })
        : null,
    KEIN_LIQUIDITAETSPUFFER:
      liquide < k.puffer
        ? g('KEIN_LIQUIDITAETSPUFFER', {
            liquideNachKaufCent: liquide,
            minPufferCent: k.puffer,
            fehltCent: k.puffer - liquide,
          })
        : null,
  };
}

/** Harte Mängel in der Reihenfolge von research/10 Zeilen 738 bis 744; der erste ist der Hauptgrund. */
const HART_REIHENFOLGE: readonly Begruendungscode[] = [
  'HAUSHALT_UNTERDECKUNG_STRESS',
  'KEIN_LIQUIDITAETSPUFFER',
  'EK_DECKT_NEBENKOSTEN_NICHT',
  'NEBENKOSTEN_NICHT_FINANZIERBAR',
  'VOLLFINANZIERUNG_OHNE_TOP_BONITAET',
];

function harteMaengel(
  k: Kontext,
  alle: Record<Begruendungscode, Grund | null>,
  portfolioTraegtKauf = false,
): Grund[] {
  const liste: Grund[] = [];
  for (const c of HART_REIHENFOLGE) {
    if (c === 'HAUSHALT_UNTERDECKUNG_STRESS' && portfolioTraegtKauf) continue;
    const x = alle[c];
    if (x) liste.push(x);
  }
  const bwFehlt = alle.DARLEHEN_UEBER_BELEIHUNGSWERT;
  if (bwFehlt && !k.sehrGut) liste.push(bwFehlt);
  return liste;
}

/**
 * Höchstes Darlehen ohne PS7 (02 Zeile 960 mit `portfolioTraegt = false`): Minimum aus formaler Grenze, Beleihungswert
 * (bei sehr guter Bonität entfällt er) und Haushaltsmaximum zum Stresszins, bei verlangtem Eigenkapital zusätzlich Kaufpreis
 * × (1 − Eigenkapitalquote der Bank).
 */
export function maxDarlehen(
  a: AntragEingabe,
  b: Bank,
  sehrGuteBonitaet: boolean,
  portfolioTraegtKauf = false,
): Cents {
  const k = rechne(a, b);
  const kp = a.objekt.kaufpreisCent;
  let max = Math.min(
    k.formal,
    sehrGuteBonitaet ? k.formal : k.bw,
    portfolioTraegtKauf ? Number.POSITIVE_INFINITY : k.haushaltsMax,
  );
  if (b.werte.vollfinanzierungNurTopBonitaet && !sehrGuteBonitaet) {
    max = Math.min(max, Math.floor((kp * (10_000 - b.werte.ekQuoteWunschBp)) / 10_000));
  }
  return cents(Math.max(0, max));
}

function konditionFuer(a: AntragEingabe, k: Kontext, markt: { bauzins10Bp: Bp }): { sollzinsBp: Bp } {
  const bw = Math.max(1, k.bw);
  return konditionen({
    basisBp: basiszins(markt.bauzins10Bp, a.zinsbindungJahre),
    beleihungsauslaufBp: (a.darlehenWunschCent * 10_000) / bw,
    ueberMarktwert: k.ueberMarktwert,
    vollfinanzierung: k.vollfinanzierung,
  });
}

function auflagenFuer(a: AntragEingabe): string[] {
  const auflagen = ['BESTAETIGUNG_VOR_NOTAR'];
  if (!a.objekt.mietvertragVorhanden && a.objekt.nkmIstMonatCent > 0)
    auflagen.push('MIETVERTRAG_NACHREICHEN');
  return auflagen;
}

/** PS7 für einen Antrag: nur bei Unterdeckung und Bestand, sonst null (INV-14: ersetzt nie PS3 bis PS6). */
function ps7(a: AntragEingabe, k: Kontext, b: Bank, markt: { bauzins10Bp: Bp }): PortfolioErgebnis | null {
  if (k.ueberschuss >= 0 || a.bestand.length === 0) return null;
  return portfolioTraegt(a, b, {
    sollzinsBp: konditionFuer(a, k, markt).sollzinsBp,
    anrechenbareMieteMonatCent: k.r.anrechenbareMiete.wert,
    marktwertCent: a.objekt.marktwertCent,
  });
}

export function pruefe(
  aEin: AntragEingabe,
  b: Bank,
  markt: { bauzins10Bp: Bp },
  monat: MonthIndex,
): Pruefergebnis {
  const schritte: Pruefergebnis['schritte'] = [];
  const k0 = rechne(aEin, b);
  const a = k0.a;
  const rechnung = k0.r;
  const ende = (entscheidung: Entscheidung): Pruefergebnis => ({ entscheidung, rechnung, schritte });
  const alle = gruendeVon(k0);

  // PS0 Vollständigkeit: fehlende Pflichtunterlagen ergeben eine Rückfrage, nie eine Absage.
  const fehlend = pflichtUnterlagen(a).filter((u) => !a.unterlagen.includes(u));
  schritte.push({ id: 'PS0', ok: fehlend.length === 0, gruende: [] });
  if (fehlend.length > 0) return ende({ typ: 'RUECKFRAGE', fehlend });

  // PS1 Person. Probezeit und Befristung kennen die Startprofile S1 bis S5 nicht; der Zweig greift, sobald eigene
  // Angaben (S6) eine Beschäftigungsart zulassen, und ist mit `pruefe.test.ts` abgedeckt.
  const p = a.person;
  const ungefestigt = p.beschaeftigung === 'PROBEZEIT' || p.beschaeftigung === 'BEFRISTET';
  let person: Grund | null = null;
  if (p.schufaNegativ) person = g('SCHUFA', { schufaNegativ: 1 });
  else if (ungefestigt && b.werte.verlangtUnbefristet) {
    person = g('BESCHAEFTIGUNG_NICHT_GEFESTIGT', {
      probezeitOderBefristet: p.beschaeftigung === 'PROBEZEIT' ? 1 : 2,
    });
  } else if (
    p.beschaeftigung === 'SELBSTSTAENDIG' &&
    (p.jahreSelbststaendig ?? 0) < b.werte.minJahreSelbststaendig
  ) {
    person = g('SELBSTSTAENDIG_ZU_KURZ', {
      jahre: p.jahreSelbststaendig ?? 0,
      minJahre: b.werte.minJahreSelbststaendig,
    });
  }
  schritte.push({ id: 'PS1', ok: person === null, gruende: person ? [person] : [] });
  if (person) return ende({ typ: 'ABSAGE', gruende: [person] });

  // PS2 Sicherheit, PS3 Eigenkapital und Nebenkosten
  schritte.push({
    id: 'PS2',
    ok: !alle.DARLEHEN_UEBER_BELEIHUNGSWERT,
    gruende: [alle.KAUFPREIS_UEBER_MARKTWERT, alle.DARLEHEN_UEBER_BELEIHUNGSWERT].filter(
      (x): x is Grund => x !== null,
    ),
  });
  schritte.push({
    id: 'PS3',
    ok: !alle.NEBENKOSTEN_NICHT_FINANZIERBAR && !alle.EK_DECKT_NEBENKOSTEN_NICHT,
    gruende: [alle.NEBENKOSTEN_NICHT_FINANZIERBAR, alle.EK_DECKT_NEBENKOSTEN_NICHT].filter(
      (x): x is Grund => x !== null,
    ),
  });
  // PS4 Mietansatz, PS5 Haushaltsrechnung zum Stresszins, PS6 Liquidität nach Kauf
  schritte.push({ id: 'PS4', ok: true, gruende: [] });
  schritte.push({
    id: 'PS5',
    ok: !alle.HAUSHALT_UNTERDECKUNG_STRESS,
    gruende: alle.HAUSHALT_UNTERDECKUNG_STRESS ? [alle.HAUSHALT_UNTERDECKUNG_STRESS] : [],
  });
  schritte.push({
    id: 'PS6',
    ok: !alle.KEIN_LIQUIDITAETSPUFFER,
    gruende: alle.KEIN_LIQUIDITAETSPUFFER ? [alle.KEIN_LIQUIDITAETSPUFFER] : [],
  });

  // PS7 Portfoliobetrachtung: nur bei Unterdeckung und Bestand
  const p7 = ps7(a, k0, b, markt);
  schritte.push({ id: 'PS7', ok: p7 === null || p7.traegt, gruende: p7?.gruende ?? [] });
  const tragen = p7?.traegt === true;

  // PS8 Konditionen, PS9 Ergebnis
  const { sollzinsBp } = konditionFuer(a, k0, markt);
  schritte.push({ id: 'PS8', ok: true, gruende: [] });
  const hart = harteMaengel(k0, alle, tragen);
  const hinweise = [
    alle.KAUFPREIS_UEBER_MARKTWERT,
    alle.NEBENKOSTEN_NICHT_FINANZIERBAR,
    alle.DARLEHEN_UEBER_BELEIHUNGSWERT,
  ].filter((x): x is Grund => x !== null && !hart.some((h) => h.code === x.code));
  // PS7 trägt: Hinweis mit Zahlen; PS7 trägt nicht: die verletzten Kriterien stehen als Gründe neben der Unterdeckung.
  if (p7) hinweise.push(...p7.gruende);
  const gueltigBis = (monat + pw('bank.angebot.gueltigMonate')) as MonthIndex;
  schritte.push({ id: 'PS9', ok: hart.length === 0, gruende: hart });
  if (hart.length === 0) {
    return ende({
      typ: 'ZUSAGE',
      darlehenCent: a.darlehenWunschCent,
      sollzinsBp,
      zinsbindungJahre: a.zinsbindungJahre,
      anfTilgungBp: a.anfTilgungBp,
      rateCent: monatsrate(a.darlehenWunschCent, sollzinsBp, a.anfTilgungBp),
      gueltigBis,
      auflagen: auflagenFuer(a),
      gruende: hinweise,
    });
  }

  const gruende = [...hart, ...hinweise];
  const max = maxDarlehen(a, b, k0.sehrGut, tragen);
  const weniger = cents(a.darlehenWunschCent - max);
  if (max > 0 && weniger > 0) {
    const neu = rechne({ ...a, darlehenWunschCent: max }, b);
    const p7Neu = ps7({ ...a, darlehenWunschCent: max }, neu, b, markt);
    if (harteMaengel(neu, gruendeVon(neu), p7Neu?.traegt === true).length === 0) {
      const z = konditionFuer({ ...a, darlehenWunschCent: max }, neu, markt).sollzinsBp;
      return ende({
        typ: 'GEGENANGEBOT',
        maxDarlehenCent: max,
        zusaetzlichesEkCent: weniger,
        sollzinsBp: z,
        rateCent: monatsrate(max, z, a.anfTilgungBp),
        gueltigBis,
        gruende,
      });
    }
  }
  return ende({ typ: 'ABSAGE', gruende });
}
