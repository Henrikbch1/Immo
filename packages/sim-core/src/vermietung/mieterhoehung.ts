/**
 * Mieterhöhung (02 §2.8, 12 §1.4, Z9). Erst die Rechtsgrundlage, keine „Minimum-Formel“ über alle Arten: Vergleichsmiete
 * (§ 558), Index (§ 557b), Staffel (§ 557a); Modernisierung (§ 559) und Betriebskosten (§ 560) kommen später. Die Prüfung
 * ist reine Logik; der Assistent nutzt sie über `pruefeErhoehung`. Vereinfachte Spielregel, keine Rechtsberatung.
 * Zugang im Monat t: Wirksamkeit t+3 (§ 558) bzw. t+2 (Index). Der Versand ist vorgemerkt und geht mit dem Monatswechsel
 * raus (B06); die Zustimmung ist ein Wurf je (Vertrag, Monat), ohne Zustimmung entscheidet der Spieler über die Klage.
 */

import type { Draft } from 'immer';
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { pruefeProjektUmlage, umlagefaehigeProjekte } from '../gebaeude/umlageProjekt.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { vpiNiveau } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import { type RegelTreffer, regelFuerRegion } from '../regeln/index.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';
import type { SchrittKontext } from '../zeit/engine.ts';
import { mietvertragOrNull } from './eskalation.ts';
import { entscheidung, info } from './meldung.ts';
import { gedeckelterAnstieg, indexDeckelGilt, staffelEnde, staffelLaeuft, stufeWirksam } from './mietart.ts';
import { einheitOrNull, mietgrenze } from './select.ts';
import type { Einheit, ErhoehungsGrundlage, Mieterhoehung, Mietvertrag } from './typen.ts';

const EINS = 10_000;
const MONATE_JAHR = 12;

export type Rechtsgrundlage =
  | 'VERGLEICHSMIETE_558'
  | 'INDEX_557B'
  | 'STAFFEL_557A'
  | 'MODERNISIERUNG_559'
  | 'BETRIEBSKOSTEN_560';

export type GrundCode =
  | 'EINHEIT_NICHT_AKTIV'
  | 'KUENDIGUNG_LAEUFT'
  | 'STAFFEL_VEREINBART'
  | 'INDEX_VEREINBART'
  | 'KEIN_INDEXVERTRAG'
  | 'KEINE_STAFFEL'
  | 'STAFFEL_AUTOMATISCH'
  | 'SPERRFRIST'
  | 'KEIN_SPIELRAUM'
  | 'VPI_FEHLT'
  | 'NUR_NACH_MODERNISIERUNG'
  | 'SPERRE_559C'
  | 'KAPPUNG_AUSGESCHOEPFT'
  | 'UEBER_UMLAGE_ERKLAEREN'
  | 'BETRIEBSKOSTEN_SPAETER'
  | 'UMLAGE_BEI_INDEXMIETE'
  | 'BEREITS_VERSANDT';

export interface ErhoehungsWeg {
  weg: Rechtsgrundlage;
  zulaessig: boolean;
  grund?: GrundCode;
}

export interface ErhoehungsGrenzen {
  /** Miete vor drei Jahren mal (1 plus Kappung). */
  kappungCent: Cents;
  vergleichsmieteCent: Cents;
  /** Kleinere der beiden Grenzen. */
  maximumCent: Cents;
  /** Miete drei Jahre vor der Wirksamkeit (Basis der Kappung). */
  basisMieteCent: Cents;
  /** Regel der Kappung mit Quelle, Stand und Konfliktfeld (02 §2.14). */
  kappung: RegelTreffer;
}

export interface ErhoehungsPruefung {
  mvId: string;
  stichtag: MonthIndex;
  aktuelleMieteCent: Cents;
  wege: ErhoehungsWeg[];
  grenzen?: ErhoehungsGrenzen;
  sperrfristen: {
    /** Frühester Versandmonat, ab dem die Miete bis zur Wirksamkeit 15 Monate unverändert ist. */
    unveraendert15ErfuelltAb: MonthIndex;
    /** Frühester Versandmonat, ab dem seit der letzten Erhöhung 12 Monate vergangen sind. */
    seitLetzter12ErfuelltAb: MonthIndex;
  };
  fruehesterVersand: MonthIndex;
  wirksamAb: MonthIndex;
  /** Nur bei Indexmiete mit bekannter Basis: Niveaus, neue Miete und frühester Versand (§ 557b, ein Jahr unverändert). */
  index?: IndexAnpassung;
}

