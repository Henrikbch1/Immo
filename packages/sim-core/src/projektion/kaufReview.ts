/**
 * Kauf-Review (03 S-42): Erwartung beim Beurkunden gegen das Ist der ersten zwölf Monate. Das Ist kommt nur aus dem
 * Hauptbuch (Monatsmittel über die Monate seit der Übergabe, höchstens zwölf). Jede Abweichung über der Schwelle
 * (`review.abweichung.schwelle`) trägt eine Ursache (AK-S42-1).
 */
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

export type ReviewPosten = 'KALTMIETE' | 'HAUSGELD' | 'ZINS' | 'TILGUNG' | 'CF_VOR_STEUERN' | 'LEERSTAND';
export type ReviewUrsache =
  | 'LEERSTAND'
  | 'MIETE_NIEDRIGER'
  | 'MIETE_HOEHER'
  | 'HAUSGELD_ABWEICHEND'
  | 'ZAHLUNGSAUSFALL'
  | 'ZINS_ANDERS';
export type Lernfrage = 'LEERSTAND' | 'MIETE' | 'KOSTEN' | 'ZINS' | 'PASST';
/** Art der Ursache (03 S-42, Z20 T8): eigene Entscheidung, Pech, Glück oder Markt. Fehlerkultur: Aufgabe, nicht Person. */
export type UrsachenArt = 'ENTSCHEIDUNG' | 'PECH' | 'GLUECK' | 'MARKT';

/** Grundart je Ursache: Miete und Zins hast du selbst festgelegt, Hausgeld beschließt die WEG, Ausfall und Leerstand treffen dich. */
const URSACHEN_ART: Readonly<Record<ReviewUrsache, UrsachenArt>> = {
  LEERSTAND: 'PECH',
  ZAHLUNGSAUSFALL: 'PECH',
  MIETE_NIEDRIGER: 'ENTSCHEIDUNG',
  MIETE_HOEHER: 'ENTSCHEIDUNG',
  HAUSGELD_ABWEICHEND: 'MARKT',
  ZINS_ANDERS: 'ENTSCHEIDUNG',
};

/** Posten, bei denen mehr Ist besser ist; bei den übrigen ist weniger besser. */
const MEHR_IST_BESSER: ReadonlySet<ReviewPosten> = new Set(['KALTMIETE', 'CF_VOR_STEUERN', 'TILGUNG']);

/** Art der Ursache einer Zeile: Pech oder Markt zu deinen Gunsten heißt Glück. */
export function ursachenArt(
  posten: ReviewPosten,
  ursache: ReviewUrsache,
  erwartet: number,
  ist: number,
): UrsachenArt {
  const art = URSACHEN_ART[ursache];
  if (art === 'ENTSCHEIDUNG') return art;
  const besser = MEHR_IST_BESSER.has(posten) ? ist > erwartet : ist < erwartet;
  return besser ? 'GLUECK' : art;
}

export interface ReviewZeile {
  posten: ReviewPosten;
  erwartet: Kennzahl;
  ist: Kennzahl;
  /** Abweichung Ist gegen Erwartung in Basispunkten der Erwartung (bei Erwartung 0: 10 000 bei Abweichung, sonst 0). */
  abweichungBp: Bp;
  ursache?: ReviewUrsache;
  /** Nur mit Ursache. */
  art?: UrsachenArt;
}

export interface KaufReview {
  objektId: string;
  /** Anzahl Monate, aus denen das Ist gemittelt wurde. */
  monate: number;
  zeilen: ReviewZeile[];
  erwartungText?: string;
  lernfrage: Lernfrage;
  gesehen: boolean;
  notiz?: string;
}

