/**
 * Objekt-Detail (02 §1.8, 03 S-21): Marktwert als Band, Restschuld, Beleihung, Cashflow nach Finanzierung (Ist aus dem
 * Hauptbuch), Bruttomietrendite auf den Kaufpreis, Einheiten und Statuszeilen. Liest nur Spielstand und Welt; der
 * wahre Wert des Angebots bleibt verdeckt (INV-09): ausgegeben wird nur ein Band um den Modellwert (`bewertung.modellband`).
 */
import { mitHeutigerMarktmiete } from '../angebote/marktmiete.ts';
import { type DarlehenSicht, darlehenSicht } from '../bank/antrag.ts';
import { objektArt } from '../bestand/select.ts';
import { einstandCent, type Objektart } from '../bestand/typen.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import type { BuchungsArt } from '../buch/arten.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { wahrheitNachWissen } from '../maengel/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { stufeVon } from '../vermietung/eskalation.ts';
import { einheitIds, mietgrenze } from '../vermietung/select.ts';
import type {
  Einheit,
  EinheitStatus,
  EskalationsStufe,
  Mietgrenze,
  Mietvertrag,
} from '../vermietung/typen.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';

const EINS = 10_000;

export interface MarktwertBand {
  vonCent: Cents;
  bisCent: Cents;
  /** Monat der Bewertung (Stand der Regionsdaten). */
  stand: MonthIndex;
  /** MODELL: Band um den Modellwert; KAUFPREIS: Angebot nicht mehr vorhanden, Kaufpreis als Ersatz. */
  quelle: 'MODELL' | 'KAUFPREIS';
}

export interface EinheitZeile {
  id: string;
  objektId: string;
  /** Vertragsart des laufenden Mietvertrags. */
  art: Mietvertrag['art'] | null;
  mvId: string | null;
  flaecheM2x100: number;
  status: EinheitStatus;
  /** Bewerber auf das Inserat (nur sinnvoll bei INSERIERT oder AUSWAHL). */
  bewerber: number;
  mieter?: { haushalt: 'SINGLE' | 'PAAR' | 'FAMILIE'; beruf: string };
  kaltmieteCent: Cents | null;
  /** Kaltmiete je m² in Cent, auf Cent gerundet (Anzeigegröße). */
  jeM2Cent: Cents | null;
  grenze: Mietgrenze;
  zahlung: Mietvertrag['unter'] | null;
  /** Eskalationsstufe bei Zahlungsverzug (Z9). */
  stufe: EskalationsStufe | null;
  rueckstandCent: Cents;
  beginn?: MonthIndex;
  /** Kündigung läuft: wer und bis wann (Auszug oder Entscheidung). */
  kuendigung?: { durch: 'MIETER' | 'EIGENTUEMER'; auszug: MonthIndex };
}

export interface ObjektDetail {
  objektId: string;
  regionId: string;
  /** Wohnung (`ETW`, mit WEG) oder Mehrfamilienhaus (`MFH`, Alleineigentum). */
  art: Objektart;
  /** Kaufpreis; bei einer geerbten Wohnung der Preis des Erblassers. */
  kaufpreisCent: Cents;
  /** Geerbt statt gekauft: wann der Erblasser gekauft hat und der Wert, mit dem das Objekt zu dir kam. */
  erbe?: { anschaffung: MonthIndex; wertCent: Cents };
  marktwert: MarktwertBand;
  restschuldCent: Cents;
  /** Restschuld zur Mitte des Marktwertbands; `null` ohne Marktwert. */
  beleihungBp: Bp | null;
  /** Ist des letzten abgeschlossenen Monats: Mieten, Hausgeld, Zinsen und Tilgung dieses Objekts. */
  cashflowIst: {
    monat: MonthIndex;
    /** Das Objekt kam erst danach in den Bestand und hat noch keine Buchung: 0 ist dann kein Ergebnis. */
    offen: boolean;
    nachFinanzierungCent: number;
    /** Aufteilung für den Wasserfall (Vorzeichen wie im Hauptbuch). */
    mietenCent: number;
    hausgeldCent: number;
    zinsenCent: number;
    tilgungCent: number;
  };
  /** Kaltmieten laut Verträgen mal zwölf, geteilt durch den Kaufpreis (Ist). */
  bruttorenditeBp: Bp;
  einheiten: EinheitZeile[];
  darlehen: DarlehenSicht[];
  /** Zählung je Status für die Statuszeilen im Kopf. */
  status: Record<EinheitStatus, number>;
  /** Kosten je Monat, solange Einheiten leer stehen: laufende Kosten laut Hausgeld plus entgangene Miete. */
  leerstand: {
    einheiten: number;
    kostenJeMonatCent: Cents;
    entgangeneMieteCent: Cents;
    laufendeKostenCent: Cents;
  } | null;
}