export interface IndexAnpassung {
  basis: number;
  aktuell: number;
  mieteCent: Cents;
  /** Miete ohne Deckel, nur wenn der Deckel in angespannten Gebieten die Anpassung verkleinert. */
  ohneDeckelCent?: Cents;
  fruehesterVersand: MonthIndex;
  wirksamAb: MonthIndex;
}

/** Index: `Miete_neu = Miete_alt × Index_neu / Index_alt`, auf Cent gerundet. Nur das Verhältnis zählt (Spiel: Basis 1 000 000). */
export function indexMieteCent(alt: Cents, indexNeu: number, indexAlt: number): Cents {
  if (!(indexAlt > 0)) throw new RangeError('Basisindex muss positiv sein');
  return cents(roundHalfAwayFromZero((alt * indexNeu) / indexAlt));
}

/**
 * Kappung: Miete vor drei Jahren mal (1 plus Kappung in bp), gedeckelt durch die Vergleichsmiete. Umlagen nach § 559, die
 * im Zeitraum der Kappung wirksam wurden, zählen nicht mit (§ 558 Abs. 3 Satz 1 BGB) und kommen obendrauf.
 */
export function erhoehungsMaximum(
  basisMieteCent: Cents,
  kappungBp: number,
  vergleichsmieteCent: Cents,
  umlagenCent = 0,
): { kappungCent: Cents; maximumCent: Cents } {
  const kappungCent = cents(
    roundHalfAwayFromZero((basisMieteCent * (EINS + kappungBp)) / EINS) + umlagenCent,
  );
  return { kappungCent, maximumCent: cents(Math.min(kappungCent, vergleichsmieteCent)) };
}

/** Kaltmiete des Vertrags im Monat (Staffeln und Erhöhungen berücksichtigt, Historie ab der ersten Erhöhung). */
export function mieteAm(mv: Mietvertrag, monat: MonthIndex): Cents {
  const h = mv.historie;
  if (!h || h.length === 0) return mv.kaltmieteCent;
  let miete = h[0]?.kaltmieteCent ?? mv.kaltmieteCent;
  for (const eintrag of h) if (eintrag.ab <= monat) miete = eintrag.kaltmieteCent;
  return miete;
}

/** Monat, seit dem die Miete unverändert ist. */
export function unveraendertSeit(mv: Pick<Mietvertrag, 'beginn' | 'letzteErhoehung'>): MonthIndex {
  return mv.letzteErhoehung ?? mv.beginn;
}

/** Wirksamkeit einer Erhöhung bei Zugang im Monat `versand`. */
export function wirksamAb(
  versand: MonthIndex,
  grundlage: ErhoehungsGrundlage = 'VERGLEICHSMIETE_558',
): MonthIndex {
  const id =
    grundlage === 'INDEX_557B'
      ? 'lease.mieterhoehung.wirksamIndex'
      : grundlage === 'MODERNISIERUNG_559'
        ? 'building.umlage.wirksam'
        : 'lease.mieterhoehung.wirksam558';
  return plusMonate(versand, pw(id));
}

export function sperrfristen(
  mv: Pick<Mietvertrag, 'beginn' | 'letzteErhoehung'>,
): ErhoehungsPruefung['sperrfristen'] {
  const wirk = pw('lease.mieterhoehung.wirksam558');
  return {
    // Unverändert seit u; Wirksamkeit = Versand + 3; 15 Monate ⇒ Versand ≥ u + 12.
    unveraendert15ErfuelltAb: plusMonate(unveraendertSeit(mv), pw('lease.mieterhoehung.unveraendert') - wirk),
    // Verlangen frühestens ein Jahr nach der letzten Erhöhung; ohne Erhöhung gibt es keine Sperre.
    seitLetzter12ErfuelltAb:
      mv.letzteErhoehung === undefined
        ? mv.beginn
        : plusMonate(mv.letzteErhoehung, pw('lease.mieterhoehung.seitLetzter')),
  };
}

