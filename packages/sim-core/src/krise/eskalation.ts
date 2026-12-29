/**
 * Eskalationsautomat der Krise (02 §2.17, 03 O-08): Reichweite, KrisenStufe, Rückstände nach Zahlungspriorität und die Kette der
 * Bank (Mahnung, Kündigung, Verwertung) bis zum Lauf-Ende. Reine Funktionen über den Spielstand, ohne Zufall: die Folgen
 * sind Regeln, kein Würfelwurf (INV-29: negative Liquidität über dem Dispo hat immer eine Folge).
 */
import { buchungenImMonat } from '../buch/journal.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { liquiditaet } from '../projektion/liquiditaet.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';
import { nettoNachLageCent } from '../spieler/leben.ts';
import {
  type BankStatus,
  type Glaeubiger,
  KRISEN_STUFEN,
  type KrisenStufe,
  type KrisenVerlaufEintrag,
  type KrisenZustand,
  OPTION_IDS,
  type OptionId,
  type OptionStatus,
  type Rueckstand,
  STANDARD_PRIORITAET,
} from './typen.ts';

const BP = 10_000;
const VERLAUF_MAX = 240;

export interface KrisenEingang {
  reichweiteHundert: number | null;
  giroCent: number;
  dispoRahmenCent: number;
  unterReserve: boolean;
  /** Es gibt Rückstände bei Gläubigern oder die Überziehung ist über dem Rahmen. */
  rueckstand: boolean;
  bankStatus: BankStatus;
}

/** KrisenStufe aus den Eingängen (02 §2.17). Je schlechter die Reichweite, desto nie niedriger die KrisenStufe (Property). */
export function krisenStufeVon(e: KrisenEingang): KrisenStufe {
  if (e.bankStatus === 'KUENDIGUNG' || e.bankStatus === 'VERWERTUNG') return 'SCHWARZ';
  if (e.rueckstand || e.giroCent < -e.dispoRahmenCent) return 'ROT';
  const genutzt = Math.max(0, -e.giroCent);
  if (genutzt > 0 && genutzt * BP > e.dispoRahmenCent * pw('crisis.dispo.orangeAnteilBp')) return 'ORANGE';
  const r = e.reichweiteHundert;
  if (r !== null && r < pw('crisis.schwelle.gelbMonate') * 100) return 'ORANGE';
  // Ein kleiner Teil des Dispos (bis zur ORANGE-Grenze) ist eine Warnung, kein Halt.
  if ((r !== null && r < pw('crisis.schwelle.gruenMonate') * 100) || e.unterReserve || genutzt > 0)
    return 'GELB';
  return 'GRUEN';
}

export function krisenStufeIndex(s: KrisenStufe): number {
  return KRISEN_STUFEN.indexOf(s);
}

/** Dispo-Rahmen aus dem Monatsnetto (GESCHÄTZT, LR-54); null, wenn du ihn gekündigt hast (Z24). */
export function dispoRahmen(s: Pick<Spielstand, 'spieler'>): number {
  if (s.spieler.finanzen.rahmenGekuendigt !== undefined) return 0;
  return Math.floor((s.spieler.nettoMonatCent * pw('crisis.dispo.nettoFaktor')) / BP);
}

/** Reichweite in Hundertsteln Monaten: liquide Mittel durch den Nettoabfluss (Abfluss minus sicheres Gehalt); null ohne Nettoabfluss. */
export function reichweiteHundert(s: Spielstand): number | null {
  const l = liquiditaet(s);
  const netto = l.abflussCent - nettoNachLageCent(s, s.uhr.monat);
  if (netto <= 0) return null;
  if (s.konten.giroCent <= 0) return 0;
  return Math.floor((s.konten.giroCent * 100) / netto);
}

type Pflicht = Exclude<Glaeubiger, 'LEBEN'>;

const PFLICHT_ARTEN: Readonly<Partial<Record<Buchung['art'], Pflicht>>> = {
  ZINS_DARLEHEN: 'BANK',
  TILGUNG: 'BANK',
  HAUSGELD_UMLAGEF: 'WEG',
  HAUSGELD_NICHT_UMLAGEF: 'WEG',
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: 'WEG',
  SONDERUMLAGE: 'WEG',
  EST_BESCHEID: 'FINANZAMT',
  GRUNDSTEUER: 'FINANZAMT',
  SPEK_STEUER: 'FINANZAMT',
  VERSICHERUNG_PRAEMIE: 'VERSORGER',
  INSTANDHALTUNG: 'DL',
  MODERNISIERUNG: 'DL',
  VERWALTER_HONORAR: 'DL',
};

