/**
 * Sichten auf den Wert (02 §2.16, Z16): eine Wertfunktion (`wertKern`), vier Sichten. `wahr` ist der Marktwert im Modell und
 * bleibt im Kern; der Spieler sieht `sichtSpieler` (aus seinem Wissen, mit Band), ein Gutachten liefert `wahr × (1 + δ)`, die Bank
 * rechnet `min(Marktwert, nachhaltiger Ertragswert) × bwFaktor`. Alle Sichten leiten sich aus `wertKern` ab (INV-17); ein Gutachten
 * deckt nur auf und ändert `wahr` nie (INV-16). `sichtSpieler` liest `Angebot.wahr` nie (INV-09): Fläche, Baujahr, Mieten und
 * Bauprojekte kennst du, Lage und Mängel nur nach Prüfung.
 */

import { MANGEL_JE_MERKMAL, type Merkmal, type Wissensstand } from '../akquise/typen.ts';
import { mitHeutigerMarktmiete } from '../angebote/marktmiete.ts';
import type { AngebotWahrheit, Mangel, MangelCode } from '../angebote/typen.ts';
import { wertzuwachsCent } from '../gebaeude/massnahmen.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { bekannteMaengel, wahrheitAktuell } from '../maengel/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Gutachten } from '../verkauf/typen.ts';
import type { Einheit } from '../vermietung/typen.ts';
import type { RegionStatisch } from '../welt/typen.ts';
import { bewertungParameter } from './parameter.ts';
import { wertKern } from './wertkern.ts';

const EINS = 10_000;

/** Wertzuwachs aller abgenommenen Maßnahmen des Objekts (INV-20: je Maßnahme höchstens Kosten mal Faktor), nur nach `ab`. */
export function wertzuwachsObjekt(
  s: Pick<Spielstand, 'projekte'> & Partial<Pick<Spielstand, 'objekte'>>,
  objektId: string,
  ab: MonthIndex = Number.NEGATIVE_INFINITY as MonthIndex,
): Cents {
  const maengel = s.objekte?.[objektId]?.maengel;
  let summe = 0;
  for (const id of Object.keys(s.projekte).sort()) {
    const p = s.projekte[id];
    if (!p || p.objektId !== objektId || p.status !== 'ABGENOMMEN') continue;
    if ((p.abnahmeMonat ?? 0) < ab) continue;
    // Behob das Projekt einen Mangel, ist dessen Abzug schon weg: Nur was darüber hinausgeht, kommt dazu (INV-20, ZF).
    const behoben = maengel?.find((m) => m.projektId === p.id)?.kostenCent ?? 0;
    summe += Math.max(0, wertzuwachsCent(p) - behoben);
  }
  return cents(summe);
}

/**
 * Wahre Sicht: Marktwert des Modells im aktuellen Regionszustand plus Wertzuwachs aus Maßnahmen. Nur für Kern, Verkauf,
 * Bank und Tests (liest die verdeckte Wahrheit); Projektionen für den Spieler nutzen `sichtSpieler`.
 */
export function sichtWahr(
  s: Pick<Spielstand, 'objekte' | 'angebote' | 'regionen' | 'projekte'>,
  statisch: RegionStatisch,
  objektId: string,
): Cents {
  const o = s.objekte[objektId];
  if (!o) return cents(0);
  const a = Object.hasOwn(s.angebote, o.angebotId) ? s.angebote[o.angebotId] : undefined;
  const region = s.regionen[o.regionId];
  if (!a || !region) return o.kaufpreisCent;
  const wahr = mitHeutigerMarktmiete(statisch, region, wahrheitAktuell(o, a.wahr));
  return cents(wertKern(statisch, region, wahr, bewertungParameter()) + wertzuwachsObjekt(s, objektId));
}

/** Standardnormalverteilte Zahl aus 12 gleichverteilten Ziehungen (Irwin-Hall, ohne Logarithmus): Mittel 0, Streuung 1. */
export function normalzahl(z: Zufall): number {
  let summe = 0;
  for (let k = 0; k < 12; k++) summe += z.zahl(k);
  return summe - 6;
}

/** Gutachterwert: `wahr × (1 + δ)` mit `δ = σ · z` (02 §2.16). Mittelwert gleich `wahr` (INV-17). */
export function sichtGutachter(wahrCent: Cents, sigmaBp: number, z: number): Cents {
  return cents(roundHalfAwayFromZero((wahrCent * (EINS + sigmaBp * z)) / EINS));
}