/** Frühester Versand einer Indexanpassung: Die Miete bleibt bis zur Wirksamkeit mindestens ein Jahr unverändert. */
export function indexFruehestens(mv: Pick<Mietvertrag, 'beginn' | 'letzteErhoehung'>): MonthIndex {
  return plusMonate(
    unveraendertSeit(mv),
    pw('lease.mieterhoehung.indexSperre') - pw('lease.mieterhoehung.wirksamIndex'),
  );
}

/**
 * Indexanpassung (§ 557b): neue Miete aus dem VPI-Verhältnis; die Miete bleibt bis zur Wirksamkeit ein Jahr unverändert. In angespannten
 * Gebieten zählt vom Anstieg über drei Prozent im Jahr nur die Hälfte (LR-48).
 */
function indexFuer(
  s: Spielstand,
  welt: Welt,
  regionId: string | undefined,
  mv: Mietvertrag,
  stichtag: MonthIndex,
): IndexAnpassung | undefined {
  if (mv.art !== 'INDEX' || mv.indexBasis === undefined || !(mv.indexBasis > 0)) return undefined;
  const aktuell = vpiNiveau(s);
  const frueh = Math.max(stichtag, indexFruehestens(mv)) as MonthIndex;
  const voll = indexMieteCent(mv.kaltmieteCent, aktuell, mv.indexBasis);
  const anstieg = aktuell / mv.indexBasis - 1;
  const mieteCent =
    regionId !== undefined && indexDeckelGilt(welt, regionId, stichtag)
      ? cents(
          roundHalfAwayFromZero(
            mv.kaltmieteCent * (1 + gedeckelterAnstieg(anstieg, stichtag - unveraendertSeit(mv))),
          ),
        )
      : voll;
  return {
    basis: mv.indexBasis,
    aktuell,
    mieteCent,
    ...(mieteCent < voll ? { ohneDeckelCent: voll } : {}),
    fruehesterVersand: frueh,
    wirksamAb: wirksamAb(frueh, 'INDEX_557B'),
  };
}

function grenzenFuer(
  s: Spielstand,
  welt: Welt,
  e: Einheit,
  mv: Mietvertrag,
  stichtag: MonthIndex,
  wirk: MonthIndex,
): ErhoehungsGrenzen | undefined {
  const objekt = s.objekte[e.objektId];
  if (!objekt) return undefined;
  const region = regionStatisch(welt, objekt.regionId);
  const kappung = regelFuerRegion(welt, region.id, 'kappungsgrenze', stichtag);
  const basisMonat = plusMonate(wirk, -MONATE_JAHR * pw('lease.mieterhoehung.kappungJahre'));
  const basis = mieteAm(mv, basisMonat);
  const umlagen = (mv.umlagen559 ?? [])
    .filter((u) => u.ab > basisMonat && u.ab <= wirk)
    .reduce((summe, u) => summe + u.betragCent, 0);
  const vergleich = mietgrenze(s, welt, e.id).vergleichsmieteCent;
  const { kappungCent, maximumCent } = erhoehungsMaximum(basis, kappung.wert, vergleich, umlagen);
  return { kappungCent, vergleichsmieteCent: vergleich, maximumCent, basisMieteCent: basis, kappung };
}

