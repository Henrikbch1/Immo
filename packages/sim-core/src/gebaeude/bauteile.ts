/**
 * Bauteile und Bauteilplan (02 §2.11, 12 §4.1, §4.2). Alter, Zustand und Restnutzung folgen deterministisch aus dem
 * Einbaujahr; der Startzustand entsteht aus Baujahr und Zustandsstufe des Angebots
 * (Strom `BUILDING`, Schlüssel Angebot und Bauteil) und steht damit schon vor dem Kauf fest (`bauteileVorKauf`, ZR). Unterlagen ändern nur das Spielerwissen (INV-32).
 */
import type { Angebot } from '../angebote/typen.ts';
import { archetypKgx10 } from '../betriebskosten/co2.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import { bauteilZu } from '../maengel/bauteil.ts';
import { type ParameterId, pw } from '../parameter/parameter.ts';
import {
  BAUTEIL_TYPEN,
  type Bauteil,
  type BauteilTyp,
  type BauteilWissen,
  type Gebaeude,
  type Heizungstraeger,
} from './typen.ts';

const EINS = 10_000;

/**
 * Eigentumsart je Bauteil bei einer ETW (12 §4.1). Die Heizung gilt im Spiel als Sondereigentum (Therme oder Etagenheizung der
 * Wohnung), damit du den Tausch selbst entscheidest (E-26); eine Zentralheizung wäre Gemeinschaftseigentum.
 */
export const EIGENTUM: Readonly<Record<BauteilTyp, 'SE' | 'GE'>> = {
  DACH: 'GE',
  FASSADE: 'GE',
  FENSTER: 'GE',
  HEIZUNG: 'SE',
  LEITUNGEN: 'GE',
  ELEKTRIK: 'SE',
  BAD: 'SE',
  BODEN: 'SE',
};

type Rng = (strom: 'BUILDING', ...schluessel: (string | number)[]) => Zufall;

/** Einbaumitte des Jahres (Juli) als Monat. */
function einbauMonat(einbauJahr: number): MonthIndex {
  return monthIndex(einbauJahr, 7);
}

/** Effektive Lebensdauer in Monaten: Notreparaturen verkürzen sie (`building.hazard.notreparatur.verkuerzung`). */
export function lebensdauerMonate(b: Pick<Bauteil, 'lebensdauerJ' | 'notreparaturen'>): number {
  const abzug = (b.notreparaturen ?? 0) * pw('building.hazard.notreparatur.verkuerzung');
  const rest = Math.max(pw('building.hazard.notreparatur.minRest'), EINS - abzug);
  return roundHalfAwayFromZero((b.lebensdauerJ * 12 * rest) / EINS);
}

export function alterMonate(b: Pick<Bauteil, 'einbauJahr'>, monat: MonthIndex): number {
  return Math.max(0, monat - einbauMonat(b.einbauJahr));
}

/** Zustand 0 bis 100 aus Alter und Lebensdauer. */
export function zustandAus(alterM: number, lebensdauerM: number): number {
  return Math.max(0, Math.min(100, 100 - roundHalfAwayFromZero((100 * alterM) / lebensdauerM)));
}

/** Aktualisiert die abgeleiteten Wahrheitswerte eines Bauteils für den Monat. */
export function altere(b: Bauteil, monat: MonthIndex): Bauteil {
  const leb = lebensdauerMonate(b);
  const a = alterMonate(b, monat);
  return { ...b, zustandWahr: zustandAus(a, leb), restnutzungWahrMonate: Math.max(0, leb - a) };
}

/** Bauteil neu eingebaut (Austausch): Alter 0, Notreparaturen und Ausfall zurückgesetzt. */
export function ersetze(b: Bauteil, monat: MonthIndex): Bauteil {
  const { ausgefallenSeit: _a, notreparaturen: _n, mangel: _m, ...rest } = b;
  void _a;
  void _n;
  void _m;
  // Für das neue Bauteil gelten wieder Lebensdauer und Kosten der Registry, was auch immer das alte hatte (ZF, ZR).
  return altere({ ...rest, ...registerWerte(b.typ), einbauJahr: jahrVon(monat) }, monat);
}

