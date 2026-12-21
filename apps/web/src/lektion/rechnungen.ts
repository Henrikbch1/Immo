/**
 * Rechnungen der Lektionen (Z20 T3): eine feste Liste von Kernfunktionen aus `@immo/sim-core`. Die Lektion selbst
 * rechnet nichts; hier wird nur der Fall in die Eingaben der Kernfunktion übersetzt und das Ergebnis beschriftet.
 * Jede Zeile mit Schlüssel ist eine Kennzahl und öffnet die Erklär-Karte.
 */
import type { FallFeld, KernFunktion } from '@immo/content';
import {
  ALLE_PARAMETER,
  type AngebotSicht,
  anschlussMehrbelastungJahr,
  BEISPIELOBJEKT,
  type Bundesland,
  bankAnsatz,
  bankMindestrendite,
  beleihungsauslauf,
  beleihungswert,
  bierdeckel,
  bp,
  cashflowKaskade,
  cents,
  eigenkapitalrendite,
  eur,
  jahrVon,
  type KalkulationsEingabe,
  type Kennzahl,
  kalkuliere,
  PARAMETER,
  profilMitte,
  type RegionStatisch,
  startMonat,
  vergleicheRechtsformen,
} from '@immo/sim-core';
import { formatEuro, formatJahreMonate, formatProzentAusBp, formatZahl } from '@immo/ui';
import { AMPEL, kalkulationsEingabeAus } from '../seiten/kalkulator/ansicht.ts';
import { vorbelegungAusSicht } from '../seiten/kalkulator/vorbelegung.ts';

export type Fall = Record<FallFeld, number> & { bundesland: Bundesland; baujahr: number };

const ZINS = PARAMETER['darlehen.sollzins.beispiel2026'].wert;
const TILGUNG = PARAMETER['darlehen.anfangstilgung.standard'].wert;
/** Anschlusszins im Beispiel: Zins plus Zinsschock der Stresstest-Voreinstellung (2 Prozentpunkte). */
const ZINSSCHOCK = ALLE_PARAMETER['stress.voreinstellung.zinsBp'].wert as number;

/** Beispiel für die Lektion Privat oder GmbH (Z22): Überschuss aus Vermietung und übriges Einkommen in Euro (DESIGN). */
const BEISPIEL_UEBERSCHUSS = 30_000;
const BEISPIEL_EINKOMMEN = 60_000;

/** Beispielfall der Akademie: das Beispielobjekt des Kalkulators (Bremen, 65 m², 200.000 €). */
export const BEISPIEL_FALL: Fall = {
  kaufpreis: BEISPIELOBJEKT.kaufpreis / 100,
  mieteMonat: BEISPIELOBJEKT.mieteMonat / 100,
  flaeche: BEISPIELOBJEKT.flaeche,
  nichtUmlagefaehigMonat: BEISPIELOBJEKT.hausgeldNichtUmlagefaehigMonat / 100,
  eigenkapital: BEISPIELOBJEKT.eigenkapital / 100,
  zinsBp: ZINS,
  tilgungBp: TILGUNG,
  anschlusszinsBp: ZINS + ZINSSCHOCK,
  leerstandMonate: 0,
  ueberschussJahr: BEISPIEL_UEBERSCHUSS,
  einkommenJahr: BEISPIEL_EINKOMMEN,
  bundesland: BEISPIELOBJEKT.bundesland,
  baujahr: BEISPIELOBJEKT.baujahr,
};

export interface RechenZeile {
  titel: string;
  wert: string;
  /** Schlüssel der Kennzahl in `kennzahlen` (Erklär-Karte). */
  schluessel?: string;
}

export interface Rechenergebnis {
  zeilen: RechenZeile[];
  kennzahlen: Record<string, Kennzahl>;
  /** Einordnung in Worten, etwa die Stufe des Bierdeckels. */
  hinweis?: string;
}