/** Weg § 559: frei, wenn ein abgenommenes Modernisierungsprojekt ohne Umlage vorliegt und das Regelverfahren zulässig ist. */
function modernisierungsGrund(s: Spielstand, e: Einheit, mv: Mietvertrag): GrundCode | undefined {
  const projekte = umlagefaehigeProjekte(s, e.objektId);
  if (projekte.length === 0) return 'NUR_NACH_MODERNISIERUNG';
  let grund: GrundCode = 'NUR_NACH_MODERNISIERUNG';
  for (const p of projekte) {
    const u = pruefeProjektUmlage(s, p, 'REGULAER');
    if (u.ergebnis?.zulaessig) return undefined;
    const g = u.ergebnis?.grund;
    grund =
      g === 'STAFFEL_VEREINBART' || staffelLaeuft(mv, s.uhr.monat)
        ? 'STAFFEL_VEREINBART'
        : g === 'INDEX_VEREINBART' || mv.art === 'INDEX'
          ? 'UMLAGE_BEI_INDEXMIETE'
          : g === 'SPERRE_559C'
            ? 'SPERRE_559C'
            : g === 'KAPPUNG_AUSGESCHOEPFT'
              ? 'KAPPUNG_AUSGESCHOEPFT'
              : grund;
  }
  return grund;
}

/** Prüft alle Wege der Mieterhöhung zum Stichtag (ein Monat). Wirft bei unbekanntem Vertrag. */
export function pruefeErhoehung(
  s: Spielstand,
  welt: Welt,
  mvId: string,
  stichtag: MonthIndex,
): ErhoehungsPruefung {
  const mv = mietvertragOrNull(s, mvId);
  if (!mv) throw new RangeError(`Mietvertrag unbekannt: ${mvId}`);
  const e = einheitOrNull(s, mv.einheitId);
  if (!e) throw new RangeError(`Einheit unbekannt: ${mv.einheitId}`);
  const sperren = sperrfristen(mv);
  const staffelt = staffelLaeuft(mv, stichtag);
  const frueh = Math.max(
    stichtag,
    staffelEnde(mv) ?? stichtag,
    sperren.unveraendert15ErfuelltAb,
    sperren.seitLetzter12ErfuelltAb,
  ) as MonthIndex;
  const wirk = wirksamAb(frueh);
  const grenzen = grenzenFuer(s, welt, e, mv, stichtag, wirksamAb(stichtag));

  const gesperrt: GrundCode | undefined =
    e.status === 'KUENDIGUNG' || e.status === 'RAEUMUNG'
      ? 'KUENDIGUNG_LAEUFT'
      : e.status !== 'AKTIV' || e.mvId !== mv.id
        ? 'EINHEIT_NICHT_AKTIV'
        : mv.vormerkung &&
            ((mv.vormerkung.stand !== 'VORGEMERKT' && mv.vormerkung.stand !== 'ABGELEHNT') ||
              mv.vormerkung.grundlage === 'MODERNISIERUNG_559')
          ? 'BEREITS_VERSANDT'
          : undefined;
  const weg = (w: Rechtsgrundlage, grund: GrundCode | undefined): ErhoehungsWeg => ({
    weg: w,
    zulaessig: grund === undefined,
    ...(grund ? { grund } : {}),
  });

  let vergleich: GrundCode | undefined = gesperrt;
  if (!vergleich && staffelt) vergleich = 'STAFFEL_VEREINBART';
  else if (!vergleich && mv.art === 'INDEX') vergleich = 'INDEX_VEREINBART';
  else if (
    !vergleich &&
    stichtag < Math.max(sperren.unveraendert15ErfuelltAb, sperren.seitLetzter12ErfuelltAb)
  )
    vergleich = 'SPERRFRIST';
  else if (!vergleich && grenzen && grenzen.maximumCent <= mv.kaltmieteCent) vergleich = 'KEIN_SPIELRAUM';

  const idx = indexFuer(s, welt, s.objekte[e.objektId]?.regionId, mv, stichtag);
  const index: GrundCode | undefined =
    gesperrt ??
    (mv.art !== 'INDEX'
      ? 'KEIN_INDEXVERTRAG'
      : !idx
        ? 'VPI_FEHLT'
        : stichtag < idx.fruehesterVersand
          ? 'SPERRFRIST'
          : idx.mieteCent <= mv.kaltmieteCent
            ? 'KEIN_SPIELRAUM'
            : undefined);
  const staffel: GrundCode | undefined = gesperrt ?? (staffelt ? 'STAFFEL_AUTOMATISCH' : 'KEINE_STAFFEL');
  const modernisierung = gesperrt ?? modernisierungsGrund(s, e, mv);

  return {
    mvId,
    stichtag,
    aktuelleMieteCent: mv.kaltmieteCent,
    wege: [
      weg('VERGLEICHSMIETE_558', vergleich),
      weg('INDEX_557B', index),
      weg('STAFFEL_557A', staffel),
      weg('MODERNISIERUNG_559', modernisierung),
      weg('BETRIEBSKOSTEN_560', 'BETRIEBSKOSTEN_SPAETER'),
    ],
    ...(grenzen ? { grenzen } : {}),
    sperrfristen: sperren,
    fruehesterVersand: frueh,
    wirksamAb: wirk,
    ...(idx ? { index: idx } : {}),
  };
}

