/**
 * Aufbereitung der Vermietung (S-23): Mietgrenze, erwartete Bewerber je Preis, Bewerberliste mit Risiko als Text.
 * Reine Funktionen über Kernsichten, ohne React. Verdeckte Merkmale der Bewerber kennt diese Ansicht nie (INV-09):
 * Risiko stützt sich nur auf Angaben und auf Prüfergebnisse, die der Spieler schon hat.
 */
import {
  type BewerberPruefung,
  type BewerberSicht,
  bewerberDerEinheit,
  bewerberPruefKosten,
  cents,
  type Einheit,
  einheitOrNull,
  erwarteteBewerberBp,
  type MietartWahl,
  type Mietgrenze,
  type MietPruefung,
  type MonthIndex,
  maklerkosten,
  mietgrenze,
  pruefeMiete,
  pw,
  regionSicht,
  type Schnitt,
  type Spielstand,
  schnittDerEinheit,
  type Vermarktungskanal,
  type Welt,
} from '@immo/sim-core';

export const PRUEFUNGEN: readonly BewerberPruefung[] = ['GEHALT', 'SCHUFA', 'VORVERMIETER'];

/** Anzeigeschwellen für das Risiko (Hinweis an den Spieler, keine Spielregel): Miete zu Netto in Basispunkten. */
const BELASTUNG_NIEDRIG_BP = 3_000;
const BELASTUNG_MITTEL_BP = 4_000;
/** Zahlungsfähigkeit oder -neigung unter diesem Wert gilt nach der Prüfung als Warnzeichen. */
const SICHER_BP = 9_000;

export type RisikoStufe = 'NIEDRIG' | 'MITTEL' | 'HOCH' | 'UNKLAR';

export interface Risiko {
  stufe: RisikoStufe;
  /** Satz, der die Stufe begründet. */
  grund: string;
}

export interface PruefStand {
  art: BewerberPruefung;
  status: 'OFFEN' | 'LAEUFT' | 'FERTIG';
  /** Monat, in dem die laufende Prüfung fertig ist. */
  fertig?: MonthIndex;
  /** Geprüfter Wert (Einkommen in Cent oder Zahl in Basispunkten). */
  wert?: number;
}

export interface BewerberZeile {
  id: string;
  eingang: MonthIndex;
  einzug: MonthIndex;
  beruf: BewerberSicht['sichtbar']['beruf'];
  haushalt: BewerberSicht['sichtbar']['haushalt'];
  angabeEinkommenCent: number;
  /** Miete zu angegebenem Netto in Basispunkten. */
  mietbelastungBp: number;
  /** Geprüftes Netto, falls die Gehaltsprüfung fertig ist. */
  geprueftEinkommenCent: number | null;
  pruefungen: PruefStand[];
  risiko: Risiko;
}

export interface Preisstufe {
  kaltmieteCent: number;
  /** Abstand zur Vergleichsmiete in Prozent (gerundet). */
  abstandProzent: number;
  /** Erwartete Bewerber je Monat mal 100 (Basispunkte eines Bewerbers). */
  erwartetBp: number;
  pruefung: MietPruefung;
}

export interface VermietungAnsicht {
  einheit: Einheit;
  regionName: string;
  grenze: Mietgrenze;
  leerstandBp: number;
  /** Mietvorschläge: Vergleichsmiete und je zehn Prozent darunter und darüber (Anzeigehilfe). */
  preisstufen: Preisstufe[];
  /** Grundriss der Einheit; `null`, wenn es zu ihr keine Zeichnung gibt. */
  schnitt: Schnitt | null;
  bewerber: BewerberZeile[];
}

function pruefStandVon(b: BewerberSicht, art: BewerberPruefung): PruefStand {
  const laufend = b.laufend.find((l) => l.art === art);
  const w = b.wissen[art];
  if (w && (w.stufe === 'GEPRUEFT' || w.stufe === 'AMTLICH')) return { art, status: 'FERTIG', wert: w.wert };
  if (laufend) return { art, status: 'LAEUFT', fertig: laufend.fertig };
  return { art, status: 'OFFEN' };
}

/** Risiko aus dem, was der Spieler weiß: Angabe, Belastung und fertige Prüfungen. */
export function risikoVon(zeile: Omit<BewerberZeile, 'risiko'>, kaltmieteCent: number): Risiko {
  const gehalt = zeile.pruefungen.find((p) => p.art === 'GEHALT');
  const schufa = zeile.pruefungen.find((p) => p.art === 'SCHUFA');
  const vorvermieter = zeile.pruefungen.find((p) => p.art === 'VORVERMIETER');
  const netto = zeile.geprueftEinkommenCent ?? zeile.angabeEinkommenCent;
  const belastung = netto > 0 ? Math.round((kaltmieteCent * 10_000) / netto) : 10_000;
  const warnungen: string[] = [];
  if (belastung > BELASTUNG_MITTEL_BP) warnungen.push('die Miete mehr als 40 Prozent des Nettos frisst');
  if (schufa?.status === 'FERTIG' && (schufa.wert ?? 0) < SICHER_BP)
    warnungen.push('die SCHUFA-Auskunft auffällig ist');
  if (vorvermieter?.status === 'FERTIG' && (vorvermieter.wert ?? 0) < SICHER_BP)
    warnungen.push('der Vorvermieter von Zahlungsproblemen berichtet');
  if (warnungen.length > 0) return { stufe: 'HOCH', grund: `Hoch, weil ${warnungen.join(' und ')}.` };
  const offen = [gehalt, schufa, vorvermieter].filter((p) => p?.status !== 'FERTIG').length;
  if (offen === 3)
    return { stufe: 'UNKLAR', grund: 'Unklar, weil bisher nur die Angaben des Bewerbers vorliegen.' };
  if (belastung > BELASTUNG_NIEDRIG_BP)
    return { stufe: 'MITTEL', grund: 'Mittel, weil die Miete einen größeren Teil des Nettos braucht.' };
  return offen > 0
    ? { stufe: 'MITTEL', grund: 'Mittel, weil noch nicht alles geprüft ist.' }
    : {
        stufe: 'NIEDRIG',
        grund: 'Niedrig, weil alle Prüfungen unauffällig sind und die Miete gut zum Netto passt.',
      };
}

