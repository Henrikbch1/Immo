/**
 * Fortschritt im Lernpfad, auf dem Gerät (localStorage), nicht im Spielstand: das Spiel rechnet nicht damit, und der
 * Spielstand braucht dafür keine neue Version. Je Kapitel: abgeschlossen oder nicht, erreichte Lernziele des besten Laufs,
 * Zahl der Versuche; dazu die zuletzt gesehene Stufe der Modell-Progression (Banner „Neu: …“).
 */
import { useSyncExternalStore } from 'react';

export interface KapitelErgebnis {
  /** Alle Lernziele erreicht. */
  abgeschlossen: boolean;
  /** IDs der Lernziele, die im besten Lauf erreicht waren. */
  erreicht: string[];
  versuche: number;
}

export interface LernpfadFortschritt {
  kapitel: Record<string, KapitelErgebnis>;
  /** Höchste Stufe, für die das Banner „Neu: …“ schon gezeigt wurde. */
  gesehenStufe: number;
}

const SCHLUESSEL = 'immo.lernpfad';
const LEER: LernpfadFortschritt = { kapitel: {}, gesehenStufe: 1 };

const hoerer = new Set<() => void>();
let zwischen: { roh: string | null; wert: LernpfadFortschritt } = { roh: null, wert: LEER };

export function leseLernpfad(): LernpfadFortschritt {
  let roh: string | null = null;
  try {
    roh = localStorage.getItem(SCHLUESSEL);
  } catch {
    // Kein Speicher (privater Modus): der Fortschritt gilt dann nur für diese Sitzung.
    return zwischen.wert;
  }
  if (roh === zwischen.roh) return zwischen.wert;
  let wert = LEER;
  try {
    if (roh) wert = { ...LEER, ...(JSON.parse(roh) as Partial<LernpfadFortschritt>) };
  } catch {
    // Beschädigter Eintrag: ohne Fortschritt weiter.
  }
  zwischen = { roh, wert };
  return wert;
}

function schreibe(wert: LernpfadFortschritt) {
  const roh = JSON.stringify(wert);
  zwischen = { roh, wert };
  try {
    localStorage.setItem(SCHLUESSEL, roh);
  } catch {
    // siehe oben
  }
  for (const h of hoerer) h();
}

/** Zählt einen Versuch: jeder Start eines Kapitels ist ein Lauf. */
export function meldeKapitelStart(kapitel: string) {
  const f = leseLernpfad();
  const alt = f.kapitel[kapitel];
  schreibe({
    ...f,
    kapitel: {
      ...f.kapitel,
      [kapitel]: {
        abgeschlossen: Boolean(alt?.abgeschlossen),
        erreicht: alt?.erreicht ?? [],
        versuche: (alt?.versuche ?? 0) + 1,
      },
    },
  });
}

/**
 * Trägt das Ergebnis eines beendeten Laufs ein. Ein früher abgeschlossenes Kapitel bleibt abgeschlossen; das beste
 * Ergebnis zählt. Idempotent: mehrfaches Melden desselben Laufs zählt keinen weiteren Versuch (die zählt der Start).
 */
export function meldeKapitelEnde(kapitel: string, erreicht: readonly string[], alleErreicht: boolean) {
  const f = leseLernpfad();
  const alt = f.kapitel[kapitel];
  const besser = !alt || erreicht.length >= alt.erreicht.length;
  schreibe({
    ...f,
    kapitel: {
      ...f.kapitel,
      [kapitel]: {
        abgeschlossen: Boolean(alt?.abgeschlossen) || alleErreicht,
        erreicht: besser ? [...erreicht] : alt.erreicht,
        versuche: Math.max(1, alt?.versuche ?? 0),
      },
    },
  });
}

export function setzeGesehenStufe(stufe: number) {
  const f = leseLernpfad();
  if (stufe > f.gesehenStufe) schreibe({ ...f, gesehenStufe: stufe });
}

export function useLernpfadFortschritt(): LernpfadFortschritt {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    leseLernpfad,
    () => LEER,
  );
}

/** Nur für Tests: Zwischenspeicher leeren. */
export function vergesseLernpfad() {
  zwischen = { roh: null, wert: LEER };
  try {
    localStorage.removeItem(SCHLUESSEL);
  } catch {
    // siehe oben
  }
}
