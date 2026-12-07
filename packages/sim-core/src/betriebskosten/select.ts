/**
 * Lesesichten und Eingaben der Nebenkostenabrechnung (Z10). Die Kosten stammen allein aus dem Hauptbuch (INV-04):
 * Hausgeld je Position mit `betrkvNr`, Grundsteuer, Abrechnungsspitze; Vorauszahlungen aus `BK_VORAUSZAHLUNG`.
 */
import { nkaQualitaetBp } from '../dienstleister/qualitaet.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Einheit, Mietvertrag } from '../vermietung/typen.ts';
import { teileAuf, umlagefGewichte, wegVonObjekt } from '../weg/hausgeld.ts';
import type { KostenZeile } from './abrechnung.ts';
import { type AbrechnungsEingabe, berechneAbrechnung } from './abrechnung.ts';
import { BETRKV_KATALOG } from './katalog.ts';
import { STANDARD_VEREINBARUNG } from './pruefkette.ts';
import type { Nebenkostenabrechnung as Abr, KostenArt, NkaModus } from './typen.ts';
import { KOSTENARTEN } from './typen.ts';

const NICHT_ARTEN: readonly KostenArt[] = ['VERWALTUNG', 'INSTANDHALTUNG', 'KONTOFUEHRUNG', 'VERSAMMLUNG'];

export function abrechnungId(mvId: string, jahr: number): string {
  return `NKA-${mvId}-${jahr}`;
}

export function abrechnungOrNull(s: Pick<Spielstand, 'abrechnungen'>, id: string): Abr | undefined {
  return Object.hasOwn(s.abrechnungen, id) ? s.abrechnungen[id] : undefined;
}

/** Frist für den Zugang: `opex.fristen.abrechnung` Monate nach dem Ende der Periode (Kalenderjahr). */
export function abrechnungsFrist(jahr: number): MonthIndex {
  return plusMonate(monthIndex(jahr, 12), pw('opex.fristen.abrechnung'));
}

/** Erster und letzter Mietmonat des Vertrags im Jahr; `null`, wenn er in diesem Jahr nicht lief. */
export function mietZeitraum(
  mv: Mietvertrag,
  jahr: number,
  /** Erster Monat des Eigentums (Nutzen-Lasten-Wechsel): davor trägt der Verkäufer die Kosten. */
  ab: number = 0,
): { von: MonthIndex; bis: MonthIndex } | null {
  const jan = monthIndex(jahr, 1);
  const dez = monthIndex(jahr, 12);
  const von = Math.max(jan, mv.beginn, ab) as MonthIndex;
  const bis = Math.min(dez, mv.ende !== undefined ? mv.ende - 1 : dez) as MonthIndex;
  return von <= bis ? { von, bis } : null;
}

function nrZuArt(nr: number): KostenArt | undefined {
  return KOSTENARTEN.find((a) => BETRKV_KATALOG[a].nr === nr && BETRKV_KATALOG[a].umlagefaehig);
}

/** Erster Monat, in dem der Spieler die Einheit besitzt (Nutzen-Lasten-Wechsel des Objekts). */
export function eigentumAb(s: Pick<Spielstand, 'einheiten' | 'objekte'>, einheitId: string): number {
  const e = s.einheiten[einheitId];
  return (e && s.objekte[e.objektId]?.nlw) || 0;
}