const RANG: Readonly<Record<RisikoStufe, number>> = { NIEDRIG: 0, MITTEL: 1, UNKLAR: 2, HOCH: 3 };

/** Prüfungen, die noch niemand angestoßen hat, mit den Kosten dafür. */
export function offenePruefungen(b: BewerberZeile): { arten: BewerberPruefung[]; kostenCent: number } {
  const arten = b.pruefungen.filter((p) => p.status === 'OFFEN').map((p) => p.art);
  return { arten, kostenCent: arten.reduce((summe, art) => summe + bewerberPruefKosten(art), 0) };
}

/** Alle Bewerber der Einheit, das kleinste Risiko zuerst, bei gleichem Risiko die kleinere Mietbelastung. */
export function bewerberZeilen(s: Spielstand, einheitId: string, kaltmieteCent: number): BewerberZeile[] {
  const zeilen = bewerberDerEinheit(s, einheitId).map((b) => {
    const pruefungen = PRUEFUNGEN.map((art) => pruefStandVon(b, art));
    const gehalt = pruefungen.find((p) => p.art === 'GEHALT');
    const basis = {
      id: b.id,
      eingang: b.eingang,
      einzug: b.sichtbar.einzug,
      beruf: b.sichtbar.beruf,
      haushalt: b.sichtbar.haushalt,
      angabeEinkommenCent: b.sichtbar.angabenEinkommenCent,
      mietbelastungBp: b.mietbelastungBp,
      geprueftEinkommenCent: gehalt?.status === 'FERTIG' ? (gehalt.wert ?? null) : null,
      pruefungen,
    };
    return { ...basis, risiko: risikoVon(basis, kaltmieteCent) };
  });
  return zeilen.sort(
    (a, b) => RANG[a.risiko.stufe] - RANG[b.risiko.stufe] || a.mietbelastungBp - b.mietbelastungBp,
  );
}

/** Erwartete Bewerber je Monat für eine Miete (aus dem Kern, gleiche Formel wie die Engine). */
export function erwartung(
  s: Spielstand,
  welt: Welt,
  einheitId: string,
  kaltmieteCent: number,
  kanal: Vermarktungskanal,
  mietart?: MietartWahl,
): number {
  const e = einheitOrNull(s, einheitId);
  const objekt = e ? s.objekte[e.objektId] : undefined;
  const region = objekt ? regionSicht(s, welt, objekt.regionId) : null;
  if (!e || !region) return 0;
  return erwarteteBewerberBp({
    kaltmieteCent: cents(kaltmieteCent),
    vergleichsmieteCent: mietgrenze(s, welt, einheitId).vergleichsmieteCent,
    leerstandBp: region.leerstandBp,
    kanal,
    schnittPunkte: schnittDerEinheit(s, einheitId)?.punkte,
    mietart,
  });
}

export function vermietungAnsicht(s: Spielstand, welt: Welt, einheitId: string): VermietungAnsicht | null {
  const einheit = einheitOrNull(s, einheitId);
  const objekt = einheit ? s.objekte[einheit.objektId] : undefined;
  if (!einheit || !objekt) return null;
  const region = regionSicht(s, welt, objekt.regionId);
  if (!region) return null;
  const grenze = mietgrenze(s, welt, einheitId);
  const kanal = einheit.inserat?.kanal ?? 'SELBST';
  const stufen = [-1_000, 0, 1_000].map((abstand) => {
    // Volle Euro, abgerundet: Sonst läge „zehn Prozent mehr“ durch die Rundung knapp über der Mietpreisbremse.
    const kalt = Math.floor((grenze.vergleichsmieteCent * (10_000 + abstand)) / 10_000 / 100) * 100;
    return {
      kaltmieteCent: kalt,
      abstandProzent: abstand / 100,
      erwartetBp: erwartung(s, welt, einheitId, kalt, kanal),
      pruefung: pruefeMiete(s, welt, einheitId, cents(kalt)),
    };
  });
  return {
    einheit,
    regionName: region.name,
    grenze,
    leerstandBp: region.leerstandBp,
    preisstufen: stufen,
    schnitt: schnittDerEinheit(s, einheitId),
    bewerber: bewerberZeilen(s, einheitId, einheit.inserat?.kaltmieteCent ?? grenze.vergleichsmieteCent),
  };
}

/** Standardwerte für den Vertrag: Kaution im gesetzlichen Höchstmaß, Betriebskosten nach Hausgeld. */
export function vertragsVorschlag(
  s: Spielstand,
  einheitId: string,
  kaltmieteCent: number,
): { kautionCent: number; bkCent: number } {
  const e = einheitOrNull(s, einheitId);
  const objekt = e ? s.objekte[e.objektId] : undefined;
  const angebot = objekt ? s.angebote[objekt.angebotId] : undefined;
  const bk = angebot ? Math.round((angebot.wahr.hausgeldCent * pw('weg.umlagequote')) / 10_000) : 0;
  return { kautionCent: Math.round((kaltmieteCent * pw('lease.kaution.max')) / 100), bkCent: bk };
}

export { maklerkosten };
