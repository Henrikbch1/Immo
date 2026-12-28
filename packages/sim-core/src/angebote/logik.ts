/**
 * Angebotsgenerator ETW (02 §2.3): neue Angebote je Region und Monat, Verfall und Wegkauf.
 * Reine Funktionen; gerundet wird nur auf gespeicherte Werte (Cent, m² × 100, bp).
 *
 * Zufallsströme (02 §1.6) mit Schlüsseln, damit die Wahrheit nie davon abhängt, ob oder was geprüft wird:
 *   OFFERS      (monat, region)          Anzahl N ~ Poisson(λ), nur über `expDet`
 *   OFFERS      (angebotId)              Kanal, Motiv, Aufschlag;  (angebotId, 'senkung', stufe) Preissenkung
 *   OFFER_TRUTH (angebotId, merkmal)     je Merkmal ein eigener Schlüssel (Fläche, Mikrolage, Baujahr, Mängel …)
 *   EXPOSE      (angebotId)              Schönung
 *   COMPETITION (monat, angebotId)       Wegkauf
 *   NETZWERK    siehe `netzwerk/engine.ts`: Hinweise von Kontakten nutzen denselben Generator mit eigener Id
 *
 * Vereinfachungen v1: alle Angebote vermietet; eine Baujahr- und Zustandsverteilung für alle Regionen (Archetypen
 * 09 §7 folgen); Off-Market im offenen Markt als fester Anteil, zusätzliche Hinweise über Kontakte (02 §2.7); Konkurrenz ohne Interessentenzahl.
 */