/** Kosten, Vorauszahlungen und Leerstandskosten des Vertrags im Jahr, gelesen aus dem Journal. */
export function jahresKosten(
  s: Spielstand,
  mv: Mietvertrag,
  jahr: number,
): { kosten: KostenZeile[]; vorauszahlungCent: Cents; leerstandCent: Cents } | null {
  const ab = eigentumAb(s, mv.einheitId);
  const z = mietZeitraum(mv, jahr, ab);
  const einheit = s.einheiten[mv.einheitId];
  if (!z || !einheit) return null;
  const jan = monthIndex(jahr, 1);
  const dez = monthIndex(jahr, 12);
  // Monate, in denen irgendein Vertrag dieser Einheit lief; der Rest ist Leerstand (INV-36).
  const belegt = new Set<number>();
  // Der Leerstand eines Jahres zählt nur einmal je Einheit: in der Abrechnung des zuletzt beginnenden Vertrags.
  let traeger: { id: string; von: number } | null = null;
  for (const id of Object.keys(s.mietvertraege).sort()) {
    const v = s.mietvertraege[id] as Mietvertrag;
    if (v.einheitId !== mv.einheitId) continue;
    const zv = mietZeitraum(v, jahr, ab);
    if (zv) for (let m = zv.von; m <= zv.bis; m++) belegt.add(m);
    if (zv && (!traeger || zv.von >= traeger.von)) traeger = { id: v.id, von: zv.von };
  }
  const traegtLeerstand = traeger?.id === mv.id;
  const mietmonate = z.bis - z.von + 1;
  const hausgeldMonate = new Set<number>();
  for (const b of s.journal) {
    if (b.einheitId === mv.einheitId && b.art === 'HAUSGELD_UMLAGEF' && b.monat >= jan && b.monat <= dez) {
      hausgeldMonate.add(b.monat);
    }
  }
  const hm = Math.max(hausgeldMonate.size, 1);
  const unbelegt = Math.max(0, hausgeldMonate.size - [...hausgeldMonate].filter((m) => belegt.has(m)).length);
  const weg = wegVonObjekt(s, einheit.objektId);
  const nichtGewichte = NICHT_ARTEN.map(
    (a) => weg?.wirtschaftsplan.find((p) => p.art === a)?.gesamtMonatCent ?? 1,
  );
  const summe = new Map<KostenArt, number>();
  const plus = (art: KostenArt, x: number) => summe.set(art, (summe.get(art) ?? 0) + x);
  let nichtMiet = 0;
  // Umlagefähiges Hausgeld aus Spielständen vor Schema 6 trägt keine `betrkvNr`: nach Plananteilen verteilen.
  let umlagefOhneNr = 0;
  let leer = 0;
  let vorauszahlung = 0;
  for (const b of s.journal) {
    if (b.einheitId !== mv.einheitId || b.monat < jan || b.monat > dez) continue;
    const imMiet = b.monat >= z.von && b.monat <= z.bis;
    if (b.art === 'BK_VORAUSZAHLUNG') {
      if (imMiet) vorauszahlung += b.betragCent;
      continue;
    }
    if (b.art === 'GRUNDSTEUER') {
      // Vierteljährlich gebucht (Februar, Mai, August, November) für das Quartal um den Buchungsmonat: auf dessen
      // drei Monate verteilen, damit ein Mieter jeden Monat seiner Mietzeit trägt.
      const teile = teileAuf(-b.betragCent, [1, 1, 1]);
      [-1, 0, 1].forEach((d, i) => {
        const m = b.monat + d;
        const t = teile[i] as number;
        if (m >= z.von && m <= z.bis) plus('GRUNDSTEUER', t);
        if (m >= jan && m <= dez && !belegt.has(m)) leer += t;
      });
      continue;
    }
    if (
      b.art !== 'HAUSGELD_UMLAGEF' &&
      b.art !== 'HAUSGELD_NICHT_UMLAGEF' &&
      b.art !== 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG' &&
      b.art !== 'HAUSGELD_SPITZE' &&
      // Z11: Prämie deiner umlagefähigen Policen (Nr. 13), nur mit Nummer; Mietausfall und Rechtsschutz bleiben beim Eigentümer.
      !(b.art === 'VERSICHERUNG_PRAEMIE' && b.betrkvNr !== undefined)
    ) {
      continue;
    }
    // Die Spitze im Dezember gehört zum ganzen Jahr: anteilig nach Mietmonaten und Leerstand.
    const x =
      b.art === 'HAUSGELD_SPITZE' ? roundHalfAwayFromZero((-b.betragCent * mietmonate) / hm) : -b.betragCent;
    const xLeer =
      b.art === 'HAUSGELD_SPITZE'
        ? roundHalfAwayFromZero((-b.betragCent * unbelegt) / hm)
        : belegt.has(b.monat)
          ? 0
          : -b.betragCent;
    if (b.art === 'HAUSGELD_SPITZE' || imMiet) {
      const betrag = b.art === 'HAUSGELD_SPITZE' ? x : -b.betragCent;
      if (b.betrkvNr !== undefined) {
        const art = nrZuArt(b.betrkvNr);
        if (art) plus(art, betrag);
      } else if (b.art === 'HAUSGELD_RUECKLAGE_ZUFUEHRUNG') plus('RUECKLAGE', betrag);
      else if (b.art === 'HAUSGELD_UMLAGEF') umlagefOhneNr += betrag;
      else nichtMiet += betrag;
    }
    if (b.art === 'HAUSGELD_SPITZE' || !belegt.has(b.monat)) leer += xLeer;
  }
  if (nichtMiet !== 0) {
    const teile = teileAuf(Math.max(0, nichtMiet), nichtGewichte);
    NICHT_ARTEN.forEach((a, i) => {
      plus(a, teile[i] as number);
    });
  }
  if (umlagefOhneNr > 0) {
    const gewichte = umlagefGewichte();
    const teile = teileAuf(
      umlagefOhneNr,
      gewichte.map(([, g]) => g),
    );
    gewichte.forEach(([art], i) => {
      plus(art, teile[i] as number);
    });
  }
  const kosten: KostenZeile[] = KOSTENARTEN.flatMap((art) => {
    const c = Math.max(0, summe.get(art) ?? 0);
    return c > 0 ? [{ art, kostenCent: cents(c) }] : [];
  });
  return {
    kosten,
    vorauszahlungCent: cents(vorauszahlung),
    leerstandCent: cents(traegtLeerstand ? Math.max(0, leer) : 0),
  };
}

