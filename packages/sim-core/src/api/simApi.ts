/**
 * Öffentliche Schnittstelle des Kerns für regelbasierte Spieler (Strategie-Bots, 02 §4.1, Z16): nur die Sicht, die auch ein
 * Mensch hat. Der Typ `SimSicht` enthält weder die verdeckte Wahrheit der Angebote (`wahr`, `verkaeufer`) noch die der Bewerber
 * (`latent`) noch den Zufall; Bots rufen `sicht()` und `tue()`, mehr gibt es nicht (Typtest in `simApi.test.ts`, INV-09).
 */
import { type DealSicht, dealIds, dealSicht } from '../akquise/select.ts';
import { anwenden, type BefehlDaten, befehl, type Fehler, validieren } from '../befehle/befehle.ts';
import { sichtSpieler } from '../bewertung/sichten.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { type AngebotSicht, angebotSichten } from '../projektion/spielerSicht.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { aktiverVorgang } from '../verkauf/select.ts';
import type { Verkaufsvorgang } from '../verkauf/typen.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';

export interface SimObjekt {
  id: string;
  /** Mitte deiner Wertsicht (nie der wahre Wert). */
  wertMitteCent: number | null;
  restschuldCent: number;
  vorgang: Verkaufsvorgang | null;
  /** Ein gültiges Gutachten liegt vor oder ist bestellt. */
  gutachtenGueltig: boolean;
}

export interface SimAntrag {
  id: string;
  dealId: string;
  status: string;
  zusage: boolean;
}

export interface SimSicht {
  monat: MonthIndex;
  giroCent: number;
  apFrei: number;
  angebote: AngebotSicht[];
  deals: DealSicht[];
  objekte: SimObjekt[];
  antraege: SimAntrag[];
}

export interface SimApi {
  sicht: () => SimSicht;
  /** Wendet einen Befehl an; liefert den Fehler oder null. */
  tue: (daten: BefehlDaten) => Fehler | null;
  /** Ein Monat weiter (Monatsabschluss). */
  weiter: () => void;
  /** Prüfsumme des Zustands (Determinismus). */
  pruefsumme: () => string;
  /** Verletzte Invarianten (leer = alles gut). */
  invarianten: () => string[];
  /**
   * Metrik für den Harness, nicht für Bots gedacht: Girokonto plus Mitte der Wertsicht aller Objekte minus Restschulden
   * (liest nie die Wahrheit).
   */
  nettoCent: () => number;
}

export function erzeugeSimApi(start: Spielstand, welt: Welt): SimApi {
  let s = start;
  const gutachtenGueltigFuer = (objektId: string) =>
    Object.values(s.verkauf.gutachten).some(
      (g) => g.objektId === objektId && s.uhr.monat < g.beauftragt + 12,
    );
  const wertSicht = (objektId: string): number | null => {
    const o = s.objekte[objektId];
    if (!o) return null;
    return sichtSpieler(s, regionStatisch(welt, o.regionId), objektId)?.mitteCent ?? null;
  };
  const restschuld = (objektId: string) =>
    Object.values(s.darlehen)
      .filter((d) => d.objektId === objektId && d.status === 'AUSGEZAHLT')
      .reduce((a, d) => a + d.restschuldCent, 0);
  return {
    sicht: () => ({
      monat: s.uhr.monat,
      giroCent: s.konten.giroCent,
      apFrei: s.zeit.apFrei,
      angebote: Object.keys(s.regionen)
        .sort()
        .flatMap((r) => angebotSichten(s, r)),
      deals: dealIds(s).map((id) => dealSicht(s, id, welt)),
      objekte: Object.keys(s.objekte)
        .sort()
        .map((id) => ({
          id,
          wertMitteCent: wertSicht(id),
          restschuldCent: restschuld(id),
          vorgang: aktiverVorgang(s, id) ?? null,
          gutachtenGueltig: gutachtenGueltigFuer(id),
        })),
      antraege: Object.keys(s.bank.antraege)
        .sort()
        .map((id) => {
          const k = s.bank.antraege[id];
          return {
            id,
            dealId: k?.dealId ?? '',
            status: k?.status ?? '',
            zusage: k?.entscheidung?.typ === 'ZUSAGE',
          };
        }),
    }),
    tue: (daten) => {
      const b = befehl(s, daten);
      const f = validieren(s, b, welt);
      if (f) return f;
      s = anwenden(s, b, welt);
      return null;
    },
    weiter: () => {
      s = monatsSchritt(s, welt);
    },
    pruefsumme: () => pruefsumme(s),
    invarianten: () => pruefeInvarianten(s),
    nettoCent: () =>
      s.konten.giroCent +
      Object.keys(s.objekte).reduce((a, id) => a + (wertSicht(id) ?? 0) - restschuld(id), 0),
  };
}