import {
  BAUJAHRKLASSEN,
  type Baujahrklasse,
  type BewertungParameter,
  bewertungParameter,
} from '../bewertung/parameter.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import { hausAufteilung } from '../grundriss/aufteilung.ts';
import { mitNeuemPreis } from '../inserate/logik.ts';
import { expDet } from '../kern/detmath.ts';
import { bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { StromName, Zufall } from '../kern/zufall.ts';
import { wahrheitSichtbar } from '../maengel/select.ts';
import { pw } from '../parameter/parameter.ts';
import { normalZahl } from '../region/logik.ts';
import type { RegionZustand } from '../region/typen.ts';
import { kenntBaulasten, type RegionStatisch, type Welt } from '../welt/typen.ts';
import { type AngebotParameter, angebotParameter, GEWERK_BAUTEILE } from './parameter.ts';
import {
  type Angebot,
  type AngebotExpose,
  type AngebotsKanal,
  type AngebotWahrheit,
  type EinheitWahrheit,
  type ExposeBaustein,
  type ExposeEinheit,
  MANGEL_CODES,
  type Mangel,
  type MangelCode,
  type VerkaeuferMotiv,
  type Zustand,
} from './typen.ts';

const EINS = 10_000;
const M2X100 = 100;

export type Ziehung = (strom: StromName, ...schluessel: (string | number)[]) => Zufall;

/** Eingabe des Generators für eine Region und einen Monat. */
export interface Erzeugung {
  monat: MonthIndex;
  statisch: RegionStatisch;
  region: RegionZustand;
  rng: Ziehung;
  /** Höchstens so viele neue Angebote (freie Plätze bis `offers.max_aktiv`); Vorgabe: `offers.max_aktiv`. */
  frei?: number;
  p?: AngebotParameter;
  pb?: BewertungParameter;
}

export function angebotsId(regionId: string, monat: MonthIndex, n: number): string {
  return `A-${regionId}-${monat}-${n}`;
}

/**
 * Poisson-verteilte Anzahl (Knuth: Produkt von Gleichverteilten bis unter e^−λ), e^−λ über `expDet`.
 * Die k-te Ziehung ist `wurf.zahl(k)`; höchstens `grenze` (mehr Plätze gibt es ohnehin nicht).
 */
export function poisson(lambda: number, wurf: Zufall, grenze: number): number {
  if (!(lambda > 0) || grenze <= 0) return 0;
  const schwelle = expDet(-lambda);
  let n = 0;
  let produkt = wurf.zahl(0);
  while (produkt > schwelle && n < grenze) {
    n++;
    produkt *= wurf.zahl(n);
  }
  return n;
}

/** λ der Region: Grundrate der Lageklasse × (1 + Angebotsdruck) ÷ (1 + Referenzdruck). */
export function lambdaFuer(statisch: RegionStatisch, region: RegionZustand, p: AngebotParameter): number {
  return (p.lambda[statisch.lageklasse] * (EINS + region.angebotsdruckBp)) / (EINS + p.druckRefBp);
}

/** Wahl nach Anteilen (Summe 10 000) in der Reihenfolge der Schlüssel; Rest fällt auf den letzten. */
function wahl<K extends string>(schluessel: readonly K[], anteileBp: Record<K, number>, u: number): K {
  let summe = 0;
  for (const k of schluessel) {
    summe += anteileBp[k];
    if (u * EINS < summe) return k;
  }
  return schluessel[schluessel.length - 1] as K;
}

function begrenze(x: number, min: number, max: number): number {
  return Math.min(Math.max(x, min), max);
}

/** ± Streuung: Faktor (10 000 + s × (2u − 1)) ÷ 10 000. */
function streue(betrag: number, streuungBp: number, u: number): number {
  return (betrag * (EINS + streuungBp * (2 * u - 1))) / EINS;
}

function baujahrSpanne(k: Baujahrklasse, p: AngebotParameter, pb: BewertungParameter): [number, number] {
  if (k === 'ALTBAU') return [p.baujahrMin, pb.grenzeNachkrieg - 1];
  if (k === 'NACHKRIEG') return [pb.grenzeNachkrieg, pb.grenzeModern - 1];
  if (k === 'MODERN') return [pb.grenzeModern, pb.grenzeJung - 1];
  return [pb.grenzeJung, p.baujahrMax];
}

/** Bauteile der Gemeinschaft, die eine Sonderumlage auslösen (ZF). Das Gewerk trifft nur, was dir gehört (`GEWERK_BAUTEILE`). */
const UMLAGE_BAUTEILE = ['DACH', 'FASSADE', 'FENSTER', 'LEITUNGEN'] as const;

function mangelBauteil(code: MangelCode, wurf: Zufall, p: AngebotParameter): BauteilTyp | undefined {
  if (code === 'GEWERK') return wahl(GEWERK_BAUTEILE.ETW, p.gewerkEtwBp, wurf.zahl(0));
  if (code === 'SONDERUMLAGE') return UMLAGE_BAUTEILE[wurf.ganz(0, UMLAGE_BAUTEILE.length - 1)];
  return undefined;
}

const MOTIVE: readonly VerkaeuferMotiv[] = ['EILIG', 'NORMAL', 'FISHING', 'ERBE'];

/** Wahrheit eines Angebots (Strom OFFER_TRUTH, je Merkmal eigener Schlüssel). */
export function ziehWahrheit(
  id: string,
  statisch: RegionStatisch,
  region: RegionZustand,
  rng: Ziehung,
  p: AngebotParameter,
  pb: BewertungParameter,
): AngebotWahrheit {
  const r = (merkmal: string) => rng('OFFER_TRUTH', id, merkmal);
  const flaecheM2x100 = begrenze(
    roundHalfAwayFromZero(p.flaecheMittel + p.flaecheStreuung * normalZahl(r('flaeche'))),
    p.flaecheMin,
    p.flaecheMax,
  );
  const flaecheM2 = flaecheM2x100 / M2X100;
  const mikrolageBp = begrenze(
    roundHalfAwayFromZero(EINS + p.mikroStreuungBp * normalZahl(r('mikrolage'))),
    p.mikroMinBp,
    p.mikroMaxBp,
  );
  const wBaujahr = r('baujahr');
  const bjk = wahl(BAUJAHRKLASSEN, p.baujahrAnteilBp, wBaujahr.zahl(0));
  const [von, bis] = baujahrSpanne(bjk, p, pb);
  const baujahr = wBaujahr.ganz(von, bis, 1);
  const uZustand = r('zustand').zahl(0) * EINS;
  const zustand: Zustand =
    uZustand < p.zustandGutBp[bjk]
      ? 'GUT'
      : uZustand < p.zustandGutBp[bjk] + p.zustandSchlechtBp[bjk]
        ? 'SCHLECHT'
        : 'MITTEL';
  const mieteJeM2 = (statisch.mieteCentJeM2.wert * region.mietIdx) / EINS;
  // Mikrolage wirkt auf die Miete nur anteilig (gute Lage: niedrigere Rendite).
  const mikroMieteBp = EINS + ((mikrolageBp - EINS) * p.mikroMieteBp) / EINS;
  const marktmieteCent = cents(
    roundHalfAwayFromZero((mieteJeM2 * flaecheM2 * mikroMieteBp * p.zustandMieteBp[zustand]) / (EINS * EINS)),
  );
  const unterschreitungBp = r('miete').ganz(p.unterschreitungMinBp, EINS);
  const istMieteCent = cents(roundHalfAwayFromZero((marktmieteCent * unterschreitungBp) / EINS));
  const hausgeldCent = cents(
    roundHalfAwayFromZero(
      streue(p.hausgeldCentJeM2 * flaecheM2, p.hausgeldStreuungBp, r('hausgeld').zahl(0)),
    ),
  );
  const maengel: Mangel[] = [];
  for (const code of MANGEL_CODES) {
    if (code === 'BAULAST' && !kenntBaulasten(statisch.land)) continue;
    const w = r(`mangel.${code}`);
    const rateBp =
      (p.maengelRateBp[code] * p.maengelAlterBp[bjk] * p.maengelZustandBp[zustand]) / (EINS * EINS);
    if (w.zahl(0) * EINS < rateBp) {
      const kosten = streue(p.maengelKostenCentJeM2[code] * flaecheM2, p.maengelKostenStreuungBp, w.zahl(1));
      const bauteil = mangelBauteil(code, r(`mangel.${code}.bauteil`), p);
      maengel.push({
        code,
        kostenCent: cents(roundHalfAwayFromZero(kosten)),
        ...(bauteil ? { bauteil } : {}),
      });
    }
  }
  return {
    flaecheM2x100,
    istMieteCent,
    marktmieteCent,
    baujahr,
    zustand,
    maengel,
    hausgeldCent,
    mikrolageBp: bp(mikrolageBp),
  };
}

/**
 * Wahrheit eines Mehrfamilienhauses (Z14): Objektmerkmale (Mikrolage, Baujahr, Zustand, Mängel) wie bei einer ETW, dazu
 * 3 bis 8 Einheiten (Strom OFFER_TRUTH, Schlüssel je Einheit und Merkmal; Fläche je Stapel, `hausAufteilung`). Fläche, Ist- und Marktmiete im Kopf sind die
 * Summen der Einheiten; ein Mangel „Mietrückstand“ ist die Summe der Rückstände. Es gibt keine WEG, also keine
 * Sonderumlage. Die laufenden Kosten des Hauses (`hausgeldCent`) folgen der Gesamtfläche.
 */
export function ziehWahrheitMfh(
  id: string,
  statisch: RegionStatisch,
  region: RegionZustand,
  rng: Ziehung,
  p: AngebotParameter,
  pb: BewertungParameter,
): AngebotWahrheit {
  const basis = ziehWahrheit(id, statisch, region, rng, p, pb);
  const n = rng('OFFER_TRUTH', id, 'mfh.einheiten').ganz(p.mfhEinheitenMin, p.mfhEinheitenMax);
  const mieteJeM2 = (statisch.mieteCentJeM2.wert * region.mietIdx) / EINS;
  const mikroMieteBp = EINS + ((basis.mikrolageBp - EINS) * p.mikroMieteBp) / EINS;
  const einheiten: EinheitWahrheit[] = [];
  for (const { nr, stapel } of hausAufteilung(n)) {
    const r = (merkmal: string) => rng('OFFER_TRUTH', id, `mfh.${nr}.${merkmal}`);
    // Wohnungen übereinander sind gleich groß: ein Wurf je Stapel (ADR 0014).
    const flaecheM2x100 = begrenze(
      roundHalfAwayFromZero(
        p.flaecheMittel +
          p.flaecheStreuung * normalZahl(rng('OFFER_TRUTH', id, `mfh.stapel.${stapel}.flaeche`)),
      ),
      p.flaecheMin,
      p.flaecheMax,
    );
    const marktmieteCent = cents(
      roundHalfAwayFromZero(
        (mieteJeM2 * (flaecheM2x100 / M2X100) * mikroMieteBp * p.zustandMieteBp[basis.zustand]) /
          (EINS * EINS),
      ),
    );
    const leer = r('leer').zahl(0) * EINS < p.mfhLeerstandBp;
    const unterschreitungBp = r('miete').ganz(p.unterschreitungMinBp, EINS);
    const istMieteCent = leer
      ? cents(0)
      : cents(roundHalfAwayFromZero((marktmieteCent * unterschreitungBp) / EINS));
    const w = r('rueckstand');
    const rueckstandCent =
      !leer && w.zahl(0) * EINS < p.mfhRueckstandBp
        ? cents(istMieteCent * w.ganz(1, p.mfhRueckstandMonateMax, 1))
        : cents(0);
    einheiten.push({ flaecheM2x100, istMieteCent, marktmieteCent, rueckstandCent });
  }
  const summe = (f: (e: EinheitWahrheit) => number) => einheiten.reduce((a, e) => a + f(e), 0);
  const flaecheM2x100 = summe((e) => e.flaecheM2x100);
  const rueckstand = summe((e) => e.rueckstandCent);
  // Mängel der Hülle (Feuchte, Gewerke, Baulast) wachsen mit der Fläche; Sonderumlage gibt es ohne WEG nicht.
  const faktor = flaecheM2x100 / basis.flaecheM2x100;
  const maengel: Mangel[] = basis.maengel
    .filter((m) => m.code !== 'SONDERUMLAGE' && m.code !== 'MIETRUECKSTAND')
    .map((m) => ({
      ...m,
      kostenCent: cents(roundHalfAwayFromZero(m.kostenCent * faktor)),
      // Das ganze Haus gehört dir: Hier kann das Gewerk auch Dach oder Fenster sein (ZR).
      ...(m.code === 'GEWERK'
        ? {
            bauteil: wahl(
              GEWERK_BAUTEILE.MFH,
              p.gewerkMfhBp,
              rng('OFFER_TRUTH', id, 'mfh.gewerk.bauteil').zahl(0),
            ),
          }
        : {}),
    }));
  if (rueckstand > 0) maengel.push({ code: 'MIETRUECKSTAND', kostenCent: cents(rueckstand) });
  const hausgeldCent = cents(
    roundHalfAwayFromZero(
      streue(
        p.hausgeldCentJeM2 * (flaecheM2x100 / M2X100),
        p.hausgeldStreuungBp,
        rng('OFFER_TRUTH', id, 'hausgeld').zahl(0),
      ),
    ),
  );
  return {
    ...basis,
    flaecheM2x100,
    istMieteCent: cents(summe((e) => e.istMieteCent)),
    marktmieteCent: cents(summe((e) => e.marktmieteCent)),
    maengel,
    hausgeldCent,
    einheiten,
  };
}

/** Verkäufer nennen glatte Beträge (ZP): ab `preisRundungAbCent` gröber, darunter feiner. */
function rundungsSchritt(cent: number, p: AngebotParameter): number {
  return cent >= p.preisRundungAbCent ? p.preisRundungGrossCent : p.preisRundungKleinCent;
}
export function rundePreis(cent: number, p: AngebotParameter): Cents {
  const schritt = rundungsSchritt(cent, p);
  return cents(Math.max(schritt, roundHalfAwayFromZero(cent / schritt) * schritt));
}

/** Exposé (Strom EXPOSE): bei Schönung Fläche und Miete um 0 … Höchstwert nach oben, Texte behaupten mehr. */
export function ziehExpose(
  id: string,
  kanal: AngebotsKanal,
  wahr: AngebotWahrheit,
  rng: Ziehung,
  p: AngebotParameter,
): AngebotExpose {
  const e = rng('EXPOSE', id);
  const geschoent = e.zahl(0) * EINS < p.schoenungAnteilBp[kanal];
  const dFlaeche = geschoent ? e.ganz(0, p.schoenungFlaecheMaxBp, 1) : 0;
  const dMiete = geschoent ? e.ganz(0, p.schoenungMieteMaxBp, 2) : 0;
  // Abrunden: die Grenzen aus den Parametern gelten exakt.
  const flaecheM2x100 = wahr.flaecheM2x100 + Math.floor((wahr.flaecheM2x100 * dFlaeche) / EINS);
  const istMieteCent = cents(wahr.istMieteCent + Math.floor((wahr.istMieteCent * dMiete) / EINS));
  const texte: ExposeBaustein[] = [];
  texte.push(
    geschoent || wahr.zustand === 'GUT'
      ? 'ZUSTAND_GEPFLEGT'
      : wahr.zustand === 'MITTEL'
        ? 'ZUSTAND_SOLIDE'
        : 'ZUSTAND_RENOVIERUNG',
  );
  if (geschoent || wahr.mikrolageBp >= EINS) texte.push('LAGE_BELIEBT');
  // Ein Mehrfamilienhaus ist keine Eigentümergemeinschaft: ohne Rücklage und Sonderumlage im Exposé.
  if (wahr.einheiten === undefined && (geschoent || !wahr.maengel.some((m) => m.code === 'SONDERUMLAGE'))) {
    texte.push('RUECKLAGE_SOLIDE');
  }
  if (geschoent || wahr.istMieteCent < wahr.marktmieteCent) texte.push('MIETE_STEIGERBAR');
  if (wahr.einheiten === undefined) {
    return { flaecheM2x100, istMieteCent, baujahr: wahr.baujahr, textBausteine: texte };
  }
  // MFH: jede Einheit wird gleich geschönt (Fläche und Miete der vermieteten Einheiten); Summen aus der Liste.
  const einheiten: ExposeEinheit[] = wahr.einheiten.map((x) => ({
    flaecheM2x100: x.flaecheM2x100 + Math.floor((x.flaecheM2x100 * dFlaeche) / EINS),
    istMieteCent: cents(x.istMieteCent + Math.floor((x.istMieteCent * dMiete) / EINS)),
  }));
  return {
    flaecheM2x100: einheiten.reduce((a, x) => a + x.flaecheM2x100, 0),
    istMieteCent: cents(einheiten.reduce((a, x) => a + x.istMieteCent, 0)),
    baujahr: wahr.baujahr,
    textBausteine: texte,
    einheiten,
  };
}

function erzeugeAngebot(
  id: string,
  ctx: Erzeugung,
  p: AngebotParameter,
  pb: BewertungParameter,
  /** Hinweis eines Kontakts (`netzwerk/`): immer ohne Inserat, nie ein Verkäufer, der nur den Markt testet. */
  kontaktId?: string,
): Angebot {
  const o = ctx.rng('OFFERS', id);
  const kanal: AngebotsKanal =
    kontaktId !== undefined || o.zahl(0) * EINS < p.offmarketBp
      ? 'OFFMARKET'
      : o.zahl(1) * EINS < p.maklerBp
        ? 'MAKLER'
        : 'PORTAL';
  const gezogen = wahl(MOTIVE, p.motivAnteilBp, o.zahl(2));
  const motiv = kontaktId !== undefined && gezogen === 'FISHING' ? 'NORMAL' : gezogen;
  const phase = ctx.region.phase;
  const aufschlagBp =
    o.ganz(p.aufschlagMinBp[phase], p.aufschlagMaxBp[phase], 3) +
    p.aufschlagMotivBp[motiv] +
    (kontaktId !== undefined ? pw('player.netzwerk.tipp.aufschlag') : 0);
  // Objektart aus eigenem Schlüssel: ETW-Angebote ohne MFH-Anteil bleiben bitgleich (Z14).
  const mfh = ctx.rng('OFFERS', id, 'objektart').zahl(0) * EINS < p.mfhAnteilBp;
  const wahr = mfh
    ? ziehWahrheitMfh(id, ctx.statisch, ctx.region, ctx.rng, p, pb)
    : ziehWahrheit(id, ctx.statisch, ctx.region, ctx.rng, p, pb);
  // Der Verkäufer nennt die Mängel nicht: Der Preis folgt dem Zustand, den er zeigt (ZF, 02 §2.3).
  const wert = wertKern(ctx.statisch, ctx.region, wahrheitSichtbar(wahr), pb);
  return {
    id,
    regionId: ctx.statisch.id,
    objektart: mfh ? 'MFH' : 'ETW',
    kanal,
    ...(kontaktId !== undefined ? { kontaktId } : {}),
    eingestellt: ctx.monat,
    preisCent: rundePreis((wert * (EINS + aufschlagBp)) / EINS, p),
    preisschritt: 0,
    wahr,
    expose: ziehExpose(id, kanal, wahr, ctx.rng, p),
    verkaeufer: { motiv, aufschlagBp: bp(aufschlagBp) },
    ...(kenntBaulasten(ctx.statisch.land) ? {} : { ohneBaulasten: true as const }),
    status: 'AKTIV',
  };
}

/** Neue Angebote einer Region in einem Monat: N ~ Poisson(λ), höchstens `frei`; Ids `A-<region>-<monat>-<n>`. */
export function erzeugeAngebote(ctx: Erzeugung): Angebot[] {
  const p = ctx.p ?? angebotParameter();
  const pb = ctx.pb ?? bewertungParameter();
  const frei = Math.max(0, Math.min(ctx.frei ?? p.maxAktiv, p.maxAktiv));
  const n = poisson(
    lambdaFuer(ctx.statisch, ctx.region, p),
    ctx.rng('OFFERS', ctx.monat, ctx.statisch.id),
    frei,
  );
  const neu: Angebot[] = [];
  for (let i = 1; i <= n; i++)
    neu.push(erzeugeAngebot(angebotsId(ctx.statisch.id, ctx.monat, i), ctx, p, pb));
  return neu;
}

/** Hinweise von Kontakten zählen ab dieser Nummer, damit sie nie auf die Id eines Marktangebots fallen (Technik, kein Fachwert). */
const KONTAKT_NUMMER_AB = 901;

/** Nächste freie Angebots-Id für einen Hinweis in Region und Monat. */
export function freieKontaktNummer(
  regionId: string,
  monat: MonthIndex,
  vergeben: (id: string) => boolean,
): string {
  let n = KONTAKT_NUMMER_AB;
  while (vergeben(angebotsId(regionId, monat, n))) n++;
  return angebotsId(regionId, monat, n);
}

/**
 * Ein Angebot ohne Inserat über einen Kontakt: derselbe Generator wie der Markt, Würfe an der eigenen Id. Es zählt nicht zu
 * `offers.max_aktiv`, damit der Markt genau so viele Angebote bringt wie ohne Netzwerk.
 */
export function erzeugeKontaktAngebot(id: string, kontaktId: string, ctx: Erzeugung): Angebot {
  return erzeugeAngebot(id, ctx, ctx.p ?? angebotParameter(), ctx.pb ?? bewertungParameter(), kontaktId);
}

/** Wegkauf-Rate je Monat (bp): Grundrate Kanal × Phase × (1 − e × Überpreis), im Band [min, max]. */
export function wegkaufRateBp(
  a: Angebot,
  wertCent: Cents,
  region: RegionZustand,
  p: AngebotParameter,
): number {
  if (!(wertCent > 0)) return p.wegkaufMinBp;
  const ueberpreis = a.preisCent / wertCent - 1;
  const preisFaktor = Math.max(0, 1 - (p.wegkaufElastizitaetBp / EINS) * ueberpreis);
  const rate = (p.wegkaufBasisBp[a.kanal] * p.wegkaufPhaseBp[region.phase] * preisFaktor) / EINS;
  return begrenze(rate, p.wegkaufMinBp, p.wegkaufMaxBp);
}

/** Ein Monat für ein aktives Angebot: erst Wegkauf (COMPETITION), dann Verfall (Preissenkung oder Rücknahme). */
export function marktSchritt(
  a: Angebot,
  statisch: RegionStatisch,
  region: RegionZustand,
  monat: MonthIndex,
  rng: Ziehung,
  p: AngebotParameter,
  pb: BewertungParameter,
  wegkaufFaktorBp = EINS,
): Angebot {
  if (a.status !== 'AKTIV') return a;
  const wert = wertKern(statisch, region, a.wahr, pb);
  // Verhandeln ändert die Wegkaufrate: zügig senkt sie, Dauerverhandeln erhöht sie (02 §2.4, §3.2, `akquise/verkaeufer.ts`).
  const rate = (wegkaufRateBp(a, wert, region, p) * wegkaufFaktorBp) / EINS;
  if (rng('COMPETITION', monat, a.id).zahl(0) * EINS < rate) {
    return { ...a, status: 'WEGGEKAUFT' };
  }
  const alter = monat - a.eingestellt;
  if (alter < p.verfallTau[region.phase] * (a.preisschritt + 1)) return a;
  if (a.preisschritt >= p.verfallStufen) return { ...a, status: 'ZURUECKGEZOGEN' };
  const senkungBp = rng('OFFERS', a.id, 'senkung', a.preisschritt).ganz(p.senkungMinBp, p.senkungMaxBp);
  const schritt = rundungsSchritt(a.preisCent, p);
  // Auch bei kleinen Preisen mindestens ein Rundungsschritt, sonst wäre es keine Senkung.
  const preisCent = cents(
    Math.min(
      rundePreis(a.preisCent - (a.preisCent * senkungBp) / EINS, p),
      a.preisCent > schritt ? a.preisCent - schritt : a.preisCent,
    ),
  );
  return { ...a, preisCent, preisschritt: a.preisschritt + 1, preise: mitNeuemPreis(a, monat, preisCent) };
}

/**
 * Ein Monat des Angebotsmarkts aller Regionen der Welt: Verfall und Wegkauf der aktiven Angebote, dann neue Angebote
 * bis `offers.max_aktiv` je Region. Nicht mehr aktive Angebote bleiben nur, wenn der Spieler Wissen dazu hat oder
 * sie gemerkt sind bzw. einen Kauf haben (`behalten`, Z7; sonst bricht S-16 und S-19), sonst wächst der Spielstand
 * unbegrenzt.
 */
export function angebotsMonat(
  bestand: Readonly<Record<string, Angebot>>,
  welt: Welt,
  regionen: Readonly<Record<string, RegionZustand>>,
  wissen: Readonly<Record<string, unknown>>,
  monat: MonthIndex,
  rng: Ziehung,
  p: AngebotParameter = angebotParameter(),
  pb: BewertungParameter = bewertungParameter(),
  behalten: ReadonlySet<string> = new Set(),
  /** Angebote beurkundeter Käufe: der Markt lässt sie unverändert (der Vertrag steht). */
  gesperrt: ReadonlySet<string> = new Set(),
  /** Angebote mit laufender Verhandlung: Faktor auf die Wegkaufrate in Basispunkten (`wegkaufFaktorBp`). */
  verhandelt: ReadonlyMap<string, number> = new Map(),
): Record<string, Angebot> {
  const statischJe = new Map(welt.regionen.map((r) => [r.id, r]));
  const neu: Record<string, Angebot> = {};
  const aktivJe: Record<string, number> = {};
  for (const id of Object.keys(bestand).sort()) {
    const alt = bestand[id] as Angebot;
    const statisch = statischJe.get(alt.regionId);
    const z = regionen[alt.regionId];
    const a =
      statisch && z && !gesperrt.has(id)
        ? marktSchritt(alt, statisch, z, monat, rng, p, pb, verhandelt.get(id) ?? EINS)
        : alt;
    if (a.status === 'AKTIV' && a.kontaktId === undefined)
      aktivJe[a.regionId] = (aktivJe[a.regionId] ?? 0) + 1;
    if (a.status === 'AKTIV' || wissen[id] !== undefined || behalten.has(id)) neu[id] = a;
  }
  for (const statisch of welt.regionen) {
    const region = regionen[statisch.id];
    if (!region) continue;
    const frei = p.maxAktiv - (aktivJe[statisch.id] ?? 0);
    for (const a of erzeugeAngebote({ monat, statisch, region, rng, frei, p, pb })) neu[a.id] = a;
  }
  return neu;
}

/**
 * Anfangsbestand: der Generator läuft `offers.start.vorlauf` Monate bis einschließlich `bisMonat` auf dem
 * gegebenen Regionszustand, damit der Markt beim Spielstart nicht leer ist. Dieselbe Funktion wie im Monatslauf.
 */
export function angeboteVorlauf(
  welt: Welt,
  regionen: Readonly<Record<string, RegionZustand>>,
  rng: Ziehung,
  bisMonat: MonthIndex,
  p: AngebotParameter = angebotParameter(),
  pb: BewertungParameter = bewertungParameter(),
): Record<string, Angebot> {
  let bestand: Record<string, Angebot> = {};
  for (let k = p.vorlaufMonate - 1; k >= 0; k--) {
    bestand = angebotsMonat(bestand, welt, regionen, {}, plusMonate(bisMonat, -k), rng, p, pb);
  }
  return bestand;
}