/** Lebensdauer und Austauschkosten eines Bauteils ohne Besonderheit. */
export function registerWerte(typ: BauteilTyp): Pick<Bauteil, 'lebensdauerJ' | 'kostenAustauschCentProQm'> {
  return {
    lebensdauerJ: pw(`building.lebensdauer.${typ}`),
    kostenAustauschCentProQm: cents(pw(`building.kosten.${typ}`)),
  };
}

/** Notreparatur: der Ausfall ist behoben, die Restlebensdauer sinkt. */
export function notreparatur(b: Bauteil, monat: MonthIndex): Bauteil {
  const { ausgefallenSeit: _a, ...rest } = b;
  void _a;
  return altere({ ...rest, notreparaturen: (b.notreparaturen ?? 0) + 1 }, monat);
}

function bauteilStart(
  typ: BauteilTyp,
  baujahr: number,
  startJahr: number,
  zustand: 'GUT' | 'MITTEL' | 'SCHLECHT',
  z: Zufall,
  monat: MonthIndex,
): Bauteil {
  const leb = pw(`building.lebensdauer.${typ}`);
  const alter = Math.max(0, startJahr - baujahr);
  let einbau = baujahr;
  if (alter >= leb) {
    const zyklen = Math.floor(alter / leb);
    const erneuert = z.ganz(0, EINS - 1, 1) < pw(`building.start.ersatz.${zustand}`);
    if (erneuert) {
      const streu = pw('building.start.streuung');
      einbau = baujahr + zyklen * leb + z.ganz(-streu, streu, 2);
    } else if (zyklen >= 2) einbau = baujahr + (zyklen - 1) * leb;
    einbau = Math.max(baujahr, Math.min(startJahr, einbau));
  }
  return altere(
    {
      typ,
      eigentum: EIGENTUM[typ],
      einbauJahr: einbau,
      lebensdauerJ: leb,
      zustandWahr: 100,
      restnutzungWahrMonate: 0,
      kostenAustauschCentProQm: cents(pw(`building.kosten.${typ}`)),
    },
    monat,
  );
}

/** Bauteile, zu denen Unterlagen oder Gutachter etwas sagen: Ohne Befund werden sie nicht kurz nach dem Kauf fällig. */
const GEPRUEFTE_BAUTEILE: readonly BauteilTyp[] = [
  'DACH',
  'FASSADE',
  'FENSTER',
  'HEIZUNG',
  'LEITUNGEN',
  'ELEKTRIK',
];

/** Mangel aus dem Angebot, der ein Bauteil trifft, mit den Kosten für dein Objekt (bei Gemeinschaftseigentum dein Anteil). */
export interface BauteilMangel {
  bauteil: BauteilTyp;
  kostenCent: Cents;
}

/**
 * Bringt ein Bauteil in Einklang mit den Mängeln des Angebots (ZF, „ein Haus, eine Wahrheit“). Mit Mangel: heute überfällig,
 * der Austausch kostet den Betrag des Mangels. Ohne Mangel: noch mindestens `mangel.start.restMindest` Restnutzung.
 */
