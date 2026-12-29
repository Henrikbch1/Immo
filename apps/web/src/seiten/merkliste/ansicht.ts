/**
 * Ansicht der Merkliste (03 S-16, Z7 T10): je gemerktes Angebot Status, Preisänderung seit dem Merken (AK-S16-1),
 * Prüfstand und Notiz. Liest nur die Spielersicht und den Merkeintrag, nie `wahr` (INV-09).
 */
import { gemerkteIds, type Spielstand, spielerSicht, type Welt } from '@immo/sim-core';
import { euro, monatLang } from '../../spiel/texte.ts';
import { geprueftAnzahl } from '../expose/ansicht.ts';
import { angebotTitel } from '../markt/ansicht.ts';

export type VerfuegbarStatus = 'VERFUEGBAR' | 'WEGGEKAUFT' | 'ZURUECKGEZOGEN';

export interface MerkZeile {
  angebotId: string;
  titel: string;
  preisCent: number;
  preisBeimMerkenCent: number;
  /** Aktueller Preis minus Preis beim Merken, negativ = günstiger. */
  deltaCent: number;
  /** „Preis gesenkt um 5.000 € seit dem Merken im März 2027“ oder „Preis unverändert seit dem Merken“. */
  preisText: string;
  status: VerfuegbarStatus;
  statusText: string;
  /** Hinweis bei verkauften Angeboten, sonst `null`. */
  hinweis: string | null;
  gemerktText: string;
  pruefText: string;
  notiz: string;
}

const STATUS_TEXT: Readonly<Record<VerfuegbarStatus, string>> = {
  VERFUEGBAR: 'noch verfügbar',
  WEGGEKAUFT: 'verkauft',
  ZURUECKGEZOGEN: 'zurückgezogen',
};

const HINWEIS: Readonly<Record<VerfuegbarStatus, string | null>> = {
  VERFUEGBAR: null,
  WEGGEKAUFT: 'Ein anderer Käufer hat dieses Angebot gekauft. Du kannst nachlesen, was du geprüft hast.',
  ZURUECKGEZOGEN:
    'Der Verkäufer hat dieses Angebot vom Markt genommen. Du kannst nachlesen, was du geprüft hast.',
};

export function merklisteAnsicht(s: Spielstand, welt: Welt | null): MerkZeile[] {
  const zeilen = gemerkteIds(s).map((id): MerkZeile => {
    const eintrag = s.merkliste[id];
    const sicht = spielerSicht(s, id);
    const region = welt?.regionen.find((r) => r.id === sicht.regionId)?.name ?? sicht.regionId;
    const delta = sicht.preisCent - (eintrag?.preisBeimMerkenCent ?? sicht.preisCent);
    const seit = monatLang(eintrag?.seit ?? s.uhr.monat);
    const { geprueft, gesamt } = geprueftAnzahl(sicht);
    const status = sicht.status === 'AKTIV' ? 'VERFUEGBAR' : sicht.status;
    return {
      angebotId: id,
      titel: `${angebotTitel(sicht)}, ${region}`,
      preisCent: sicht.preisCent,
      preisBeimMerkenCent: eintrag?.preisBeimMerkenCent ?? sicht.preisCent,
      deltaCent: delta,
      preisText:
        delta === 0
          ? `Preis unverändert seit dem Merken im ${seit}.`
          : delta < 0
            ? `Preis gesenkt um ${euro(-delta, true)} seit dem Merken im ${seit}.`
            : `Preis erhöht um ${euro(delta, true)} seit dem Merken im ${seit}.`,
      status,
      statusText: STATUS_TEXT[status],
      hinweis: HINWEIS[status],
      gemerktText: `Gemerkt im ${seit}.`,
      pruefText: `${geprueft} von ${gesamt} Merkmalen geprüft.`,
      notiz: eintrag?.notiz ?? '',
    };
  });
  // Noch verfügbare zuerst, innerhalb davon die zuletzt gemerkten.
  return zeilen.sort(
    (a, b) =>
      Number(a.status !== 'VERFUEGBAR') - Number(b.status !== 'VERFUEGBAR') ||
      (s.merkliste[b.angebotId]?.seit ?? 0) - (s.merkliste[a.angebotId]?.seit ?? 0) ||
      (a.angebotId < b.angebotId ? -1 : 1),
  );
}