const FINANZ_ARTEN: ReadonlySet<BuchungsArt> = new Set<BuchungsArt>([
  'MIETE_KALT',
  'BK_VORAUSZAHLUNG',
  'HAUSGELD_UMLAGEF',
  'HAUSGELD_NICHT_UMLAGEF',
  'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
  'HAUSGELD_SPITZE',
  'GRUNDSTEUER',
  'SONDERUMLAGE',
  'NKA_SALDO',
  // Hauspolice, eigene Policen und Verwaltung gehören zu den laufenden Kosten, wie im Portfolio (B-17).
  'VERSICHERUNG_PRAEMIE',
  'VERWALTER_HONORAR',
  'ZINS_DARLEHEN',
  'TILGUNG',
]);
const HAUSGELD_ARTEN: ReadonlySet<BuchungsArt> = new Set<BuchungsArt>([
  'HAUSGELD_UMLAGEF',
  'HAUSGELD_NICHT_UMLAGEF',
  'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
  'HAUSGELD_SPITZE',
  'GRUNDSTEUER',
  'SONDERUMLAGE',
  'VERSICHERUNG_PRAEMIE',
  'VERWALTER_HONORAR',
]);

/** Monatlich wiederkehrendes Hausgeld; Spitze, Grundsteuer (vierteljährlich) und Sonderumlage sind einmalig im Monat. */
const LAUFEND_ARTEN: ReadonlySet<BuchungsArt> = new Set<BuchungsArt>([
  'HAUSGELD_UMLAGEF',
  'HAUSGELD_NICHT_UMLAGEF',
  'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
]);

export function marktwertBand(s: Spielstand, welt: Welt, objektId: string): MarktwertBand {
  const o = s.objekte[objektId];
  if (!o) throw new RangeError(`Objekt unbekannt: ${objektId}`);
  const a = s.angebote[o.angebotId];
  const region = s.regionen[o.regionId];
  const band = pw('bewertung.modellband');
  if (!a || !region) {
    const mitte = o.kaufpreisCent;
    return {
      vonCent: cents(roundHalfAwayFromZero((mitte * (EINS - band)) / EINS)),
      bisCent: cents(roundHalfAwayFromZero((mitte * (EINS + band)) / EINS)),
      stand: o.nlw,
      quelle: 'KAUFPREIS',
    };
  }
  // Nur Mängel, die du kennst (02 §1.9): Der Marktwert im Bestand darf keinen verdeckten verraten (ZF).
  const statisch = regionStatisch(welt, o.regionId);
  const wahr = mitHeutigerMarktmiete(statisch, region, wahrheitNachWissen(o, a.wahr));
  const mitte = wertKern(statisch, region, wahr);
  return {
    vonCent: cents(roundHalfAwayFromZero((mitte * (EINS - band)) / EINS)),
    bisCent: cents(roundHalfAwayFromZero((mitte * (EINS + band)) / EINS)),
    stand: s.uhr.monat,
    quelle: 'MODELL',
  };
}

/** Zeile der Einheitentabelle (S-21, S-39): Status, Mieter, Miete, Grenze und Zahlung, ohne verdeckte Merkmale. */
export function einheitZeile(s: Spielstand, welt: Welt, e: Einheit): EinheitZeile {
  const mv = e.mvId ? s.mietvertraege[e.mvId] : undefined;
  const mieter = mv ? s.mieter[mv.mieterId] : undefined;
  const kalt = mv?.kaltmieteCent ?? null;
  return {
    id: e.id,
    objektId: e.objektId,
    art: mv?.art ?? null,
    mvId: mv?.id ?? null,
    flaecheM2x100: e.flaecheM2x100,
    status: e.status,
    bewerber: e.bewerberIds.length,
    ...(mieter ? { mieter: { haushalt: mieter.sichtbar.haushalt, beruf: mieter.sichtbar.beruf } } : {}),
    kaltmieteCent: kalt,
    jeM2Cent: kalt !== null ? cents(roundHalfAwayFromZero((kalt * 100) / e.flaecheM2x100)) : null,
    grenze: mietgrenze(s, welt, e.id),
    zahlung: mv ? mv.unter : null,
    stufe: mv ? stufeVon(mv) : null,
    ...(mv?.kuendigung ? { kuendigung: mv.kuendigung } : {}),
    rueckstandCent: mv?.rueckstandCent ?? cents(0),
    ...(mv ? { beginn: mv.beginn } : {}),
  };
}

/** Laufende Nummer der Objekt-Id (`O12` → 12); ohne Nummer ans Ende. */
function objektNr(id: string): number {
  const n = Number(id.replace(/^\D+/, ''));
  return Number.isSafeInteger(n) ? n : Number.MAX_SAFE_INTEGER;
}

/** Alle Einheiten des Bestands als Zeilen, nach Objekt und Einheit sortiert (S-39). */
export function einheitenZeilen(s: Spielstand, welt: Welt): EinheitZeile[] {
  return einheitIds(s)
    .map((id) => s.einheiten[id] as Einheit)
    .sort(
      (a, b) =>
        objektNr(a.objektId) - objektNr(b.objektId) ||
        (a.objektId < b.objektId ? -1 : a.objektId > b.objektId ? 1 : 0),
    )
    .map((e) => einheitZeile(s, welt, e));
}

