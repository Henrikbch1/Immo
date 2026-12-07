/**
 * Berechnung der Nebenkostenabrechnung eines Mietvertrags (02 §2.9, 12 §2.6 bis §2.8): Positionen aus dem Hauptbuch
 * (INV-04), Prüfkette je Position, CO₂-Anteil des Vermieters, Fehlerwurf und Saldo. Reine Funktion ohne Zustand; der
 * Zufall kommt als Funktion herein (Strom `OPEX`), ohne Zufall gibt es die Vorschau ohne Fehlerwurf.
 */

import { qualitaetsMinderungBp } from '../dienstleister/qualitaet.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { archetypKgx10, co2Aufteilung, co2PreisCentJeT } from './co2.ts';
import { kuerze } from './heizkosten.ts';
import { BETRKV_KATALOG } from './katalog.ts';
import { pruefePosition } from './pruefkette.ts';
import type {
  AbrFehler,
  BetriebskostenVereinbarung,
  KostenArt,
  Nebenkostenabrechnung,
  NkaModus,
  NkaPosition,
  PruefKontext,
} from './typen.ts';

const EINS = 10_000;

export interface KostenZeile {
  art: KostenArt;
  /** Kosten in den Mietmonaten, positiv. */
  kostenCent: Cents;
}

export interface AbrechnungsEingabe {
  id: string;
  jahr: number;
  von: MonthIndex;
  bis: MonthIndex;
  /** Letzter fristwahrender Zugangsmonat. */
  frist: MonthIndex;
  /** Frühester möglicher Zugangsmonat bei Versand im Erstellungsmonat. */
  fruehesterZugang: MonthIndex;
  kosten: readonly KostenZeile[];
  vorauszahlungCent: Cents;
  leerstandCent: Cents;
  vertrag: BetriebskostenVereinbarung;
  einheit: { flaecheM2x100: number; baujahr: number };
  modus: NkaModus;
  /** Zahl der bereits zugegangenen Abrechnungen des Spielers (Erfahrung senkt die Fehlerrate). */
  erfahrung: number;
  /** Qualität des Dienstleisters, der die Abrechnung übernimmt (Z13); ohne Angabe rechnest du selbst. */
  qualitaetBp?: number | undefined;
  /** Strom `OPEX` (Schlüssel werden angehängt); `null` für die Vorschau ohne Fehlerwurf. */
  zufall: ((...schluessel: (string | number)[]) => Zufall) | null;
}

export type AbrechnungsErgebnis = Pick<
  Nebenkostenabrechnung,
  | 'positionen'
  | 'vorauszahlungCent'
  | 'kostenCent'
  | 'umlageCent'
  | 'gefordertCent'
  | 'saldoCent'
  | 'nachforderungCent'
  | 'guthabenCent'
  | 'co2'
  | 'eigentuemerCent'
  | 'leerstandCent'
  | 'fehler'
  | 'mietmonate'
>;

/** Fehlerrate je Position in bp: Basis mal Komplexität, gemindert durch Erfahrung (höchstens `opex.fehler.erfahrung.max`). */
export function fehlerRateBp(art: KostenArt, erfahrung: number, qualitaetBp?: number): number {
  let faktor = pw('opex.fehler.komplexitaet.weg'); // alle Positionen einer ETW kommen aus der WEG-Abrechnung (x100)
  if (art === 'HAUSWART' || art === 'SONSTIGE')
    faktor = Math.round((faktor * pw('opex.fehler.komplexitaet.nr17')) / 100);
  const roh = (pw('opex.fehler.basisrate') * faktor) / 100;
  return roundHalfAwayFromZero((roh * (EINS - erfahrungsMinderungBp(erfahrung, qualitaetBp))) / EINS);
}