export type ErhoehungsBefehl = Extract<Befehl, { typ: 'mieterhoehungVormerken' | 'mieterhoehungKlage' }>;

export function erhoehungFehler(s: Spielstand, b: ErhoehungsBefehl, welt: Welt | null): Fehler | null {
  const mv = mietvertragOrNull(s, b.mvId);
  const e = mv ? einheitOrNull(s, mv.einheitId) : undefined;
  if (!mv || !e) return { code: 'MIETVERTRAG_UNBEKANNT', params: { mvId: b.mvId } };
  if (b.typ === 'mieterhoehungKlage') {
    if (mv.vormerkung?.stand !== 'ABGELEHNT')
      return { code: 'ESKALATION_STUFE', params: { mvId: mv.id, erwartet: 'abgelehnte Erhöhung' } };
    if (s.konten.giroCent < pw('lease.klage.kosten'))
      return {
        code: 'GELD_FEHLT',
        params: { kostenCent: pw('lease.klage.kosten'), kontoCent: s.konten.giroCent },
      };
    return null;
  }
  if (!welt) return { code: 'WELT_FEHLT', params: {} };
  if (!Number.isSafeInteger(b.betragCent) || b.betragCent <= 0)
    return { code: 'BETRAG_UNGUELTIG', params: { betragCent: b.betragCent } };
  if (b.grundlage === 'MODERNISIERUNG_559')
    return {
      code: 'ERHOEHUNG_UNZULAESSIG',
      params: { mvId: mv.id, weg: b.grundlage, grund: 'UEBER_UMLAGE_ERKLAEREN', fruehestens: s.uhr.monat },
    };
  const p = pruefeErhoehung(s, welt, mv.id, s.uhr.monat);
  const weg = p.wege.find((w) => w.weg === b.grundlage);
  if (!weg?.zulaessig)
    return {
      code: 'ERHOEHUNG_UNZULAESSIG',
      params: {
        mvId: mv.id,
        weg: b.grundlage,
        grund: weg?.grund ?? 'KEIN_WEG',
        fruehestens: p.fruehesterVersand,
      },
    };
  if (b.betragCent <= mv.kaltmieteCent)
    return { code: 'BETRAG_UNGUELTIG', params: { betragCent: b.betragCent, aktuellCent: mv.kaltmieteCent } };
  const max = p.grenzen?.maximumCent;
  if (b.grundlage === 'VERGLEICHSMIETE_558' && max !== undefined && b.betragCent > max)
    return { code: 'BETRAG_UEBER_MAXIMUM', params: { betragCent: b.betragCent, maximumCent: max } };
  const indexMax = p.index?.mieteCent;
  if (b.grundlage === 'INDEX_557B' && indexMax !== undefined && b.betragCent > indexMax)
    return { code: 'BETRAG_UEBER_MAXIMUM', params: { betragCent: b.betragCent, maximumCent: indexMax } };
  return null;
}