/** Zahl der bereits zugegangenen Abrechnungen: Erfahrung senkt die Fehlerrate. */
export function erfahrung(s: Pick<Spielstand, 'abrechnungen'>): number {
  return Object.values(s.abrechnungen).filter((a) => a.zugangMonat !== undefined).length;
}

/** Eingabe der Berechnung für einen Vertrag und ein Jahr; `mitWurf` false ergibt die Vorschau ohne verdeckte Fehler. */
export function abrechnungsEingabe(
  s: Spielstand,
  mv: Mietvertrag,
  jahr: number,
  modus: NkaModus,
  mitWurf: boolean,
  erstelltMonat: MonthIndex,
): AbrechnungsEingabe | null {
  const z = mietZeitraum(mv, jahr, eigentumAb(s, mv.einheitId));
  const j = jahresKosten(s, mv, jahr);
  const einheit = s.einheiten[mv.einheitId] as Einheit | undefined;
  if (!z || !j || !einheit) return null;
  const id = abrechnungId(mv.id, jahr);
  return {
    id,
    jahr,
    von: z.von,
    bis: z.bis,
    frist: abrechnungsFrist(jahr),
    fruehesterZugang: plusMonate(erstelltMonat, 1),
    kosten: j.kosten,
    vorauszahlungCent: j.vorauszahlungCent,
    leerstandCent: j.leerstandCent,
    vertrag: mv.betriebskosten ?? STANDARD_VEREINBARUNG,
    einheit: { flaecheM2x100: einheit.flaecheM2x100, baujahr: einheit.baujahr },
    modus,
    erfahrung: erfahrung(s),
    qualitaetBp: nkaQualitaetBp(s, einheit.objektId),
    zufall: mitWurf ? (...k) => strom(s.meta.seed, 'OPEX', ...k) : null,
  };
}

/** Vorschau der Abrechnung ohne Fehlerwurf (Folgenvorschau, ändert nichts, INV-08). */
export function abrechnungVorschau(s: Spielstand, abrechnungId_: string, modus: NkaModus) {
  const a = abrechnungOrNull(s, abrechnungId_);
  const mv = a ? s.mietvertraege[a.mvId] : undefined;
  if (!a || !mv) return null;
  const e = abrechnungsEingabe(s, mv, a.jahr, modus, false, s.uhr.monat);
  return e ? berechneAbrechnung(e) : null;
}

/** Alle Abrechnungen, nach Jahr absteigend und Id. */
export function abrechnungenSortiert(s: Pick<Spielstand, 'abrechnungen'>): Abr[] {
  return Object.keys(s.abrechnungen)
    .sort()
    .map((id) => s.abrechnungen[id] as Abr)
    .sort((a, b) => b.jahr - a.jahr);
}

/** Offene Abrechnungen (noch nicht zugegangen, Frist läuft). */
export function offeneAbrechnungen(s: Pick<Spielstand, 'abrechnungen'>): Abr[] {
  return abrechnungenSortiert(s).filter((a) => a.status === 'OFFEN' || a.status === 'ERSTELLT');
}
