/**
 * Sicht „Verwaltung selbst oder abgeben“ (03 O-04, 02 §2.7): je Rolle die Aufgaben, das Honorar, die Zeit (AP) und die
 * Fehlerrate, dazu der laufende Vertrag. AP sind Spielmechanik und keine Aussage über reale Arbeitszeit. Rein aus dem
 * Spielstand (INV-08).
 */
import {
  AUFGABEN,
  type Aufgabe,
  type Delegation,
  delegationOrNull,
  fehlerRateFuer,
  honorarMonatCent,
  objektZeitbedarf,
  type Rolle,
  type Spielstand,
  uebernommeneAufgaben,
  vergleich,
  WAEHLBARE_ROLLEN,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';

export const ROLLE_NAME: Readonly<Record<Rolle, string>> = {
  HAUSVERWALTUNG: 'Hausverwaltung',
  MIETVERWALTUNG: 'Mietverwaltung',
  SEV: 'Sondereigentumsverwaltung',
  WEG_VERWALTER: 'Verwalter der Gemeinschaft',
};

export const AUFGABE_NAME: Readonly<Record<Aufgabe, string>> = {
  MIETBUCHUNG: 'Mieteingang und Mietkonto',
  NKA: 'Betriebskostenabrechnung',
  HAUSORDNUNG: 'Hausordnung',
  RUECKLAGE: 'Gemeinschaftsgelder und Rücklage',
  MAHNWESEN: 'Mahnwesen bei Zahlungsverzug',
};

export interface RollenZeile {
  id: 'SELBST' | Rolle;
  titel: string;
  aufgaben: string[];
  /** Zeitbedarf des Objekts im Monat in AP (Spielmechanik). */
  apBedarf: number;
  honorarCent: number;
  honorarText: string;
  fehlerRateText: string;
  /** Freie AP je Monat gegenüber jetzt (positiv: du gewinnst). Fehlt bei der Zeile, die schon gilt. */
  apFreiDelta: number | null;
  /** Diese Zeile gilt jetzt. */
  gilt: boolean;
}

export interface VerwaltungAnsicht {
  objektId: string;
  apFrei: number;
  zeilen: RollenZeile[];
  vertrag: { rolle: Rolle; name: string; seit: string; kuendbarAb: string; kuendbar: boolean } | null;
  hinweis: string;
}

const SPIELMECHANIK =
  'Aktionspunkte sind Spielmechanik und sagen nichts über reale Arbeitszeit. Das Honorar ist geschätzt, nie umlagefähig. Wie es steuerlich wirkt, zeigt dir die Steuerseite im Spiel.';

function zeile(
  s: Spielstand,
  objektId: string,
  id: RollenZeile['id'],
  aktuell: Delegation | undefined,
): RollenZeile {
  const rolle = id === 'SELBST' ? null : id;
  const fake: Delegation | undefined =
    rolle === null ? undefined : { rolle, qualitaetBp: 0, beginn: s.uhr.monat };
  const aufgaben = rolle
    ? uebernommeneAufgaben(rolle).map((a) => AUFGABE_NAME[a])
    : AUFGABEN.map((a) => AUFGABE_NAME[a]);
  const honorarCent = rolle ? honorarMonatCent(s, objektId, rolle) : 0;
  const v = rolle ? vergleich(s, objektId, rolle) : null;
  const rate = fehlerRateFuer(s, rolle);
  const gilt = (aktuell?.rolle ?? 'SELBST') === id;
  return {
    id,
    titel: rolle ? ROLLE_NAME[rolle] : 'Selbst machen',
    aufgaben: rolle ? aufgaben : ['Alles bleibt bei dir'],
    apBedarf: objektZeitbedarf(s, objektId, fake),
    honorarCent,
    honorarText: rolle ? `${euro(honorarCent, true)} im Monat` : 'kein Honorar',
    fehlerRateText: `${formatProzentAusBp(rate)} je Position`,
    apFreiDelta: gilt ? null : v ? v.apFreiDelta : 0,
    gilt,
  };
}

export function verwaltungAnsicht(s: Spielstand, objektId: string): VerwaltungAnsicht | null {
  if (!Object.hasOwn(s.objekte, objektId)) return null;
  const d = delegationOrNull(s, objektId);
  const zeilen = (['SELBST', ...WAEHLBARE_ROLLEN] as const).map((id) => zeile(s, objektId, id, d));
  const bis = d?.vertragBis;
  return {
    objektId,
    apFrei: s.zeit.apFrei,
    zeilen,
    vertrag: d
      ? {
          rolle: d.rolle,
          name: ROLLE_NAME[d.rolle],
          seit: monatLang(d.beginn),
          kuendbarAb: bis === undefined ? 'jederzeit' : monatLang((bis + 1) as typeof d.beginn),
          kuendbar: bis === undefined || s.uhr.monat > bis,
        }
      : null,
    hinweis: SPIELMECHANIK,
  };
}
