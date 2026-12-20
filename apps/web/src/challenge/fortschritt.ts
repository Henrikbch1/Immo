/**
 * Fortschritt der Challenges im Gerät (Z21 T7), nicht im Spielstand: je Challenge Versuche, ob sie einmal erreicht war,
 * und das Raster des besten Laufs. Keine Rangliste, kein Vergleich mit anderen.
 */
import { challengePerId, kernChallenge } from '@immo/content';
import {
  challengeErgebnis,
  type RasterId,
  type RasterStufe,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { lokalerSpeicher } from '../spiel/lokal.ts';

export interface ChallengeBestwert {
  versuche: number;
  erreicht: boolean;
  /** Raster des besten Laufs (erreichte Läufe vor verfehlten, dann mehr Kategorien „GUT“). */
  raster?: Partial<Record<RasterId, RasterStufe>>;
}
export interface ChallengeFortschritt {
  challenges: Record<string, ChallengeBestwert>;
}

export const challengeSpeicher = lokalerSpeicher<ChallengeFortschritt>('immo.challenges', { challenges: {} });

export function meldeChallengeStart(id: string) {
  challengeSpeicher.aendere((f) => {
    const alt = f.challenges[id];
    return {
      challenges: { ...f.challenges, [id]: { erreicht: false, ...alt, versuche: (alt?.versuche ?? 0) + 1 } },
    };
  });
}

function gute(r: Partial<Record<RasterId, RasterStufe>> | undefined): number {
  return Object.values(r ?? {}).filter((s) => s === 'GUT').length;
}

/** Trägt einen beendeten Lauf ein; das beste Ergebnis bleibt stehen. */
export function meldeChallengeEnde(
  id: string,
  erreicht: boolean,
  raster: Partial<Record<RasterId, RasterStufe>>,
) {
  challengeSpeicher.aendere((f) => {
    const alt = f.challenges[id];
    const besser =
      !alt?.raster ||
      (erreicht && !alt.erreicht) ||
      (erreicht === alt.erreicht && gute(raster) > gute(alt.raster));
    return {
      challenges: {
        ...f.challenges,
        [id]: {
          versuche: Math.max(1, alt?.versuche ?? 0),
          erreicht: Boolean(alt?.erreicht) || erreicht,
          ...(besser ? { raster } : alt?.raster ? { raster: alt.raster } : {}),
        },
      },
    };
  });
}

/** Festgehaltene Ausgänge, die schon gemeldet sind (je Objekt im Stand, also je Lauf und Laden). */
const gemeldet = new WeakSet<object>();

/**
 * Meldet das Ende der laufenden Challenge im Gerät, sobald der Ausgang feststeht, unabhängig davon, ob du den Vergleich
 * öffnest. Ohne Haltebedingung zählt schon der erfüllte Stand im laufenden Monat; nach dem Festhalten (A16) genau einmal,
 * damit Weiterspielen nach dem Ende den Bestwert nicht verschiebt. Läuft bei jeder Änderung des Spielstands.
 */
export function meldeAusgangImGeraet(s: Spielstand | null, welt: Welt | null) {
  const lauf = s?.meta.challenge;
  if (!s || !lauf || (lauf.ausgang && gemeldet.has(lauf.ausgang))) return;
  const c = challengePerId(lauf.id);
  const e = c ? challengeErgebnis(s, welt, kernChallenge(c)) : null;
  if (!e || e.status === 'LAEUFT') return;
  meldeChallengeEnde(lauf.id, e.erreicht, Object.fromEntries(e.raster.map((z) => [z.id, z.stufe])));
  if (lauf.ausgang) gemeldet.add(lauf.ausgang);
}
