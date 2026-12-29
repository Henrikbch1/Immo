/**
 * Hausgeld und seine Übersetzung (02 §2.10): umlagefähige Betriebskosten, nicht umlagefähige Kosten (Verwaltung,
 * Reparaturen, Kontoführung) und Zuführung zur Rücklage. Die Positionen ergeben genau das Hausgeld, jede Position steht
 * genau einmal; die Rücklage ist nie umlagefähig. `hausgeld = Σ Positionen × MEA-Anteil` (Wirtschaftsplan der ganzen WEG).
 */
import type { Angebot } from '../angebote/typen.ts';
import { BETRKV_KATALOG } from '../betriebskosten/katalog.ts';
import type { KostenArt } from '../betriebskosten/typen.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { type StromName, strom, type Zufall } from '../kern/zufall.ts';
import type { ParameterId } from '../parameter/parameter.ts';
import { pw } from '../parameter/parameter.ts';
import type { EigentuemerId, NpcProfil, PlanPosition, Weg } from './typen.ts';

const EINS = 10_000;

export function hausgeldAufteilung(
  hausgeldCent: Cents,
): Record<'UMLAGEF' | 'NICHT_UMLAGEF' | 'RUECKLAGE', Cents> {
  const umlagef = roundHalfAwayFromZero((hausgeldCent * pw('weg.umlagequote')) / EINS);
  const ruecklage = roundHalfAwayFromZero((hausgeldCent * pw('weg.ruecklage.anteil')) / EINS);
  return {
    UMLAGEF: cents(umlagef),
    RUECKLAGE: cents(ruecklage),
    NICHT_UMLAGEF: cents(hausgeldCent - umlagef - ruecklage),
  };
}

/**
 * Womit du rechnest, solange kein Wirtschaftsplan gelesen ist: Richtwert je m² (`offers.hausgeld.jeM2`, GESCHÄTZT) mal Fläche, davon der
 * Teil, den der Eigentümer trägt (nicht umlagefähig plus Rücklage).
 */
export function hausgeldRichtwert(flaecheM2x100: number): { gesamtCent: Cents; eigenCent: Cents } {
  const gesamtCent = cents(roundHalfAwayFromZero((pw('offers.hausgeld.jeM2') * flaecheM2x100) / 100));
  const teile = hausgeldAufteilung(gesamtCent);
  return { gesamtCent, eigenCent: cents(teile.NICHT_UMLAGEF + teile.RUECKLAGE) };
}