const MIETE = new Set(['MIETE_KALT']);
const HAUS = new Set(['HAUSGELD_NICHT_UMLAGEF', 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG']);

function kennzahl(schluessel: string, wertCent: number, einheit: 'EUR' | 'ANZAHL' = 'EUR'): Kennzahl {
  return abgeleitet({
    schluessel,
    einheit,
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    rundung: 'keine',
    herleitung: [eingabe(einheit === 'EUR' ? 'mittelProMonat' : 'monate', wertCent, einheit)],
  });
}

function abweichung(erwartet: number, ist: number): Bp {
  if (erwartet === 0) return bp(ist === 0 ? 0 : 10_000);
  return bp(Math.abs(roundHalfAwayFromZero(((ist - erwartet) * 10_000) / Math.abs(erwartet))));
}

/** Review zu einem Objekt; `null`, wenn es kein Objekt, keinen Deal oder keine Erwartung gibt. */
export function kaufReview(s: Spielstand, objektId: string): KaufReview | null {
  const o = s.objekte[objektId];
  const deal = o ? s.deals[o.dealId] : undefined;
  const erw = deal?.erwartung;
  if (!o || !erw) return null;
  // Fenster: die letzten `review.nachMonaten` abgeschlossenen Monate seit der Übergabe.
  const bis = (s.uhr.monat - 1) as MonthIndex;
  const von = Math.max(o.nlw, bis - pw('review.nachMonaten') + 1) as MonthIndex;
  const n = Math.max(1, bis - von + 1);
  const einheit = Object.values(s.einheiten).find((e) => e.objektId === objektId);
  const gehoert = (b: Spielstand['journal'][number]) =>
    b.objektId === objektId || (b.darlehenId !== undefined && o.darlehenIds.includes(b.darlehenId));
  let miete = 0;
  let haus = 0;
  let zins = 0;
  let tilgung = 0;
  for (const b of s.journal) {
    if (b.monat < von || b.monat > bis || !gehoert(b)) continue;
    if (MIETE.has(b.art)) miete += b.betragCent;
    else if (HAUS.has(b.art)) haus += b.betragCent;
    else if (b.art === 'ZINS_DARLEHEN') zins += b.betragCent;
    else if (b.art === 'TILGUNG') tilgung += b.betragCent;
  }
  const m = (x: number) => roundHalfAwayFromZero(x / n);
  const ist = { miete: m(miete), haus: m(-haus), zins: m(-zins), tilgung: m(-tilgung) };
  // Leerstand: Monate ohne laufenden Mietvertrag. Ein Monat ohne Zahlung bei laufendem Vertrag ist Zahlungsausfall.
  const vertraege = Object.values(s.mietvertraege).filter((v) => einheit && v.einheitId === einheit.id);
  const ersterBeginn = vertraege.reduce<number>((m, v) => Math.min(m, v.beginn), bis + 1);
  const leerMonate = Math.max(0, Math.min(ersterBeginn, bis + 1) - von);
  const verzug = vertraege.some((v) => v.unter === 'VERZUG' || v.rueckstandCent > 0);
  const schwelle = pw('review.abweichung.schwelle');

  const zeile = (
    posten: ReviewPosten,
    erwartetCent: number,
    istCent: number,
    ursache?: ReviewUrsache,
  ): ReviewZeile => {
    const a = abweichung(erwartetCent, istCent);
    const k = posten.toLowerCase();
    const einheit = posten === 'LEERSTAND' ? 'ANZAHL' : 'EUR';
    return {
      posten,
      erwartet: kennzahl(`review.${k}.erwartet`, erwartetCent, einheit),
      ist: kennzahl(`review.${k}.ist`, istCent, einheit),
      abweichungBp: a,
      ...(a > schwelle && ursache
        ? { ursache, art: ursachenArt(posten, ursache, erwartetCent, istCent) }
        : {}),
    };
  };
  const mieteUrsache: ReviewUrsache =
    leerMonate > 0
      ? 'LEERSTAND'
      : verzug
        ? 'ZAHLUNGSAUSFALL'
        : ist.miete < erw.kaltmieteCent
          ? 'MIETE_NIEDRIGER'
          : 'MIETE_HOEHER';
  const kaltmiete = zeile('KALTMIETE', erw.kaltmieteCent, ist.miete, mieteUrsache);
  const hausgeld = zeile('HAUSGELD', erw.hausgeldNichtUmlagefCent, ist.haus, 'HAUSGELD_ABWEICHEND');
  const zinsZ = zeile('ZINS', erw.zinsCent, ist.zins, 'ZINS_ANDERS');
  const tilgungZ = zeile('TILGUNG', erw.tilgungCent, ist.tilgung, 'ZINS_ANDERS');
  const cfIst = ist.miete - ist.haus - ist.zins - ist.tilgung;
  const teile = [kaltmiete, hausgeld, zinsZ, tilgungZ];
  const groesste = [...teile].sort((x, y) => y.abweichungBp - x.abweichungBp)[0];
  const cf = zeile('CF_VOR_STEUERN', erw.cfVorSteuernCent, cfIst, groesste?.ursache ?? mieteUrsache);
  const leer = zeile('LEERSTAND', 0, leerMonate, 'LEERSTAND');
  const zeilen = [kaltmiete, hausgeld, zinsZ, tilgungZ, cf, leer];
  const lernfrage: Lernfrage =
    leerMonate > 0
      ? 'LEERSTAND'
      : kaltmiete.ursache
        ? 'MIETE'
        : hausgeld.ursache
          ? 'KOSTEN'
          : zinsZ.ursache
            ? 'ZINS'
            : 'PASST';
  const r = s.review[objektId];
  return {
    objektId,
    monate: n,
    zeilen,
    ...(erw.text ? { erwartungText: erw.text } : {}),
    lernfrage,
    gesehen: r?.gesehen ?? false,
    ...(r?.notiz ? { notiz: r.notiz } : {}),
  };
}