function nachMangel(
  b: Bauteil,
  maengel: readonly BauteilMangel[],
  baujahr: number,
  flaecheM2x100: number,
  monat: MonthIndex,
): Bauteil {
  const m = maengel.find((x) => x.bauteil === b.typ);
  if (m) {
    const startJahr = jahrVon(monat);
    const einbauJahr = Math.max(baujahr, Math.min(b.einbauJahr, startJahr - b.lebensdauerJ - 1));
    // In einem jungen Haus ist das Bauteil vor der Zeit am Ende: Die Lebensdauer reicht dann nur bis heute.
    const alterJ = Math.floor(alterMonate({ einbauJahr }, monat) / 12);
    return altere(
      {
        ...b,
        einbauJahr,
        lebensdauerJ: Math.max(1, Math.min(b.lebensdauerJ, alterJ)),
        kostenAustauschCentProQm: cents(roundHalfAwayFromZero((m.kostenCent * 100) / flaecheM2x100)),
        mangel: true,
      },
      monat,
    );
  }
  if (!GEPRUEFTE_BAUTEILE.includes(b.typ)) return b;
  const mindest = pw('mangel.start.restMindest');
  if (b.restnutzungWahrMonate >= mindest) return b;
  // Manches hält länger als die Tabelle sagt (ZR): Ein altes Typenschild allein beweist deshalb noch keinen Mangel.
  const alterJ = Math.floor(alterMonate(b, monat) / 12);
  if (alterJ * EINS <= b.lebensdauerJ * pw('mangel.start.ueberalt'))
    return altere({ ...b, lebensdauerJ: alterJ + 1 + Math.ceil(mindest / 12) }, monat);
  let x = b;
  while (x.restnutzungWahrMonate < mindest && x.einbauJahr < jahrVon(monat))
    x = altere({ ...x, einbauJahr: x.einbauJahr + 1 }, monat);
  return x;
}

/** Zwischen Inserat und Übergabe vergehen Monate: Die zugesagte Restnutzung gilt ab der Übergabe, das Einbaujahr bleibt (ZR). */
function mitMindestrest(b: Bauteil, monat: MonthIndex): Bauteil {
  const mindest = pw('mangel.start.restMindest');
  if (!GEPRUEFTE_BAUTEILE.includes(b.typ) || b.restnutzungWahrMonate >= mindest) return b;
  const alterJ = Math.floor(alterMonate(b, monat) / 12);
  return altere({ ...b, lebensdauerJ: alterJ + 1 + Math.ceil(mindest / 12) }, monat);
}

/** Heizungsträger nach Baujahr (Rechenannahme); Fernwärme mit fester Chance. */
function traegerFuer(baujahr: number, z: Zufall): Heizungstraeger {
  if (z.ganz(0, EINS - 1, 50) < pw('building.heizung.fernwaermeAnteil')) return 'FERNWAERME';
  if (baujahr <= pw('building.heizung.oelBisBaujahr')) return 'OEL';
  if (baujahr <= pw('building.heizung.gasBisBaujahr')) return 'GAS';
  return 'WP';
}

/** Heizungsträger zum Schlüssel (Angebot oder Objekt), vor und nach dem Kauf derselbe. */
export function heizungstraeger(seed: string, schluessel: string, baujahr: number): Heizungstraeger {
  return traegerFuer(baujahr, strom(seed, 'BUILDING', 'erzeugen', schluessel, 'traeger'));
}

/** Startzustand aller Bauteile (Strom `BUILDING`, Schlüssel `schluessel` und Bauteil). */
function bauteileErzeugen(a: {
  schluessel: string;
  baujahr: number;
  zustand: 'GUT' | 'MITTEL' | 'SCHLECHT';
  flaecheM2x100: number;
  monat: MonthIndex;
  rng: Rng;
  alleineigentum?: boolean;
  maengel?: readonly BauteilMangel[];
}): Bauteil[] {
  return BAUTEIL_TYPEN.map((t) => {
    const start = bauteilStart(
      t,
      a.baujahr,
      jahrVon(a.monat),
      a.zustand,
      a.rng('BUILDING', 'erzeugen', a.schluessel, t),
      a.monat,
    );
    const b = a.maengel ? nachMangel(start, a.maengel, a.baujahr, a.flaecheM2x100, a.monat) : start;
    return a.alleineigentum ? { ...b, eigentum: 'SE' as const } : b;
  });
}

/**
 * Bauteile eines Angebots im Monat `monat`, wie sie auch nach dem Kauf dastehen (ZR): Schlüssel ist das Angebot, erzeugt wird
 * zum Monat der Einstellung. Liest `wahr`; nach außen darf nur, was ein Prüfschritt zeigt (INV-09).
 */