/** Teilt `summe` im Verhältnis der Gewichte so auf, dass die Summe exakt bleibt (größter Rest zuerst, Reihenfolge stabil). */
export function teileAuf(summe: number, gewichte: readonly number[]): number[] {
  const gesamt = gewichte.reduce((a, b) => a + b, 0);
  if (gesamt <= 0) throw new RangeError('Gewichte müssen positiv sein');
  const roh = gewichte.map((g) => (summe * g) / gesamt);
  const teile = roh.map((r) => Math.floor(r));
  let rest = summe - teile.reduce((a, b) => a + b, 0);
  const reihe = roh
    .map((r, i) => ({ i, rest: r - Math.floor(r) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of reihe) {
    if (rest <= 0) break;
    teile[i] = (teile[i] as number) + 1;
    rest -= 1;
  }
  return teile;
}

/** Umlagefähige Positionen des Wirtschaftsplans mit ihrem Gewicht am umlagefähigen Teil (bp). */
export function umlagefGewichte(): Array<[KostenArt, number]> {
  const heiz = pw('opex.heizkosten.anteil');
  const warm = roundHalfAwayFromZero((heiz * pw('weg.plan.warmwasser')) / EINS);
  const p = (art: string) => pw(`weg.plan.umlagef.${art}` as ParameterId);
  return [
    ['HEIZUNG', heiz - warm],
    ['WARMWASSER', warm],
    ['WASSER', p('WASSER')],
    ['ENTWAESSERUNG', p('ENTWAESSERUNG')],
    ['MUELL', p('MUELL')],
    ['REINIGUNG', p('REINIGUNG')],
    ['GARTEN', p('GARTEN')],
    ['STROM', p('STROM')],
    ['VERSICHERUNG', p('VERSICHERUNG')],
    ['HAUSWART', p('HAUSWART')],
  ];
}

const NICHT_ARTEN: readonly KostenArt[] = ['VERWALTUNG', 'INSTANDHALTUNG', 'KONTOFUEHRUNG', 'VERSAMMLUNG'];

/** Hausgeld einer Wohnung in Positionen (Cent je Monat), Summe genau `hausgeldCent`. */
export function hausgeldPositionen(hausgeldCent: Cents): Array<{ art: KostenArt; cent: Cents }> {
  const t = hausgeldAufteilung(hausgeldCent);
  const umlagef = umlagefGewichte();
  const u = teileAuf(
    t.UMLAGEF,
    umlagef.map(([, g]) => g),
  );
  const n = teileAuf(
    t.NICHT_UMLAGEF,
    NICHT_ARTEN.map((a) => pw(`weg.plan.nicht.${a}` as ParameterId)),
  );
  return [
    ...umlagef.map(([art], i) => ({ art, cent: cents(u[i] as number) })),
    ...NICHT_ARTEN.map((art, i) => ({ art, cent: cents(n[i] as number) })),
    { art: 'RUECKLAGE' as KostenArt, cent: t.RUECKLAGE },
  ];
}

/** Id der WEG zum Objekt (eine WEG je ETW-Objekt). */
export function wegIdFuer(objektId: string): string {
  return `W-${objektId}`;
}

type Rng = (strom: StromName, ...schluessel: (string | number)[]) => Zufall;

/**
 * Erzeugt die WEG zu einem Objekt deterministisch aus dem Seed: Miteigentümer mit Anteilen und Profil, Versammlungsquartal,
 * Wirtschaftsplan aus dem Hausgeld der Wohnung (Summe × MEA ergibt genau das Hausgeld) und Rücklage mit Soll.
 * `schluessel`: Angebot, aus dem das Objekt kommt (`wegVorKauf`). Ohne Angabe (Erbe) ist es das Objekt.
 */
export function wegErzeugen(objektId: string, hausgeldCent: Cents, rng: Rng, schluessel = objektId): Weg {
  const z = rng('WEG', 'erzeugen', schluessel);
  const nNpc = z.ganz(pw('weg.miteigentuemer.min'), pw('weg.miteigentuemer.max'), 0);
  const gewichte = Array.from(
    { length: nNpc + 1 },
    (_, i) => pw('weg.mea.gewicht.min') + z.ganz(0, pw('weg.mea.gewicht.spanne'), 10 + i),
  );
  const mea = teileAuf(EINS, gewichte);
  const einheiten = mea.map((m, i) => ({
    eigentuemer: i === 0 ? 'SPIELER' : `N${i}`,
    meaBp: bp(m),
  }));
  const profile: Record<EigentuemerId, NpcProfil> = {};
  const alle: NpcProfil[] = ['SPARSAM', 'NEUTRAL', 'SANIERUNGSFREUDIG'];
  for (let i = 1; i <= nNpc; i++) profile[`N${i}`] = alle[z.ganz(0, 2, 100 + i)] as NpcProfil;
  const meaSpieler = mea[0] as number;
  const positionen = hausgeldPositionen(hausgeldCent);
  const wirtschaftsplan: PlanPosition[] = positionen.map((p) => ({
    id: p.art,
    art: p.art,
    gesamtMonatCent: cents(roundHalfAwayFromZero((p.cent * EINS) / meaSpieler)),
  }));
  const ruecklageMonat = wirtschaftsplan.find((p) => p.art === 'RUECKLAGE')?.gesamtMonatCent ?? 0;
  const soll = ruecklageMonat * 12 * pw('weg.ruecklage.sollJahre');
  const streuung = z.ganz(-pw('weg.ruecklage.streuung'), pw('weg.ruecklage.streuung'), 200);
  const start = roundHalfAwayFromZero((soll * pw('weg.ruecklage.start') * (EINS + streuung)) / (EINS * EINS));
  return {
    id: wegIdFuer(objektId),
    objektId,
    einheiten,
    ruecklageCent: cents(start),
    ruecklageSollCent: cents(soll),
    wirtschaftsplan,
    beschluesse: [],
    npcProfile: profile,
    versammlungQuartal: z.ganz(1, 4, 300) as 1 | 2 | 3 | 4,
    abrechnungen: {},
  };
}

/**
 * Gemeinschaft eines Angebots im Monat `monat`, wie sie auch nach dem Kauf dasteht (Z25): Protokoll und Wirtschaftsplan vor dem Kauf
 * nennen dieselben Zahlen wie später der Bestand. Schlüssel ist das Angebot, die Rücklage wächst seit dem Einstellen um die
 * Zuführung. Liest `wahr`; nach außen darf nur, was in den Unterlagen steht (INV-09).
 */
export function wegVorKauf(
  a: Pick<Angebot, 'id' | 'eingestellt' | 'wahr'>,
  seed: string,
  monat: MonthIndex,
  objektId: string = a.id,
): Weg {
  const weg = wegErzeugen(objektId, a.wahr.hausgeldCent, (name, ...k) => strom(seed, name, ...k), a.id);
  const monate = Math.max(0, monat - a.eingestellt);
  return { ...weg, ruecklageCent: cents(weg.ruecklageCent + monate * ruecklageZufuehrungMonat(weg)) };
}

export interface HausgeldPosition {
  position: PlanPosition;
  anteilCent: Cents;
}

/** Hausgeld einer Einheit je Monat: jede Position des Wirtschaftsplans mal MEA. `hausgeld = Σ Positionen × MEA`. */
export function hausgeld(weg: Weg, eigentuemer: EigentuemerId = 'SPIELER'): HausgeldPosition[] {
  const e = weg.einheiten.find((x) => x.eigentuemer === eigentuemer);
  if (!e) throw new RangeError(`Eigentümer unbekannt: ${eigentuemer}`);
  return weg.wirtschaftsplan.map((p) => ({
    position: p,
    anteilCent: cents(roundHalfAwayFromZero((p.gesamtMonatCent * e.meaBp) / EINS)),
  }));
}

export function hausgeldSumme(weg: Weg, eigentuemer: EigentuemerId = 'SPIELER'): Cents {
  return cents(hausgeld(weg, eigentuemer).reduce((a, h) => a + h.anteilCent, 0));
}

/** Gewicht einer Stimme (MEA oder Köpfe, `weg.stimmrecht`) in bp der Gesamtstimmen. */
export function stimmGewichtBp(weg: Weg, eigentuemer: EigentuemerId): Bp {
  const e = weg.einheiten.find((x) => x.eigentuemer === eigentuemer);
  if (!e) throw new RangeError(`Eigentümer unbekannt: ${eigentuemer}`);
  return bp(pw('weg.stimmrecht') === 1 ? e.meaBp : roundHalfAwayFromZero(EINS / weg.einheiten.length));
}

/** Monatliche Zuführung zur Rücklage der ganzen WEG. */
export function ruecklageZufuehrungMonat(weg: Weg): Cents {
  return weg.wirtschaftsplan.find((p) => p.art === 'RUECKLAGE')?.gesamtMonatCent ?? cents(0);
}

/** Anteil des Spielers an der Rücklage (MEA) in Cent. */
export function ruecklageAnteilCent(weg: Weg, eigentuemer: EigentuemerId = 'SPIELER'): Cents {
  const e = weg.einheiten.find((x) => x.eigentuemer === eigentuemer);
  return cents(roundHalfAwayFromZero((weg.ruecklageCent * (e?.meaBp ?? 0)) / EINS));
}

export function wegVonObjekt(s: { weg: Record<string, Weg> }, objektId: string): Weg | undefined {
  const id = wegIdFuer(objektId);
  return Object.hasOwn(s.weg, id) ? s.weg[id] : undefined;
}

export type UebersetzungsGrund = string;

/** Hausgeld-Übersetzer (02 §2.10): geht die Position in die Prüfkette der Nebenkostenabrechnung oder bleibt sie beim Eigentümer? */
export function uebersetze(pos: Pick<PlanPosition, 'art'>): {
  ziel: 'PRUEFKETTE' | 'EIGENTUEMER';
  grund: UebersetzungsGrund;
} {
  const k = BETRKV_KATALOG[pos.art];
  return { ziel: k.umlagefaehig ? 'PRUEFKETTE' : 'EIGENTUEMER', grund: k.grund };
}

export function istUmlagefaehig(art: KostenArt): boolean {
  return BETRKV_KATALOG[art].umlagefaehig;
}