/** Sicht auf ein Objekt des Bestands. Wirft bei unbekannter Id. */
export function objektDetail(s: Spielstand, welt: Welt, objektId: string): ObjektDetail {
  const o = s.objekte[objektId];
  if (!o) throw new RangeError(`Objekt unbekannt: ${objektId}`);
  const marktwert = marktwertBand(s, welt, objektId);
  const darlehen = o.darlehenIds
    .filter((id) => Object.hasOwn(s.darlehen, id))
    .map((id) => darlehenSicht(s, id));
  const restschuldCent = darlehen.reduce((a, d) => a + d.restschuldCent, 0);
  const mitte = (marktwert.vonCent + marktwert.bisCent) / 2;
  const einheiten = einheitIds(s).flatMap((id) => {
    const e = s.einheiten[id];
    return e && e.objektId === objektId ? [e] : [];
  });
  const zeilen = einheiten.map((e) => einheitZeile(s, welt, e));

  const status: Record<EinheitStatus, number> = {
    LEER_HERRICHTUNG: 0,
    SELBST: 0,
    INSERIERT: 0,
    AUSWAHL: 0,
    VERTRAG: 0,
    AKTIV: 0,
    KUENDIGUNG: 0,
    RAEUMUNG: 0,
    AUSZUG: 0,
  };
  for (const e of einheiten) status[e.status] += 1;

  const monat = (s.uhr.monat - 1) as MonthIndex;
  let nachFinanzierung = 0;
  let laufend = 0;
  const teile = { mieten: 0, hausgeld: 0, zinsen: 0, tilgung: 0 };
  for (const b of s.journal) {
    if (b.monat !== monat || !FINANZ_ARTEN.has(b.art)) continue;
    const gehoert =
      b.objektId === objektId || (b.darlehenId !== undefined && o.darlehenIds.includes(b.darlehenId));
    if (!gehoert) continue;
    nachFinanzierung += b.betragCent;
    if (HAUSGELD_ARTEN.has(b.art)) {
      if (LAUFEND_ARTEN.has(b.art)) laufend += -b.betragCent;
      teile.hausgeld += b.betragCent;
    } else if (b.art === 'ZINS_DARLEHEN') teile.zinsen += b.betragCent;
    else if (b.art === 'TILGUNG') teile.tilgung += b.betragCent;
    else teile.mieten += b.betragCent;
  }

  const mieteJahr = [...Object.values(s.mietvertraege)]
    .filter(
      (mv) =>
        // Beendete Verträge zählen nicht: Nach einer Neuvermietung stünde die Miete sonst doppelt in der Rendite.
        einheiten.some((e) => e.id === mv.einheitId) && mv.beginn <= s.uhr.monat && mv.ende === undefined,
    )
    .reduce((a, mv) => a + mv.kaltmieteCent * 12, 0);

  // Wo du selbst wohnst, steht nichts leer (Z29).
  const leer = zeilen.filter((z) => z.status !== 'AKTIV' && z.status !== 'VERTRAG' && z.status !== 'SELBST');
  const entgangen = leer.reduce(
    (a, z) =>
      a + (einheiten.find((e) => e.id === z.id)?.inserat?.kaltmieteCent ?? z.grenze.vergleichsmieteCent),
    0,
  );
  const leerstand =
    leer.length > 0
      ? {
          einheiten: leer.length,
          kostenJeMonatCent: cents(entgangen + laufend),
          entgangeneMieteCent: cents(entgangen),
          laufendeKostenCent: cents(laufend),
        }
      : null;

  return {
    objektId,
    regionId: o.regionId,
    art: objektArt(o),
    kaufpreisCent: o.kaufpreisCent,
    ...(o.erbe ? { erbe: o.erbe } : {}),
    marktwert,
    restschuldCent: cents(restschuldCent),
    beleihungBp: mitte > 0 ? bp(roundHalfAwayFromZero((restschuldCent * EINS) / mitte)) : null,
    cashflowIst: {
      monat,
      offen:
        monat < o.nlw &&
        teile.mieten === 0 &&
        teile.hausgeld === 0 &&
        teile.zinsen === 0 &&
        teile.tilgung === 0,
      nachFinanzierungCent: nachFinanzierung,
      mietenCent: teile.mieten,
      hausgeldCent: teile.hausgeld,
      zinsenCent: teile.zinsen,
      tilgungCent: teile.tilgung,
    },
    bruttorenditeBp: bp(
      einstandCent(o) > 0 ? roundHalfAwayFromZero((mieteJahr * EINS) / einstandCent(o)) : 0,
    ),
    einheiten: zeilen,
    darlehen,
    status,
    leerstand,
  };
}

/** Ids der Objekte im Bestand, sortiert. */
export function objektIds(s: Pick<Spielstand, 'objekte'>): string[] {
  return Object.keys(s.objekte).sort();
}