function eingabe(f: Fall): KalkulationsEingabe {
  return {
    kaufpreis: eur(f.kaufpreis),
    flaeche: f.flaeche,
    mieteMonat: eur(f.mieteMonat),
    hausgeldMonat: eur(f.nichtUmlagefaehigMonat),
    hausgeldNichtUmlagefaehigMonat: eur(f.nichtUmlagefaehigMonat),
    bundesland: f.bundesland,
    baujahr: f.baujahr,
    maklerSatz: null,
    eigenkapital: eur(f.eigenkapital),
    sollzins: bp(f.zinsBp),
    anfangstilgung: bp(f.tilgungBp),
    zinsbindungJahre: 10,
  };
}

const euro = (c: number) => formatEuro(c, { ganz: true });
const proz = (b: number) => formatProzentAusBp(b, 1);
const k = (titel: string, x: Kennzahl, fmt: (n: number) => string): RechenZeile => ({
  titel,
  wert: fmt(x.wert),
  schluessel: x.schluessel,
});
const alle = (...ks: Kennzahl[]): Record<string, Kennzahl> =>
  Object.fromEntries(ks.map((x) => [x.schluessel, x]));

export function rechne(funktion: KernFunktion, f: Fall): Rechenergebnis {
  const e = eingabe(f);
  switch (funktion) {
    case 'BIERDECKEL': {
      const b = bierdeckel({ kaufpreis: e.kaufpreis, mieteMonat: e.mieteMonat, flaeche: e.flaeche });
      return {
        zeilen: [
          k('Jahresnettokaltmiete', b.jahresmiete, euro),
          k('Bruttomietrendite', b.bruttorendite, proz),
          k('Kaufpreisfaktor', b.faktor, (n) => formatZahl(n, 1)),
        ],
        kennzahlen: alle(b.jahresmiete, b.bruttorendite, b.faktor),
        hinweis: `${AMPEL[b.stufe].titel}: ${AMPEL[b.stufe].text}`,
      };
    }
    case 'NETTORENDITE': {
      const r = kalkuliere(e);
      return {
        zeilen: [
          k('Bruttomietrendite', r.bierdeckel.bruttorendite, proz),
          k('Nicht umlagefähige Kosten im Jahr', r.nuKostenJahr, euro),
          k('Gesamtkaufkosten', r.gesamtkosten, euro),
          k('Nettomietrendite', r.nettorendite, proz),
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'KAUFNEBENKOSTEN': {
      const r = kalkuliere(e);
      return {
        zeilen: [
          k('Grunderwerbsteuer', r.knk.grest, euro),
          k('Notar und Grundbuch', r.knk.notarGrundbuch, euro),
          k('Kaufnebenkosten gesamt', r.knk.summe, euro),
          { titel: 'Dein Eigenkapital', wert: euro(e.eigenkapital) },
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'KASKADE': {
      const r = kalkuliere(e);
      return {
        zeilen: [
          k('Operativer Cashflow im Jahr', r.kaskade.operativ, euro),
          k('Zinsen im ersten Jahr', r.zinsJahr1, euro),
          k('Tilgung im ersten Jahr', r.tilgungJahr1, euro),
          k('Cashflow vor Steuern im Jahr', r.kaskade.nachFinanzierung, euro),
          k('Nach Rücklagen im Jahr', r.kaskade.liquiditaetNachRuecklagen, euro),
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'RATE': {
      const r = kalkuliere(e);
      const z = r.darlehensplan?.plan[0];
      return {
        zeilen: [
          k('Darlehen', r.darlehen, euro),
          { titel: 'Rate im Monat', wert: euro(r.darlehensplan?.monatsrate ?? 0) },
          { titel: 'davon Zins im ersten Monat', wert: euro(z?.zins ?? 0) },
          { titel: 'davon Tilgung im ersten Monat', wert: euro(z?.tilgung ?? 0) },
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'RESTSCHULD': {
      const r = kalkuliere(e);
      const p = r.darlehensplan;
      return {
        zeilen: [
          k('Darlehen', r.darlehen, euro),
          { titel: 'Zinsen in zehn Jahren', wert: euro(p?.zinsenInZinsbindung ?? 0) },
          { titel: 'Getilgt in zehn Jahren', wert: euro(p?.tilgungInZinsbindung ?? 0) },
          { titel: 'Restschuld nach zehn Jahren', wert: euro(p?.restschuldEndeZinsbindung ?? 0) },
          {
            titel: 'Schuldenfrei nach',
            wert: p?.laufzeitMonate
              ? formatJahreMonate(p.laufzeitMonate)
              : 'nie, die Rate deckt die Zinsen nicht',
          },
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'ANSCHLUSS': {
      const r = kalkuliere(e);
      const rest = cents(r.darlehensplan?.restschuldEndeZinsbindung ?? 0);
      const mehr = anschlussMehrbelastungJahr(rest, bp(f.zinsBp), bp(f.anschlusszinsBp));
      return {
        zeilen: [
          { titel: 'Restschuld nach zehn Jahren', wert: euro(rest) },
          { titel: 'Zins heute', wert: proz(f.zinsBp) },
          { titel: 'Zins für den Anschluss', wert: proz(f.anschlusszinsBp) },
          { titel: 'Mehr Zinsen im Jahr nach der Bindung', wert: euro(mehr) },
          k('Cashflow vor Steuern im Jahr heute', r.kaskade.nachFinanzierung, euro),
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'HEBEL': {
      const r = kalkuliere(e);
      const ek = eigenkapitalrendite(r, e.eigenkapital);
      return {
        zeilen: [
          k('Rendite ohne Kredit (Nettomietrendite)', r.nettorendite, proz),
          { titel: 'Sollzins', wert: proz(f.zinsBp) },
          { titel: 'Eingesetztes Eigenkapital', wert: euro(e.eigenkapital) },
          k('Eigenkapitalrendite vor Steuern', ek, proz),
        ],
        kennzahlen: { ...r.kennzahlen, [ek.schluessel]: ek },
      };
    }
    case 'BANK_MINDESTRENDITE': {
      const w = profilMitte('A');
      const b = bierdeckel({ kaufpreis: e.kaufpreis, mieteMonat: e.mieteMonat, flaeche: e.flaeche });
      const min = bankMindestrendite(w.stresszinsBp, bp(10_000 - w.mietAnrechnungBp));
      return {
        zeilen: [
          { titel: 'Prüfzins einer typischen Bank', wert: proz(w.stresszinsBp) },
          { titel: 'Angerechnete Miete', wert: proz(w.mietAnrechnungBp) },
          { titel: 'Bruttorendite, die die Bank mindestens braucht', wert: proz(min) },
          k('Bruttomietrendite dieser Wohnung', b.bruttorendite, proz),
        ],
        kennzahlen: alle(b.jahresmiete, b.bruttorendite),
      };
    }
    case 'BELEIHUNG': {
      const r = kalkuliere(e);
      const ansatz = bankAnsatz(profilMitte('A'), 1, 'A');
      const bw = beleihungswert(e.kaufpreis, ansatz);
      const auslauf = beleihungsauslauf(cents(r.darlehen.wert), bw);
      return {
        zeilen: [
          { titel: 'Kaufpreis als Marktwert', wert: euro(e.kaufpreis) },
          k('Beleihungswert', bw, euro),
          k('Darlehen', r.darlehen, euro),
          k('Beleihungsauslauf', auslauf, proz),
        ],
        kennzahlen: { ...r.kennzahlen, ...alle(bw, auslauf) },
      };
    }
    case 'LEERSTAND': {
      const r = kalkuliere(e);
      const ausfall = cents(eur(f.mieteMonat) * f.leerstandMonate);
      const mit = cashflowKaskade({
        nettokaltmieteJahr: r.bierdeckel.jahresmiete,
        mietausfallJahr: ausfall,
        nuKostenJahr: r.nuKostenJahr,
        zinsJahr: r.zinsJahr1,
        tilgungJahr: r.tilgungJahr1,
      });
      return {
        zeilen: [
          { titel: 'Monate ohne Miete', wert: formatZahl(f.leerstandMonate) },
          k('Cashflow vor Steuern ohne Leerstand', r.kaskade.nachFinanzierung, euro),
          { titel: 'Cashflow vor Steuern mit Leerstand', wert: euro(mit.nachFinanzierung.wert) },
        ],
        kennzahlen: r.kennzahlen,
      };
    }
    case 'RECHTSFORM': {
      const basis = {
        jahr: jahrVon(startMonat()),
        ueberschussCent: eur(f.ueberschussJahr),
        zveUebrigCent: eur(f.einkommenJahr),
        splitting: false,
        hebesatzBp: bp(ALLE_PARAMETER['tax.gewst.hebesatz.standard'].wert),
        kuerzung: true,
      };
      const [privat, gmbh] = vergleicheRechtsformen({ ...basis, ausschuettungBp: bp(0) });
      const [, aus] = vergleicheRechtsformen({ ...basis, ausschuettungBp: bp(10_000) });
      if (!privat || !gmbh || !aus) return { zeilen: [], kennzahlen: {} };
      const ps = privat.kennzahlen['rechtsform.privat.steuer'];
      const gs = gmbh.kennzahlen['rechtsform.gmbh.steuerGesamt'];
      return {
        zeilen: [
          { titel: 'Überschuss aus Vermietung', wert: euro(eur(f.ueberschussJahr)) },
          ...(ps ? [k('Mehrsteuer privat', ps, euro)] : []),
          ...(gs ? [k('Steuern der GmbH', gs, euro)] : []),
          { titel: 'Laufende Kosten der GmbH', wert: euro(gmbh.kostenCent) },
          { titel: 'Bleibt privat', wert: euro(privat.nachSteuerCent) },
          { titel: 'Bleibt in der GmbH', wert: euro(gmbh.nachSteuerCent) },
          { titel: 'Käme bei dir an, wenn die GmbH alles ausschüttet', wert: euro(aus.davonPrivatCent) },
        ],
        kennzahlen: { ...privat.kennzahlen, ...gmbh.kennzahlen },
      };
    }
  }
}

/** Format eines Fallfelds für Regler und Zusammenfassung. */
export function fallWert(feld: FallFeld, wert: number): string {
  if (feld.endsWith('Bp')) return formatProzentAusBp(wert, 1);
  if (feld === 'flaeche') return `${formatZahl(wert)} m²`;
  if (feld === 'leerstandMonate') return `${formatZahl(wert)} ${wert === 1 ? 'Monat' : 'Monate'}`;
  return formatEuro(wert * 100, { ganz: true });
}

/**
 * „Mit meinen Zahlen rechnen“: der Fall aus einem Angebot der Spieler-Sicht (bestes Wissen wie im Kalkulator, INV-09).
 * Zins und Tilgung bleiben aus dem Beispiel, wenn das Angebot sie nicht kennt. `null`, wenn die Werte nicht reichen.
 */
export function fallAusSicht(sicht: AngebotSicht, region: RegionStatisch | undefined): Fall | null {
  const v = vorbelegungAusSicht(sicht, region);
  const e = kalkulationsEingabeAus(v.eingabe);
  if (!e) return null;
  return {
    kaufpreis: Math.round(e.kaufpreis / 100),
    mieteMonat: Math.round(e.mieteMonat / 100),
    flaeche: Math.round(e.flaeche),
    nichtUmlagefaehigMonat: Math.round(e.hausgeldNichtUmlagefaehigMonat / 100),
    eigenkapital: Math.round(e.eigenkapital / 100),
    zinsBp: e.sollzins,
    tilgungBp: e.anfangstilgung,
    anschlusszinsBp: e.sollzins + 200,
    leerstandMonate: 0,
    ueberschussJahr: BEISPIEL_UEBERSCHUSS,
    einkommenJahr: BEISPIEL_EINKOMMEN,
    bundesland: e.bundesland,
    baujahr: e.baujahr,
  };
}