/** Zahlungspflichten des Monats je Gläubiger (Abflüsse aus dem Journal, ohne Lebenshaltung). */
export function pflichtenImMonat(s: Pick<Spielstand, 'journal'>, monat: MonthIndex): Record<Pflicht, number> {
  const p: Record<Pflicht, number> = { BANK: 0, WEG: 0, FINANZAMT: 0, VERSORGER: 0, DL: 0 };
  for (const b of buchungenImMonat(s.journal, monat)) {
    if (b.betragCent >= 0) continue;
    const gl = PFLICHT_ARTEN[b.art];
    if (gl) p[gl] += -b.betragCent;
  }
  return p;
}

/**
 * Rückstände: Was über den Dispo hinaus fehlt, bleibt bei den Gläubigern mit der niedrigsten Priorität offen (Rücklastschrift).
 * Je Gläubiger höchstens Pflicht des Monats mal Monate in ROT; ein Rest geht an den letzten Gläubiger mit Pflichten, sonst an die Bank.
 */
export function rueckstaende(
  ueberCent: number,
  pflichten: Record<Pflicht, number>,
  prioritaet: readonly Glaeubiger[],
  monateRot: number,
  alt: readonly Rueckstand[],
  monat: MonthIndex,
): Rueckstand[] {
  if (ueberCent <= 0) return [];
  let rest = ueberCent;
  const aus = new Map<Pflicht, number>();
  const reihe = [...prioritaet].reverse().filter((g): g is Pflicht => g !== 'LEBEN');
  for (const gl of reihe) {
    if (rest <= 0) break;
    const x = Math.min(rest, pflichten[gl] * Math.max(1, monateRot));
    if (x > 0) {
      aus.set(gl, x);
      rest -= x;
    }
  }
  if (rest > 0) {
    const ziel = reihe.find((g) => pflichten[g] > 0) ?? 'BANK';
    aus.set(ziel, (aus.get(ziel) ?? 0) + rest);
  }
  return [...aus.entries()].map(([gl, betragCent]) => ({
    gl,
    betragCent,
    seit: alt.find((a) => a.gl === gl)?.seit ?? monat,
  }));
}

export type KrisenEreignisCode =
  | 'STUFE_HOEHER'
  | 'STUFE_NIEDRIGER'
  | 'BANK_MAHNUNG'
  | 'BANK_NACHFRIST'
  | 'BANK_KUENDIGUNG'
  | 'BANK_VERWERTUNG'
  | 'ENTSPANNUNG'
  | 'LAUFENDE';

export interface KrisenEreignis {
  code: KrisenEreignisCode;
  params: Record<string, number | string>;
}

export function startZustand(s: Pick<Spielstand, 'spieler' | 'uhr'>): KrisenZustand {
  return {
    stufe: 'GRUEN',
    // Der Ausgangszustand gilt seit mindestens dem Mindestabstand: die erste Verschlechterung darf sofort greifen.
    stufeSeit: (s.uhr.monat - Math.max(1, pw('crisis.stufe.abstandMonate'))) as MonthIndex,
    reichweiteHundert: null,
    dispoRahmenCent: dispoRahmen(s),
    dispoGenutztCent: 0,
    rueckstaende: [],
    bankStatus: 'NORMAL',
    prioritaet: [...STANDARD_PRIORITAET],
    optionen: {},
    verlauf: [],
  };
}

/** Lesesicht: der Zustand oder, ohne Krise bisher, der Ausgangszustand. */
export function krisenZustand(s: Pick<Spielstand, 'krise' | 'spieler' | 'uhr'>): KrisenZustand {
  return s.krise ?? startZustand(s);
}

/** Option ist im Spiel nicht mehr nutzbar (ohne Darlehen keine Stundung, ohne Objekt kein Verkauf). */
function optionMoeglich(s: Spielstand, k: KrisenZustand, id: OptionId, monat: MonthIndex): boolean {
  switch (id) {
    case 'STUNDUNG':
      return Object.values(s.darlehen).some(
        (d) => d.status === 'AUSGEZAHLT' && (d.stundungBis === undefined || d.stundungBis < monat),
      );
    case 'VERKAUF':
      return Object.keys(s.objekte).length > 0;
    case 'NEBENJOB':
      return k.nebenjobBis === undefined || k.nebenjobBis < monat;
    case 'FAMILIENDARLEHEN':
      return k.familienBis === undefined;
  }
}