/** Beleihungssicht der Bank: konservativ `min(Marktwert, nachhaltiger Ertragswert)`, mal Beleihungswertfaktor des Profils. */
export function sichtBeleihung(marktwertCent: Cents, ertragswertCent: Cents, bwFaktorBp: Bp): Cents {
  return cents(roundHalfAwayFromZero((Math.min(marktwertCent, ertragswertCent) * bwFaktorBp) / EINS));
}

export interface WertSicht {
  mitteCent: Cents;
  vonCent: Cents;
  bisCent: Cents;
  /** `MODELL`: aus deinem Wissen gerechnet; `GUTACHTEN`: Gutachterwert, fortgeschrieben mit dem Preisindex der Region. */
  methode: 'MODELL' | 'GUTACHTEN';
  /** Monat des Gutachtens bei `GUTACHTEN`, sonst der laufende Monat. */
  stand: MonthIndex;
  /** Bandbreite in Basispunkten (± Anteil der Mitte). */
  bandBp: Bp;
  explain: Kennzahl;
}

const MERKMAL_ZU_MANGEL: ReadonlyArray<[Merkmal, MangelCode]> = (
  Object.entries(MANGEL_JE_MERKMAL) as Array<[MangelCode, Merkmal]>
)
  .filter(([code]) => code !== 'MIETRUECKSTAND')
  .map(([code, merkmal]) => [merkmal, code]);

function geprueft(
  w: Wissensstand | undefined,
): w is Extract<Wissensstand, { stufe: 'GEPRUEFT' | 'AMTLICH' }> {
  return w !== undefined && (w.stufe === 'GEPRUEFT' || w.stufe === 'AMTLICH');
}

/**
 * Annahme des Spielers über das Objekt: bekannt sind Fläche, Baujahr und die Region; Lage (Mikrolage) und Mängel zählen erst
 * nach einer Prüfung oder wenn sie sich gezeigt haben, Zustand gilt als „mittel“, die Marktmiete als Regionsniveau. Keine Zeile liest `Angebot.wahr`.
 */
function annahme(
  s: Pick<Spielstand, 'objekte' | 'einheiten' | 'wissen' | 'regionen'>,
  statisch: RegionStatisch,
  objektId: string,
): { wahrheit: AngebotWahrheit; lageGeprueft: boolean } | null {
  const o = s.objekte[objektId];
  const region = s.regionen[o?.regionId ?? ''];
  if (!o || !region) return null;
  const einheiten = Object.keys(s.einheiten)
    .sort()
    .map((id) => s.einheiten[id] as Einheit)
    .filter((e) => e.objektId === objektId);
  if (einheiten.length === 0) return null;
  const mieteJeM2 = (statisch.mieteCentJeM2.wert * region.mietIdx) / EINS;
  const marktmiete = (m2x100: number) => cents(roundHalfAwayFromZero((mieteJeM2 * m2x100) / 100));
  const flaeche = einheiten.reduce((a, e) => a + e.flaecheM2x100, 0);
  const wissen = Object.hasOwn(s.wissen, o.angebotId) ? s.wissen[o.angebotId] : undefined;
  const mikro = wissen?.merkmale.MIKROLAGE;
  const lageGeprueft = geprueft(mikro);
  const maengel: Mangel[] = [];
  // Seit ZF führt das Objekt selbst, was du kennst und was behoben ist; vorher zählte nur das Prüfergebnis.
  if (o.maengel) maengel.push(...bekannteMaengel(o));
  else
    for (const [merkmal, code] of MERKMAL_ZU_MANGEL) {
      const w = wissen?.merkmale[merkmal];
      if (geprueft(w) && w.wert > 0) maengel.push({ code, kostenCent: cents(w.wert) });
    }
  const mfh = o.art === 'MFH';
  return {
    lageGeprueft,
    wahrheit: {
      flaecheM2x100: flaeche,
      istMieteCent: marktmiete(flaeche),
      marktmieteCent: marktmiete(flaeche),
      baujahr: (einheiten[0] as { baujahr: number }).baujahr,
      zustand: 'MITTEL',
      maengel,
      hausgeldCent: cents(0),
      mikrolageBp: bp(geprueft(mikro) ? mikro.wert : EINS),
      ...(mfh
        ? {
            einheiten: einheiten.map((e) => ({
              flaecheM2x100: e.flaecheM2x100,
              istMieteCent: marktmiete(e.flaecheM2x100),
              marktmieteCent: marktmiete(e.flaecheM2x100),
              rueckstandCent: cents(0),
            })),
          }
        : {}),
    },
  };
}