export function wendeErhoehungBefehlAn(s: Spielstand, b: ErhoehungsBefehl): Spielstand {
  const mv = s.mietvertraege[b.mvId] as Mietvertrag;
  const monat = s.uhr.monat;
  if (b.typ === 'mieterhoehungVormerken') {
    const vormerkung: Mieterhoehung = {
      betragCent: cents(b.betragCent),
      grundlage: b.grundlage,
      stand: 'VORGEMERKT',
      versandMonat: monat,
      wirksamAb: wirksamAb(monat, b.grundlage),
      ...(b.grundlage === 'INDEX_557B' ? { vpiIdx: vpiNiveau(s) } : {}),
    };
    return { ...s, mietvertraege: { ...s.mietvertraege, [mv.id]: { ...mv, vormerkung } } };
  }
  const e = s.einheiten[mv.einheitId] as Einheit;
  const gebucht = bucheSofort(s, {
    art: 'RECHTSKOSTEN_MIETER',
    betragCent: -pw('lease.klage.kosten'),
    objektId: e.objektId,
    einheitId: e.id,
  });
  const alt = mv.vormerkung as Mieterhoehung;
  const posteingang: Record<string, Nachricht> = { ...gebucht.posteingang };
  for (const [id, n] of Object.entries(gebucht.posteingang)) {
    if (n.status === 'OFFEN' && n.code === 'MIETERHOEHUNG_ABGELEHNT' && n.params.mvId === mv.id)
      posteingang[id] = { ...n, gelesen: true, gewaehlt: 'klage', status: 'ENTSCHIEDEN', stoppt: false };
  }
  return {
    ...gebucht,
    posteingang,
    mietvertraege: {
      ...gebucht.mietvertraege,
      [mv.id]: {
        ...mv,
        vormerkung: { ...alt, stand: 'KLAGE', klageEnde: plusMonate(monat, pw('lease.klage.dauer')) },
      },
    },
  };
}

/** Setzt die Miete ab `monat` auf `betragCent` und führt die Historie; eine Indexanpassung setzt die neue Basis. */
function mitErhoehung(mv: Mietvertrag, betragCent: Cents, monat: MonthIndex, vpiIdx?: number): Mietvertrag {
  const historie = mv.historie ?? [{ ab: mv.beginn, kaltmieteCent: mv.kaltmieteCent }];
  const { vormerkung: _v, ...rest } = mv;
  void _v;
  return {
    ...rest,
    kaltmieteCent: betragCent,
    letzteErhoehung: monat,
    historie: [...historie, { ab: monat, kaltmieteCent: betragCent }],
    ...(vpiIdx !== undefined ? { indexBasis: vpiIdx } : {}),
  };
}

/**
 * Modernisierungsumlage wirkt (§ 559b): die Miete steigt um den erklärten Monatsbetrag. Die Umlage zählt nicht als
 * Erhöhung der Vergleichsmiete (§ 558 Abs. 1 Satz 1 und 2 beachten nur §§ 558 bis 558e), setzt `letzteErhoehung` also nicht.
 */
function mitUmlage(mv: Mietvertrag, u: NonNullable<Mieterhoehung['umlage']>, monat: MonthIndex): Mietvertrag {
  const betrag = cents(mv.kaltmieteCent + u.erhoehungCent);
  const historie = mv.historie ?? [{ ab: mv.beginn, kaltmieteCent: mv.kaltmieteCent }];
  const { vormerkung: _v, ...rest } = mv;
  void _v;
  return {
    ...rest,
    kaltmieteCent: betrag,
    historie: [...historie, { ab: monat, kaltmieteCent: betrag }],
    umlagen559: [
      ...(mv.umlagen559 ?? []),
      { ab: monat, betragCent: u.erhoehungCent, verfahren: u.verfahren },
    ],
  };
}

/**
 * B06 (Monat t+1): vorgemerkte Erhöhungen gehen raus (Wurf der Zustimmung, Strom `TENANT`), Erhöhungen mit Zustimmung
 * wirken zum Wirksamkeitsmonat, Klagen werden entschieden, Staffelstufen greifen.
 */
