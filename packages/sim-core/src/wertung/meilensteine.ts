/**
 * Meilensteine (02 §2.18, Recherche 14 §4.3, Z21 T1). Schritt A16 prüft jeden Monat nach allen Buchungen, welche
 * Messgrößen erfüllt sind, und hält den ersten Monat fest; ein erreichter Meilenstein bleibt erreicht (idempotent).
 * A16 statt A14 des Plans: der Jahresabschluss A15 bucht im Dezember noch (WEG-Abrechnungsspitze).
 * Gelesen werden nur Hauptbuch und Zustand (INV-04). Informationsaktionen bringen keinen Meilenstein: Marktwerte kommen
 * aus `wertKern`, ein Gutachten ändert nichts (INV-16). M11, M13 und M16 folgen mit P7.
 */

import { challengeStatus } from '../challenge/logik.ts';
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { lebenshaltungCent } from '../wohnen/select.ts';
import type { Engine } from '../zeit/engine.ts';
import { jahresabschlussOrNull } from '../zeit/jahresabschluss.ts';
import {
  cashflowFenster,
  jeMonat,
  marktwertSumme,
  nettovermoegenBand,
  restschuldSumme,
  vollstaendigGepruefteKaeufe,
} from './nettovermoegen.ts';
import { MEILENSTEIN_IDS, type MeilensteinId } from './typen.ts';
import { neueZielAusgaenge } from './zielStand.ts';

export { MEILENSTEIN_IDS, type MeilensteinId };

export type MeilensteinStand = 'OFFEN' | { erreicht: MonthIndex };

/** Gespeicherter Stand je Meilenstein. */
export function meilensteinStand(s: Pick<Spielstand, 'wertung'>): Record<MeilensteinId, MeilensteinStand> {
  const m = s.wertung?.meilensteine ?? {};
  const aus = {} as Record<MeilensteinId, MeilensteinStand>;
  for (const id of MEILENSTEIN_IDS) {
    const monat = m[id];
    aus[id] = monat === undefined ? 'OFFEN' : { erreicht: monat };
  }
  return aus;
}

function einheitenJeObjekt(s: Spielstand): Map<string, number> {
  const n = new Map<string, number>();
  for (const e of Object.values(s.einheiten)) {
    if (s.objekte[e.objektId]) n.set(e.objektId, (n.get(e.objektId) ?? 0) + 1);
  }
  return n;
}

/** Besitzt du seit Beginn des Fensters mindestens ein Objekt (sonst ist ein Fenster-Cashflow nicht aussagekräftig)? */
function fensterVoll(s: Spielstand, von: MonthIndex): boolean {
  return Object.values(s.objekte).some((o) => o.nlw <= von);
}

function beleihungBp(s: Spielstand, welt: Welt | null): number | null {
  const wert = marktwertSumme(s, welt);
  return wert > 0 ? roundHalfAwayFromZero((restschuldSumme(s) * 10_000) / wert) : null;
}

function zusagen(s: Spielstand): number {
  return Object.values(s.bank.antraege).filter((a) => a.entscheidung?.typ === 'ZUSAGE').length;
}

function entschuldet(s: Spielstand): boolean {
  return Object.values(s.objekte).some((o) => {
    const ds = Object.values(s.darlehen).filter((d) => d.objektId === o.id);
    return ds.length > 0 && ds.every((d) => d.status === 'ABGELOEST' || d.restschuldCent <= 0);
  });
}

function kriseUeberstanden(s: Spielstand): boolean {
  const post = Object.values(s.posteingang);
  if (post.some((n) => n.code === 'KRISE_ENDE')) return false;
  if (s.krise?.stufe === 'SCHWARZ') return false;
  const anschluss = post.some(
    (n) =>
      n.code === 'ANSCHLUSS_WIRKT' &&
      typeof n.params.rateNeuCent === 'number' &&
      typeof n.params.rateAltCent === 'number' &&
      n.params.rateNeuCent > n.params.rateAltCent,
  );
  const erholt = post.some(
    (n) =>
      n.code === 'KRISE_STUFE' &&
      n.params.nach === 'GRUEN' &&
      (n.params.von === 'ORANGE' || n.params.von === 'ROT'),
  );
  return anschluss || erholt;
}

/** Jahresergebnis nach Steuern des zuletzt abgeschlossenen Jahres, wenn dir das ganze Jahr ein Objekt gehörte. */
function jahrNachSteuernPositiv(s: Spielstand): boolean {
  const jahr = jahrVon(s.uhr.monat) - 1;
  if (!jahresabschlussOrNull(s, jahr)) return false;
  const beginn = monthIndex(jahr, 1);
  if (!fensterVoll(s, beginn)) return false;
  return cashflowFenster(s, 12, monthIndex(jahr + 1, 1)).nachSteuernCent >= 0;
}

