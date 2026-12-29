/**
 * Ansicht der Checkpoints (Z18 T4, 03 S-03 und O-08): jede Zeile nennt Datum und Anlass und trägt das Ziel des Knopfs
 * „Zurück zum Entscheidungspunkt (Mär. 2027, vor Beurkundung)“. Reine Funktion, damit Text und Reihenfolge getestet sind.
 */
import type { BefehlTyp, CheckpointAnlass, Keyframe, MonthIndex, Spielstand } from '@immo/sim-core';
import { checkpointsAktiv, checkpointsVon } from '@immo/sim-core';
import { euro, monatKurz } from '../spiel/texte.ts';

const NAME: Partial<Record<BefehlTyp, string>> = {
  besichtigungBuchen: 'Besichtigung',
  stelleAnsehen: 'Rundgang',
  genauerHinsehen: 'Rundgang',
  dokumentLesen: 'Unterlagen',
  frageStellen: 'Telefonat',
  selbstEinziehen: 'Einzug',
  lebensereignis: 'Entscheidung im Alltag',
  ausziehen: 'Auszug',
  unterlagenAnfordern: 'Unterlagenanforderung',
  gutachterBestellen: 'Bestellung des Gutachters',
  kaufangebot: 'Kaufangebot',
  kreditanfrage: 'Kreditanfrage',
  beurkunden: 'Beurkundung',
  gegenangebotAnnehmen: 'Annahme des Gegenangebots',
  bewerberPruefen: 'Bewerberprüfung',
  gutachtenBeauftragen: 'Gutachten',
  angebotAnnehmen: 'Annahme eines Gebots',
  verkaufAbbrechen: 'Abbruch des Verkaufs',
};

export interface CheckpointZeile {
  /** Nummer unter den Checkpoints (alt zuerst), so wie `zurueckZuCheckpoint` sie erwartet. */
  nr: number;
  monat: MonthIndex;
  /** Kurzer Anlass: „vor Beurkundung“, „Jahresbeginn“. */
  anlass: string;
  /** Das Angebot, falls der Anlass eines hat: „Wohnung, 52 m², 120.000 €“. */
  objekt: string | null;
  /** Beschriftung des Knopfs mit Ziel und Datum (AK-O08-5). */
  knopf: string;
}

function angebotText(stand: Spielstand, id: string | undefined): string | null {
  const a = id ? stand.angebote[id] : undefined;
  if (!a) return null;
  const art = a.objektart === 'MFH' ? 'Mehrfamilienhaus' : 'Wohnung';
  return `${art}, ${Math.round(a.wahr.flaecheM2x100 / 100)} m², ${euro(a.preisCent, true)}`;
}

export function anlassText(a: CheckpointAnlass): string {
  if (a.art === 'JAHRESBEGINN') return 'Jahresbeginn';
  return `vor ${(a.befehlTyp ? NAME[a.befehlTyp] : undefined) ?? 'einer Entscheidung'}`;
}

/** Checkpoints des laufenden Spiels, neuester zuerst (der letzte Entscheidungspunkt steht oben). */
export function checkpointZeilen(keyframes: readonly Keyframe[]): CheckpointZeile[] {
  return checkpointsVon(keyframes)
    .map((k, nr): CheckpointZeile => {
      const anlass = k.anlass as CheckpointAnlass;
      const objekt = angebotText(k.stand, anlass.angebotId);
      return {
        nr,
        monat: k.monat,
        anlass: anlassText(anlass),
        objekt,
        knopf: `Zurück zum Entscheidungspunkt (${monatKurz(k.monat)}, ${anlassText(anlass)})`,
      };
    })
    .reverse();
}

/** Ob die Oberfläche Checkpoints anbietet: nur im Lernmodus (Hilfestufe 1); Ironman hat keinen Zurück-Knopf. */
export function zeigeCheckpoints(stand: Spielstand | null): boolean {
  return stand !== null && checkpointsAktiv(stand);
}