export function bauteileVorKauf(
  a: Pick<Angebot, 'id' | 'eingestellt' | 'objektart' | 'wahr'>,
  seed: string,
  monat: MonthIndex,
): Bauteil[] {
  return bauteileErzeugen({
    schluessel: a.id,
    baujahr: a.wahr.baujahr,
    zustand: a.wahr.zustand,
    flaecheM2x100: a.wahr.flaecheM2x100,
    monat: a.eingestellt,
    rng: (name, ...k) => strom(seed, name, ...k),
    alleineigentum: a.objektart === 'MFH',
    maengel: a.wahr.maengel.flatMap((m) => {
      const bauteil = bauteilZu(m);
      return bauteil ? [{ bauteil, kostenCent: m.kostenCent }] : [];
    }),
  }).map((b) => {
    const heute = altere(b, monat);
    return b.mangel ? heute : mitMindestrest(heute, monat);
  });
}

/** Ein einzelnes Bauteil eines Angebots im Monat der Einstellung. */
export function bauteilVorKauf(
  a: Pick<Angebot, 'id' | 'eingestellt' | 'objektart' | 'wahr'>,
  seed: string,
  typ: BauteilTyp,
): Bauteil {
  return bauteileVorKauf(a, seed, a.eingestellt).find((b) => b.typ === typ) as Bauteil;
}

/** Startzustand des Gebäudes (deterministisch aus Seed, Schlüssel und Angebotswahrheit). */
export function gebaeudeErzeugen(a: {
  objektId: string;
  /** Angebot, aus dem das Objekt kommt (ZR): Schlüssel und Erzeugungsmonat der Bauteile wie in `bauteileVorKauf`. Ohne: das Objekt. */
  angebot?: Pick<Angebot, 'id' | 'eingestellt'>;
  baujahr: number;
  zustand: 'GUT' | 'MITTEL' | 'SCHLECHT';
  flaecheM2x100: number;
  monat: MonthIndex;
  rng: Rng;
  /** MFH im Alleineigentum (Z14): ohne WEG gehört dir jedes Bauteil, du beauftragst auch Dach und Fassade selbst. */
  alleineigentum?: boolean;
  /** Bauteilmängel des Angebots (ZF). Ohne Angabe (Erbe, Spielstände davor) bleibt der Startzustand reiner Zufall. */
  maengel?: readonly BauteilMangel[];
}): Gebaeude {
  const { angebot, ...rest } = a;
  const schluessel = angebot?.id ?? a.objektId;
  const bauteile = bauteileErzeugen({ ...rest, schluessel, monat: angebot?.eingestellt ?? a.monat }).map(
    (b) => {
      const heute = altere(b, a.monat);
      return a.maengel && !b.mangel ? mitMindestrest(heute, a.monat) : heute;
    },
  );
  const heizung = bauteile.find((b) => b.typ === 'HEIZUNG') as Bauteil;
  return {
    objektId: a.objektId,
    baujahr: a.baujahr,
    flaecheM2x100: a.flaecheM2x100,
    bauteile,
    heizung: {
      traeger: traegerFuer(a.baujahr, a.rng('BUILDING', 'erzeugen', schluessel, 'traeger')),
      einbauJahr: heizung.einbauJahr,
    },
    co2Kgx10: archetypKgx10(a.baujahr).kgx10,
    wissen: {},
  };
}

export function bauteilVon(g: Gebaeude, typ: BauteilTyp): Bauteil {
  const b = g.bauteile.find((x) => x.typ === typ);
  if (!b) throw new RangeError(`Bauteil ${typ} fehlt im Gebäude ${g.objektId}`);
  return b;
}

/** Kosten des Austauschs für die Wohnung in Cent. */
export function austauschKostenCent(g: Pick<Gebaeude, 'flaecheM2x100'>, b: Bauteil): Cents {
  return cents(roundHalfAwayFromZero((b.kostenAustauschCentProQm * g.flaecheM2x100) / 100));
}

/**
 * Spielerwissen setzen (Unterlagen, Besichtigung, Nachweis). Die Wahrheit bleibt unberührt (INV-32): ein Nachweis macht
 * die Schätzung genauer, nicht das Bauteil besser. Die Unsicherheit richtet sich nach der Quelle.
 */