export function mieterhoehungB06(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const neu: Mietvertrag[] = [];
  for (const id of Object.keys(s.mietvertraege).sort()) {
    const mv = s.mietvertraege[id] as Mietvertrag;
    const e = mv.ende === undefined ? einheitOrNull(s, mv.einheitId) : undefined;
    if (!e || e.mvId !== mv.id) continue;
    // Staffelstufen (§ 557a): die jüngste fällige Stufe wird zur Miete.
    if (mv.art === 'STAFFEL' && mv.staffel) {
      const stufe = [...mv.staffel]
        .filter(
          (x) =>
            x.ab <= monat && x.ab > (mv.letzteErhoehung ?? mv.beginn) && x.kaltmieteCent !== mv.kaltmieteCent,
        )
        .pop();
      const miete =
        stufe && ctx.welt
          ? stufeWirksam(mietgrenze(s, ctx.welt, e.id), mv.kaltmieteCent, stufe.kaltmieteCent)
          : stufe?.kaltmieteCent;
      if (stufe && miete !== undefined) {
        // Auch eine Stufe, die an der Mietpreisbremse scheitert, ist damit entschieden: Es zählt der Monat ihrer Fälligkeit.
        neu.push(
          miete > mv.kaltmieteCent
            ? mitErhoehung(mv, miete, stufe.ab)
            : {
                ...mv,
                staffel: mv.staffel.map((x) => (x.ab === stufe.ab ? { ...x, kaltmieteCent: miete } : x)),
              },
        );
        ctx.melde(
          info('MIETERHOEHUNG_WIRKT', monat, mv.id, {
            mvId: mv.id,
            einheitId: e.id,
            kaltmieteCent: miete,
            grundlage: 'STAFFEL_557A',
            ...(miete < stufe.kaltmieteCent ? { vereinbartCent: stufe.kaltmieteCent } : {}),
          }),
        );
        continue;
      }
    }
    const v = mv.vormerkung;
    if (!v) continue;
    if (v.stand === 'VORGEMERKT' && monat > v.versandMonat) {
      // Die Indexanpassung ist eine einseitige Erklärung (§ 557b Abs. 3), es gibt keine Zustimmung.
      const zugestimmt =
        v.grundlage === 'INDEX_557B' ||
        v.grundlage === 'MODERNISIERUNG_559' ||
        ctx.rng('TENANT', mv.id, monat, 'erhoehung').zahl(0) * EINS < pw('lease.zustimmung.quote');
      neu.push({ ...mv, vormerkung: { ...v, stand: zugestimmt ? 'ZUGESTIMMT' : 'ABGELEHNT' } });
      if (!zugestimmt) {
        ctx.melde(
          entscheidung(
            'MIETERHOEHUNG_ABGELEHNT',
            monat,
            mv.id,
            { mvId: mv.id, einheitId: e.id, betragCent: v.betragCent, kostenCent: pw('lease.klage.kosten') },
            ['klage', 'verzichten'],
          ),
        );
      }
      continue;
    }
    const wirkt =
      (v.stand === 'ZUGESTIMMT' && monat >= v.wirksamAb) ||
      (v.stand === 'KLAGE' && v.klageEnde !== undefined && monat >= v.klageEnde);
    if (!wirkt) continue;
    if (
      v.stand === 'KLAGE' &&
      ctx.rng('TENANT', mv.id, monat, 'klage').zahl(0) * EINS >= pw('lease.klage.quote')
    ) {
      const { vormerkung: _x, ...ohne } = mv;
      void _x;
      neu.push(ohne);
      ctx.melde(
        info('MIETERHOEHUNG_WIRKT', monat, mv.id, {
          mvId: mv.id,
          einheitId: e.id,
          kaltmieteCent: mv.kaltmieteCent,
          grundlage: 'KLAGE_ABGEWIESEN',
        }),
      );
      continue;
    }
    const erhoeht =
      v.grundlage === 'MODERNISIERUNG_559' && v.umlage
        ? mitUmlage(mv, v.umlage, monat)
        : mitErhoehung(mv, v.betragCent, monat, v.vpiIdx);
    neu.push(erhoeht);
    ctx.melde(
      info('MIETERHOEHUNG_WIRKT', monat, mv.id, {
        mvId: mv.id,
        einheitId: e.id,
        kaltmieteCent: erhoeht.kaltmieteCent,
        grundlage: v.grundlage,
      }),
    );
  }
  if (neu.length === 0) return;
  ctx.aendere((d) => {
    for (const mv of neu) d.mietvertraege[mv.id] = mv as Draft<Mietvertrag>;
  });
}