/** Alle Optionen gewählt, verbraucht oder abgelehnt (AK-O08-2: erst dann darf die Bank kündigen). */
export function alleOptionenEntschieden(k: Pick<KrisenZustand, 'optionen'>): boolean {
  return OPTION_IDS.every((id) => (k.optionen[id] ?? 'VERBRAUCHT') !== 'VERFUEGBAR');
}

function optionenFortschreiben(
  s: Spielstand,
  k: KrisenZustand,
  monat: MonthIndex,
  kette: boolean,
): KrisenZustand['optionen'] {
  if (!kette) return {};
  const aus: Partial<Record<OptionId, OptionStatus>> = {};
  for (const id of OPTION_IDS) {
    const alt = k.optionen[id] ?? 'VERFUEGBAR';
    aus[id] = alt === 'VERFUEGBAR' && !optionMoeglich(s, k, id, monat) ? 'VERBRAUCHT' : alt;
  }
  return aus;
}

/**
 * Ein Krisenschritt im Monat `monat` (A13): neuer Zustand und die Ereignisse, die die Engine meldet oder auslöst.
 * Hash-neutral als Funktion (liest nur); die Engine schreibt das Ergebnis.
 */
export function krisenSchritt(
  s: Spielstand,
  monat: MonthIndex,
): { neu: KrisenZustand; ereignisse: KrisenEreignis[] } {
  const alt = krisenZustand(s);
  const ereignisse: KrisenEreignis[] = [];
  if (alt.lauflende) return { neu: alt, ereignisse };

  const giro = s.konten.giroCent;
  const rahmen = dispoRahmen(s);
  const ueber = Math.max(0, -giro - rahmen);
  const reich = reichweiteHundert(s);
  const unterReserve = liquiditaet(s).unterReserve;
  const rotSeit = alt.rotSeit;
  const monateRot = rotSeit === undefined ? 1 : monat - rotSeit + 1;
  const rueck = rueckstaende(
    ueber,
    pflichtenImMonat(s, monat),
    alt.prioritaet,
    monateRot,
    alt.rueckstaende,
    monat,
  );

  // Bank: erst die KrisenStufe aus Reichweite und Rückständen, dann die Kette.
  let bankStatus: BankStatus = alt.bankStatus;
  let bankSeit = alt.bankSeit;
  const hatDarlehen = Object.values(s.darlehen).some((d) => d.status === 'AUSGEZAHLT');
  const roh = krisenStufeVon({
    reichweiteHundert: reich,
    giroCent: giro,
    dispoRahmenCent: rahmen,
    unterReserve,
    rueckstand: rueck.length > 0,
    bankStatus: 'NORMAL',
  });
  const imRot = krisenStufeIndex(roh) >= krisenStufeIndex('ROT');
  const neuRotSeit = imRot ? (rotSeit ?? monat) : undefined;
  const kette = roh !== 'GRUEN' || bankStatus !== 'NORMAL' || alt.stufe !== 'GRUEN';
  const optionen = optionenFortschreiben(s, alt, monat, kette);
  const fertig = alleOptionenEntschieden({ optionen });

  if (bankStatus === 'NORMAL' && imRot && neuRotSeit !== undefined) {
    const wartezeit = rueck.some((r) => r.gl === 'BANK')
      ? pw('crisis.bank.mahnung.mitRueckstand')
      : pw('crisis.bank.mahnung.ohneRueckstand');
    if (monat - neuRotSeit >= wartezeit) {
      bankStatus = 'MAHNUNG';
      bankSeit = monat;
      ereignisse.push({ code: 'BANK_MAHNUNG', params: { monat, ueberCent: ueber } });
    }
  } else if (bankStatus === 'MAHNUNG') {
    if (!imRot) {
      bankStatus = 'NORMAL';
      bankSeit = undefined;
      ereignisse.push({ code: 'ENTSPANNUNG', params: { monat } });
    } else if (bankSeit !== undefined && monat - bankSeit >= pw('crisis.bank.kuendigung.monate')) {
      if (fertig) {
        bankStatus = 'KUENDIGUNG';
        bankSeit = monat;
        ereignisse.push({ code: 'BANK_KUENDIGUNG', params: { monat } });
      } else {
        ereignisse.push({ code: 'BANK_NACHFRIST', params: { monat } });
      }
    }
  } else if (bankStatus === 'KUENDIGUNG') {
    if (!hatDarlehen && !imRot) {
      bankStatus = 'NORMAL';
      bankSeit = undefined;
      ereignisse.push({ code: 'ENTSPANNUNG', params: { monat } });
    } else if (bankSeit !== undefined && monat - bankSeit >= pw('crisis.bank.verwertung.monate')) {
      bankStatus = 'VERWERTUNG';
      bankSeit = monat;
      ereignisse.push({ code: 'BANK_VERWERTUNG', params: { monat } });
    }
  } else if (bankStatus === 'VERWERTUNG') {
    if (!hatDarlehen && !imRot) {
      bankStatus = 'NORMAL';
      bankSeit = undefined;
      ereignisse.push({ code: 'ENTSPANNUNG', params: { monat } });
    }
  }

  let stufe = krisenStufeVon({
    reichweiteHundert: reich,
    giroCent: giro,
    dispoRahmenCent: rahmen,
    unterReserve,
    rueckstand: rueck.length > 0,
    bankStatus,
  });
  // Höchstens eine KrisenStufe pro Monat nach oben (Mindestabstand), SCHWARZ nur mit entschiedenen Optionen.
  const abstand = Math.max(1, pw('crisis.stufe.abstandMonate'));
  const grenze = krisenStufeIndex(alt.stufe) + (monat - alt.stufeSeit >= abstand ? 1 : 0);
  if (krisenStufeIndex(stufe) > grenze) stufe = KRISEN_STUFEN[grenze] as KrisenStufe;
  if (stufe === 'SCHWARZ' && !fertig) stufe = 'ROT';
  if (stufe !== alt.stufe) {
    ereignisse.push({
      code: krisenStufeIndex(stufe) > krisenStufeIndex(alt.stufe) ? 'STUFE_HOEHER' : 'STUFE_NIEDRIGER',
      params: { monat, von: alt.stufe, nach: stufe },
    });
  }

  const ersteWarnung = stufe === 'GRUEN' ? undefined : (alt.ersteWarnung ?? monat);
  let lauflende: KrisenZustand['lauflende'];
  if (
    bankStatus === 'VERWERTUNG' &&
    bankSeit !== undefined &&
    monat - bankSeit >= pw('crisis.lauf.insolvenzMonate') &&
    imRot &&
    ersteWarnung !== undefined &&
    monat - ersteWarnung >= pw('crisis.lauf.mindestMonate')
  ) {
    lauflende = { monat, grund: 'PRIVATINSOLVENZ' };
    ereignisse.push({ code: 'LAUFENDE', params: { monat } });
  }

  const eintrag: KrisenVerlaufEintrag = {
    monat,
    stufe,
    reichweiteHundert: reich,
    giroCent: giro,
    ...(ereignisse.length > 0 ? { ereignis: ereignisse.map((e) => e.code).join(',') } : {}),
  };
  const verlauf =
    stufe === 'GRUEN' && alt.stufe === 'GRUEN' ? alt.verlauf : [...alt.verlauf, eintrag].slice(-VERLAUF_MAX);

  const neu: KrisenZustand = {
    ...alt,
    stufe,
    stufeSeit: stufe === alt.stufe ? alt.stufeSeit : monat,
    ...(ersteWarnung !== undefined ? { ersteWarnung } : {}),
    ...(neuRotSeit !== undefined ? { rotSeit: neuRotSeit } : {}),
    reichweiteHundert: reich,
    dispoRahmenCent: rahmen,
    dispoGenutztCent: Math.max(0, -giro),
    rueckstaende: rueck,
    bankStatus,
    ...(bankSeit !== undefined ? { bankSeit } : {}),
    optionen,
    ...(lauflende ? { lauflende } : {}),
    verlauf,
  };
  if (stufe === 'GRUEN') {
    delete (neu as { ersteWarnung?: MonthIndex }).ersteWarnung;
    delete (neu as { rotSeit?: MonthIndex }).rotSeit;
  }
  if (neuRotSeit === undefined) delete (neu as { rotSeit?: MonthIndex }).rotSeit;
  if (bankSeit === undefined) delete (neu as { bankSeit?: MonthIndex }).bankSeit;
  // Die Zwangsversteigerung gilt für eine Verwertung; nach der Entspannung löst eine neue Verwertung sie wieder aus.
  if (bankStatus !== 'VERWERTUNG') delete (neu as { zwangAusgeloest?: boolean }).zwangAusgeloest;
  return { neu, ereignisse };
}