export function setzeWissen(
  g: Gebaeude,
  typ: BauteilTyp,
  quelle: BauteilWissen['quelle'],
  rng: Zufall,
): Gebaeude {
  const wahr = bauteilVon(g, typ).zustandWahr;
  const spanne =
    quelle === 'NACHWEIS' ? 5 : quelle === 'BESICHTIGUNG' ? 15 : quelle === 'UNTERLAGEN' ? 20 : 40;
  const abw = rng.ganz(-spanne, spanne, 0);
  const geschaetzt = Math.max(0, Math.min(100, wahr + Math.floor(abw / 2)));
  return { ...g, wissen: { ...g.wissen, [typ]: { quelle, zustandGeschaetzt: geschaetzt, spanne } } };
}

export interface PlanZeile {
  typ: BauteilTyp;
  eigentum: 'SE' | 'GE';
  kostenCent: Cents;
  /** Restnutzung in Jahren (mindestens `building.plan.restnutzungMin`). */
  restnutzungJahreGerechnet: number;
  jahresCent: Cents;
}

export interface Bauteilplan {
  zeilen: PlanZeile[];
  /** Hauptrechnung: Σ Erneuerungskosten durch Restnutzungsdauer. */
  jahresbedarfCent: Cents;
  jahresbedarfGeCent: Cents;
  /** Plausibilitätsgrenze: II.-BV-Satz mal Wohnfläche (nur Orientierung). */
  iibvCent: Cents;
  /** Petersche Formel (Faustregel). */
  peterscheCent: Cents;
  /** Gebäudealter in Jahren für den II.-BV-Satz. */
  gebaeudeAlterJ: number;
  plausibilitaet: ParameterId[];
}

/** Satz nach Gebäudealter (12 §4.2). */
export function iibvSatzCent(alterJ: number): { satzCent: number; parameter: ParameterId } {
  const parameter: ParameterId =
    alterJ >= pw('building.iibv.grenze2')
      ? 'building.iibv.ab32'
      : alterJ >= pw('building.iibv.grenze1')
        ? 'building.iibv.ab22'
        : 'building.iibv.unter22';
  return { satzCent: pw(parameter), parameter };
}

export function bauteilplan(g: Gebaeude, monat: MonthIndex): Bauteilplan {
  const min = pw('building.plan.restnutzungMin') * 12;
  const zeilen: PlanZeile[] = g.bauteile.map((b0) => {
    const b = altere(b0, monat);
    const kosten = austauschKostenCent(g, b);
    const restM = Math.max(min, b.restnutzungWahrMonate);
    return {
      typ: b.typ,
      eigentum: b.eigentum,
      kostenCent: kosten,
      restnutzungJahreGerechnet: restM / 12,
      jahresCent: cents(roundHalfAwayFromZero((kosten * 12) / restM)),
    };
  });
  const summe = (z: PlanZeile[]) => cents(z.reduce((a, x) => a + x.jahresCent, 0));
  const alterJ = Math.max(0, jahrVon(monat) - g.baujahr);
  const satz = iibvSatzCent(alterJ);
  const flaeche = g.flaecheM2x100;
  const iibv = cents(roundHalfAwayFromZero((satz.satzCent * flaeche) / 100));
  const petersche = cents(
    roundHalfAwayFromZero(
      (pw('building.petersche.herstellung') * pw('building.petersche.faktor') * flaeche) /
        (100 * 100 * pw('building.petersche.jahre')),
    ),
  );
  return {
    zeilen,
    jahresbedarfCent: summe(zeilen),
    jahresbedarfGeCent: summe(zeilen.filter((z) => z.eigentum === 'GE')),
    iibvCent: iibv,
    peterscheCent: petersche,
    gebaeudeAlterJ: alterJ,
    plausibilitaet: [satz.parameter, 'building.petersche.herstellung', 'building.petersche.faktor'],
  };
}