/** Minderung einer Fehlerrate durch Erfahrung in bp: je Abrechnung `opex.fehler.erfahrung.je`, gedeckelt. */
export function erfahrungsMinderungBp(erfahrung: number, qualitaetBp?: number): number {
  const eigene = Math.min(erfahrung * pw('opex.fehler.erfahrung.je'), pw('opex.fehler.erfahrung.max'));
  // Übernimmt ein Dienstleister die Abrechnung (Z13), gilt die bessere von Erfahrung und Qualität.
  return qualitaetBp === undefined ? eigene : Math.max(eigene, qualitaetsMinderungBp(qualitaetBp));
}

export function berechneAbrechnung(e: AbrechnungsEingabe): AbrechnungsErgebnis {
  const mietmonate = e.bis - e.von + 1;
  const formellOk = { zeitraumMonate: mietmonate, fristVerpasst: false, mindestangaben: true };
  const heizBasis = e.kosten.find((k) => k.art === 'HEIZUNG')?.kostenCent ?? 0;

  // CO₂: spezifische Emission aus dem Baujahr, anteilig für die Mietmonate; Vermieteranteil mindert die Heizkosten.
  let co2: AbrechnungsErgebnis['co2'];
  let co2VermieterCent = 0;
  if (heizBasis > 0) {
    const kgx10 = archetypKgx10(e.einheit.baujahr).kgx10;
    const gramm = roundHalfAwayFromZero((kgx10 * e.einheit.flaecheM2x100 * mietmonate) / 12);
    const r = co2Aufteilung({
      gramm,
      flaecheM2x100: e.einheit.flaecheM2x100,
      zeitraumMonate: mietmonate,
      preisCentJeT: co2PreisCentJeT(e.jahr).centJeT,
      periodeEnde: e.bis,
    });
    co2VermieterCent = Math.min(r.vermieterCent, heizBasis);
    co2 = {
      kgJeM2x10: r.kgJeM2x10,
      stufe: r.stufe,
      vermieterBp: r.vermieterBp,
      kostenCent: r.kostenCent,
      vermieterCent: cents(co2VermieterCent),
    };
  }

  const basisKontext = (formell: PruefKontext['formell']): PruefKontext => ({
    periodeBeginn: e.von,
    periodeEnde: e.bis,
    verbrauchErfasst: true,
    fernablesbar: true,
    warmwasserGetrennt: true,
    // Alle Kosten stammen aus dem Hausgeld einer Eigentumswohnung (Z10): der WEG-Schlüssel ist zulässig.
    wegWohnung: true,
    // Die WEG-Abrechnung weist die CO₂-Aufteilung nicht aus; wer sie ungeprüft weitergibt, kürzt sich die Heizkosten.
    co2Ausgewiesen: e.modus === 'PRUEFEN',
    formell,
  });

  // Formelle Prüfung: Zeitraum, Frist (frühester Zugang), Mindestangaben (Wurf, nur beim Selbsterstellen).
  const formellWurf = e.zufall ? e.zufall('formell', e.id).zahl(0) * EINS : EINS;
  const mindestangaben =
    formellWurf >=
    (pw('opex.fehler.formell') * (EINS - erfahrungsMinderungBp(e.erfahrung, e.qualitaetBp))) / EINS;
  const formell = {
    zeitraumMonate: mietmonate,
    fristVerpasst: e.fruehesterZugang > e.frist,
    mindestangaben,
  };
  const formellUnwirksam =
    formell.fristVerpasst || formell.zeitraumMonate > pw('opex.fristen.zeitraumMax') || !mindestangaben;

  const positionen: NkaPosition[] = [];
  const fehler: AbrFehler[] = [];
  for (const k of e.kosten) {
    const eintrag = BETRKV_KATALOG[k.art];
    const pos = { id: k.art, art: k.art, betragCent: k.kostenCent, schluessel: eintrag.schluessel };
    const sachlich = pruefePosition(pos, e.vertrag, basisKontext(formellOk));
    const ergebnis = pruefePosition(pos, e.vertrag, basisKontext(formell));
    let umlage: number = 0;
    if (sachlich.umlagefaehig) {
      let basis: number = k.kostenCent;
      if (k.art === 'HEIZUNG') basis = Math.max(0, basis - co2VermieterCent);
      if (k.art === 'HAUSWART')
        basis = basis - roundHalfAwayFromZero((basis * pw('opex.hauswart.abzug')) / EINS);
      umlage = sachlich.kuerzungBp ? kuerze(cents(basis), sachlich.kuerzungBp).restCent : basis;
    }
    let gefordert: number = e.modus === 'EINSZUEINS' ? k.kostenCent : umlage;
    let fehlerhaft = false;
    if (e.modus === 'PRUEFEN' && umlage > 0 && e.zufall) {
      const wurf = e.zufall('fehler', e.id, k.art).zahl(0) * EINS;
      if (wurf < fehlerRateBp(k.art, e.erfahrung, e.qualitaetBp)) {
        fehlerhaft = true;
        gefordert = umlage + roundHalfAwayFromZero((umlage * pw('opex.fehler.anteil')) / EINS);
      }
    }
    if (gefordert > umlage) {
      const klasse: AbrFehler['klasse'] = fehlerhaft
        ? 'MATERIELL'
        : !sachlich.umlagefaehig
          ? 'WEG_UEBERNAHME'
          : sachlich.code === 'HEIZKOSTEN_REGEL'
            ? 'HKV_CO2'
            : 'WEG_UEBERNAHME';
      fehler.push({ klasse, positionId: k.art, zuVielCent: cents(gefordert - umlage) });
    }
    positionen.push({
      id: k.art,
      art: k.art,
      ...(eintrag.nr !== null ? { betrkvNr: eintrag.nr } : {}),
      kostenCent: k.kostenCent,
      gefordertCent: cents(gefordert),
      umlageCent: cents(umlage),
      schluessel: eintrag.schluessel,
      ergebnis,
      ...(fehlerhaft ? { fehlerhaft: true as const } : {}),
    });
  }
  if (co2 && co2VermieterCent > 0) {
    // Der Vermieteranteil ist Teil der Heizkosten und bleibt beim Eigentümer; er steht zur Erklärung als eigene Zeile.
    positionen.push({
      id: 'CO2_VERMIETER',
      art: 'CO2_VERMIETER',
      kostenCent: cents(co2VermieterCent),
      gefordertCent: cents(0),
      umlageCent: cents(0),
      schluessel: 'FLAECHE',
      ergebnis: pruefePosition(
        {
          id: 'CO2_VERMIETER',
          art: 'CO2_VERMIETER',
          betragCent: cents(co2VermieterCent),
          schluessel: 'FLAECHE',
        },
        e.vertrag,
        basisKontext(formell),
      ),
    });
  }
  if (!mindestangaben) fehler.push({ klasse: 'FORMELL', zuVielCent: cents(0) });

  // Die CO₂-Zeile ist keine zusätzliche Kostenposition (der Betrag steckt in den Heizkosten).
  const echte = positionen.filter((p) => p.art !== 'CO2_VERMIETER');
  const kosten = echte.reduce((a, p) => a + p.kostenCent, 0);
  const umlage = echte.reduce((a, p) => a + p.umlageCent, 0);
  const gefordert = echte.reduce((a, p) => a + p.gefordertCent, 0);
  const saldo = gefordert - e.vorauszahlungCent;
  return {
    positionen,
    vorauszahlungCent: e.vorauszahlungCent,
    kostenCent: cents(kosten),
    umlageCent: cents(umlage),
    gefordertCent: cents(gefordert),
    saldoCent: formellUnwirksam ? Math.min(saldo, 0) : saldo,
    nachforderungCent: cents(formellUnwirksam ? 0 : Math.max(0, saldo)),
    guthabenCent: cents(Math.max(0, -saldo)),
    ...(co2 ? { co2 } : {}),
    eigentuemerCent: cents(kosten - umlage + e.leerstandCent),
    leerstandCent: e.leerstandCent,
    fehler,
    mietmonate,
  };
}