/** Welche Meilensteine sind im aktuellen Zustand erfüllt? (Messgrößen aus 02 §2.18.) */
export function meilensteineErfuellt(s: Spielstand, welt: Welt | null): Set<MeilensteinId> {
  const aus = new Set<MeilensteinId>();
  const objekte = Object.keys(s.objekte).length;
  if (s.spieler.lebenshaltungGeschaetzt === false && zusagen(s) > 0) aus.add('M1');
  if (vollstaendigGepruefteKaeufe(s).length > 0) aus.add('M2');
  if (objekte === 0) return aus;

  const f = cashflowFenster(s);
  const voll = fensterVoll(s, f.von);
  if (voll && f.vorSteuernCent >= 0) aus.add('M3');
  const einheiten = einheitenJeObjekt(s);
  if ([...einheiten.values()].some((n) => n >= pw('wertung.m4.einheiten'))) aus.add('M4');
  if (voll && jeMonat(f.vorSteuernCent, f.monate) >= pw('wertung.m5.cashflowMonat')) aus.add('M5');
  if ([...einheiten.values()].reduce((a, b) => a + b, 0) >= pw('wertung.m6.einheiten')) aus.add('M6');
  const beleihung = beleihungBp(s, welt);
  if (objekte >= 2 && zusagen(s) >= 2 && beleihung !== null && beleihung < pw('wertung.m7.beleihung'))
    aus.add('M7');
  if (marktwertSumme(s, welt) >= pw('wertung.m8.bestand')) aus.add('M8');
  if (jahrNachSteuernPositiv(s)) aus.add('M9');
  if (entschuldet(s)) aus.add('M10');
  if (kriseUeberstanden(s)) aus.add('M12');
  if (nettovermoegenBand(s, welt).nominal.mitteCent >= pw('wertung.m14.nettovermoegen')) aus.add('M14');
  if (voll && f.nachSteuernCent >= lebenshaltungCent(s) * f.monate) aus.add('M15');
  return aus;
}

/** Neu erreichte Meilensteine gegenüber dem gespeicherten Stand. */
export function neueMeilensteine(s: Spielstand, welt: Welt | null): MeilensteinId[] {
  const bisher = s.wertung?.meilensteine ?? {};
  const erfuellt = meilensteineErfuellt(s, welt);
  return MEILENSTEIN_IDS.filter((id) => erfuellt.has(id) && bisher[id] === undefined);
}

/** A16: Meilensteine, Ziele und Challenge nach allen Buchungen des Monats festhalten (Teil A, Monat t). */
export const wertungEngine: Engine = {
  id: 'wertung',
  schritte: [
    {
      id: 'A16',
      lauf: ({ s, monat, welt, aendere }) => {
        const neu = neueMeilensteine(s as Spielstand, welt);
        if (neu.length > 0)
          aendere((d) => {
            const w = d.wertung ?? { meilensteine: {} };
            for (const id of neu) w.meilensteine[id] = monat;
            d.wertung = w;
          });
        // Ausgang der Ziele festhalten (erreicht oder zum Zieldatum verfehlt), mit Eintrag im Verlauf.
        const ausgaenge = neueZielAusgaenge(s as Spielstand, welt, monat);
        if (ausgaenge.length > 0)
          aendere((d) => {
            const w = d.wertung ?? { meilensteine: {} };
            for (const a of ausgaenge) {
              const z = w.ziele?.find((x) => x.id === a.zielId);
              if (z) z.ausgang = { status: a.status, monat };
              w.zielVerlauf = [...(w.zielVerlauf ?? []), { monat, zielId: a.zielId, art: a.status }];
            }
            d.wertung = w;
          });
        // Ausgang einer Challenge festhalten, sobald er feststeht (Frist, Haltebedingung, alles erfüllt).
        const lauf = s.meta.challenge;
        if (lauf && !lauf.ausgang) {
          const { status } = challengeStatus(s as Spielstand, lauf, monat);
          if (status !== 'LAEUFT')
            aendere((d) => {
              if (d.meta.challenge) d.meta.challenge.ausgang = { status, monat };
            });
        }
      },
    },
  ],
  invarianten: [
    {
      id: 'meilenstein-monat',
      pruefe: (s) => {
        for (const [id, m] of Object.entries(s.wertung?.meilensteine ?? {})) {
          if (m === undefined || m > s.uhr.monat) return `${id} liegt in der Zukunft`;
        }
        return null;
      },
    },
  ],
};