function bandUm(mitte: number, bandBp: number): [Cents, Cents] {
  const d = roundHalfAwayFromZero((mitte * bandBp) / EINS);
  return [cents(mitte - d), cents(mitte + d)];
}

/**
 * Sicht des Spielers auf den Wert seines Objekts: Mitte und Band aus deinem Wissen (INV-09). Ohne Gutachten rechnet der
 * Wertkern mit deiner Annahme (Regionsniveau, Zustand „mittel“, Lage nur nach Prüfung), das Band ist breit; ein Gutachten
 * setzt die Mitte auf den Gutachterwert, fortgeschrieben mit dem Preisindex der Region, und das Band auf dessen Genauigkeit.
 */
export function sichtSpieler(
  s: Pick<Spielstand, 'objekte' | 'einheiten' | 'wissen' | 'regionen' | 'projekte' | 'verkauf' | 'uhr'>,
  statisch: RegionStatisch,
  objektId: string,
): WertSicht | null {
  const o = s.objekte[objektId];
  const region = s.regionen[o?.regionId ?? ''];
  if (!o || !region) return null;
  const monat = s.uhr.monat;
  let letztes: Gutachten | undefined;
  for (const id of Object.keys(s.verkauf.gutachten).sort()) {
    const g = s.verkauf.gutachten[id] as Gutachten;
    if (g.objektId === objektId && g.fertig <= monat && (!letztes || g.fertig >= letztes.fertig)) letztes = g;
  }
  if (letztes) {
    const fortgeschrieben = roundHalfAwayFromZero((letztes.wertCent * region.preisIdx) / letztes.preisIdx);
    const seit = (letztes.fertig + 1) as MonthIndex;
    // Ein seit dem Gutachten behobener Mangel drückt den Wert nicht mehr (ZF).
    let behoben = 0;
    for (const m of o.maengel ?? []) if ((m.erledigt ?? 0) >= seit) behoben += m.kostenCent;
    const zuwachs = cents(wertzuwachsObjekt(s, objektId, seit) + behoben);
    const mitte = cents(fortgeschrieben + zuwachs);
    const [von, bis] = bandUm(mitte, letztes.genauigkeitBp);
    return {
      mitteCent: mitte,
      vonCent: von,
      bisCent: bis,
      methode: 'GUTACHTEN',
      stand: letztes.fertig,
      bandBp: bp(letztes.genauigkeitBp),
      explain: abgeleitet({
        schluessel: 'bewertung.sichtSpieler.gutachten',
        einheit: 'EUR',
        zeitbezug: 'EINMALIG',
        rechenart: 'summe',
        rundung: 'cent',
        herleitung: [
          eingabe('gutachterwertFortgeschrieben', fortgeschrieben, 'EUR'),
          eingabe('wertzuwachsSeitGutachten', zuwachs, 'EUR'),
        ],
        vereinfachungen: ['bewertung.sicht.gutachtenFortschreibung'],
      }),
    };
  }
  const a = annahme(s, statisch, objektId);
  if (!a) return null;
  const modell = wertKern(statisch, region, a.wahrheit, bewertungParameter());
  const zuwachs = wertzuwachsObjekt(s, objektId);
  const mitte = cents(modell + zuwachs);
  const bandBp = pw(a.lageGeprueft ? 'val.sicht.band.geprueft' : 'val.sicht.band.ohneWissen');
  const [von, bis] = bandUm(mitte, bandBp);
  return {
    mitteCent: mitte,
    vonCent: von,
    bisCent: bis,
    methode: 'MODELL',
    stand: monat,
    bandBp: bp(bandBp),
    explain: abgeleitet({
      schluessel: 'bewertung.sichtSpieler.modell',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      rundung: 'cent',
      herleitung: [
        eingabe('wertModellAufDeinemWissen', modell, 'EUR'),
        eingabe('wertzuwachsMassnahmen', zuwachs, 'EUR'),
      ],
      vereinfachungen: ['bewertung.v1.ohneZinskopplung', 'bewertung.sicht.zustandMittel'],
    }),
  };
}
