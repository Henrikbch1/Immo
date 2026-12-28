/**
 * Monats-Pipeline (02 §1.5). Ein „Weiter“ = Teil A für Monat t, dann Teil B (Übergang nach t+1).
 * Die Schritte kommen aus den Engines in `pipeline.ts` (Spieler: A01, A13, A14, B05, B08); der Kern selbst
 * führt nur Zustandsänderungen (`aendere`), Buchungen und Meldungen aus, schreibt die Historie und stellt die Uhr (B01).
 * Die Reihenfolge ist Teil der rulesVersion.
 */

import { type Draft, produce } from 'immer';
import { buchungenImMonat } from '../buch/journal.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { type Buchung, offeneEntscheidungen, type Spielstand } from '../speichern/spielstand.ts';
import { suchtrefferHaeltAn } from '../suchauftrag/logik.ts';
import type { Welt } from '../welt/typen.ts';
import type { SchrittKontext } from './engine.ts';
import { ENGINES, schrittliste } from './pipeline.ts';

export { nachrichtenId, nettoImMonat } from '../spieler/engine.ts';

export type WeiterModus = { typ: 'MONAT' } | { typ: 'BIS_DATUM'; ziel: MonthIndex } | { typ: 'BIS_EREIGNIS' };
export type StoppGrund = 'ENTSCHEIDUNG' | 'ZIEL' | 'LIMIT' | 'SUCHTREFFER';

export interface WeiterErgebnis {
  stand: Spielstand;
  simulierteMonate: number;
  stoppGrund?: StoppGrund;
}

function einfrieren(journal: Buchung[]): Buchung[] {
  Object.freeze(journal);
  return journal;
}

/** Führt die Schritte eines Teils aus; jeder Schritt sieht den Zustand nach dem vorigen Schritt. */
function fuehreSchritte(
  stand: Spielstand,
  teil: 'A' | 'B',
  monat: MonthIndex,
  welt: Welt | null,
): Spielstand {
  let s = stand;
  for (const schritt of schrittliste(ENGINES)) {
    if (!schritt.id.startsWith(teil)) continue;
    const buchungen: Buchung[] = [];
    let saldo = s.konten.giroCent;
    const nachrichten: Record<string, Spielstand['posteingang'][string]> = {};
    const rezepte: ((entwurf: Draft<Spielstand>) => void)[] = [];
    const ctx: SchrittKontext = {
      s,
      monat,
      welt,
      rng: (name, ...schluessel) => strom(s.meta.seed, name, ...schluessel),
      buche: (b) => {
        saldo += b.betragCent;
        buchungen.push({ ...b, monat, saldoNachCent: saldo });
      },
      melde: (n) => {
        nachrichten[n.id] = n;
      },
      aendere: (rezept) => {
        rezepte.push(rezept);
      },
    };
    schritt.lauf(ctx);
    if (rezepte.length > 0) {
      s = produce(s, (entwurf) => {
        for (const r of rezepte) r(entwurf);
      });
    }
    if (buchungen.length === 0 && Object.keys(nachrichten).length === 0) continue;
    // Schreibgeschützt wie alles, was durch Immer lief. Ein eingefrorenes Journal überspringt Immer im nächsten Schritt,
    // sonst ginge es bei jeder Änderung alle Buchungen seit Spielbeginn durch.
    for (const b of buchungen) Object.freeze(b);
    s = {
      ...s,
      konten: { ...s.konten, giroCent: saldo },
      journal: buchungen.length > 0 ? einfrieren([...s.journal, ...buchungen]) : s.journal,
      posteingang: { ...s.posteingang, ...nachrichten },
    };
  }
  return s;
}

/** Ein vollständiger Monatsschritt ohne Stoppprüfung: Teil A für t, Monatsabschluss, Uhr t+1, Teil B. */
export function monatsSchritt(stand: Spielstand, welt: Welt | null = null): Spielstand {
  const t = stand.uhr.monat;
  const a = fuehreSchritte(stand, 'A', t, welt);
  // Monatsabschluss (Historie) aus den Journalbuchungen des Monats.
  let einnahmenCent = 0;
  let ausgabenCent = 0;
  for (const b of buchungenImMonat(a.journal, t)) {
    if (b.art === 'START') continue;
    if (b.betragCent >= 0) einnahmenCent += b.betragCent;
    else ausgabenCent -= b.betragCent;
  }
  const abgeschlossen: Spielstand = {
    ...a,
    historie: [
      ...a.historie,
      {
        monat: t,
        einnahmenCent,
        ausgabenCent,
        saldoCent: einnahmenCent - ausgabenCent,
        kontostandCent: a.konten.giroCent,
      },
    ],
  };
  // B01 Uhr
  const neu = plusMonate(t, 1);
  return fuehreSchritte({ ...abgeschlossen, uhr: { ...abgeschlossen.uhr, monat: neu } }, 'B', neu, welt);
}

/**
 * „Weiter“ (02 §1.5). Offene Entscheidungen (`stoppt`) halten in jedem Modus vor dem nächsten Schritt an.
 * `BIS_DATUM` ohne Stopp ist bitgleich zu n × `MONAT` (INV-22). Ein Suchauftrag mit `haeltAn` beendet nur mehrere Monate am Stück (ZP).
 */
export function weiter(
  stand: Spielstand,
  modus: WeiterModus,
  welt: Welt | null = null,
  /** Sieht jeden Stand nach einem Monatsschritt (z. B. für jährliche Keyframes bei mehreren Monaten). */
  nachMonat?: (s: Spielstand) => void,
): WeiterErgebnis {
  let s = stand;
  let n = 0;
  const limit =
    modus.typ === 'MONAT'
      ? 1
      : modus.typ === 'BIS_EREIGNIS'
        ? pw('spiel.weiter.bisEreignisLimit')
        : Math.max(0, modus.ziel - stand.uhr.monat);
  while (n < limit) {
    if (offeneEntscheidungen(s).length > 0)
      return { stand: s, simulierteMonate: n, stoppGrund: 'ENTSCHEIDUNG' };
    s = monatsSchritt(s, welt);
    nachMonat?.(s);
    n++;
    if (modus.typ !== 'MONAT' && n < limit && suchtrefferHaeltAn(s) && offeneEntscheidungen(s).length === 0)
      return { stand: s, simulierteMonate: n, stoppGrund: 'SUCHTREFFER' };
  }
  if (modus.typ === 'BIS_DATUM') return { stand: s, simulierteMonate: n, stoppGrund: 'ZIEL' };
  if (modus.typ === 'BIS_EREIGNIS') {
    // Nach dem letzten Schritt neu aufgetretene Entscheidung hat Vorrang vor dem Limit.
    const grund = offeneEntscheidungen(s).length > 0 ? 'ENTSCHEIDUNG' : 'LIMIT';
    return { stand: s, simulierteMonate: n, stoppGrund: grund };
  }
  return { stand: s, simulierteMonate: n };
}
