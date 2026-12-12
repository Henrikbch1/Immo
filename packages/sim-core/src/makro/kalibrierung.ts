/**
 * Kalibrierung des Marktmodells (02 §2.1, §4.5): schätzt für eine Monatsreihe (Basispunkte) die Größen des AR(1)
 * `x(t+1) = x(t) + κ·(μ − x(t)) + σ·ε` per Kleinste-Quadrate-Regression `x(t+1) = a + b·x(t)`. Dann κ = 1 − b, μ = a / κ und σ ist die
 * Streuung der Residuen. Das Ergebnis trägt Rechenweg und den Hash der Eingangsreihe, damit eine Kalibrierung reproduzierbar ist.
 * Reine Funktion; das Werkzeug `tools/calibrate-makro` liest die Reihe aus einer Datei. Solange das Datenpaket keine Zeitreihen
 * enthält (Z17 T0), bleiben die Parameter GESCHÄTZT und der Backtest steht aus (Z19).
 */
import { pruefsumme } from '../kern/pruefsumme.ts';

export interface Ar1Schaetzung {
  /** Stärke der Rückkehr zum Mittel je Monat, in Basispunkten (10 000 = vollständig). */
  kappaBp: number;
  /** Langfristiger Mittelwert, in der Einheit der Reihe. */
  mu: number;
  /** Streuung der Residuen je Monat, in der Einheit der Reihe. */
  sigma: number;
  /** Zahl der Übergänge, aus denen geschätzt wurde. */
  n: number;
  /** Hash der Eingangsreihe (`pruefsumme`). */
  reihenHash: string;
  status: 'ABGELEITET';
  rechenweg: string;
}

export type Kalibrierung = { ok: true; schaetzung: Ar1Schaetzung } | { ok: false; grund: string };

/** Mindestzahl an Übergängen, unter der die Schätzung nichts aussagt (DESIGN, 5 Jahre Monatswerte). */
export const MIN_UEBERGAENGE = 60;

export function schaetzeAr1(reihe: readonly number[]): Kalibrierung {
  const n = reihe.length - 1;
  if (n < MIN_UEBERGAENGE)
    return {
      ok: false,
      grund: `Zu wenige Werte: ${n} Übergänge, nötig sind mindestens ${MIN_UEBERGAENGE}. Backtest und Kalibrierung stehen aus (Z19).`,
    };
  if (reihe.some((x) => !Number.isFinite(x)))
    return { ok: false, grund: 'Die Reihe enthält ungültige Werte.' };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += reihe[i] as number;
    sy += reihe[i + 1] as number;
  }
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (reihe[i] as number) - mx;
    sxx += dx * dx;
    sxy += dx * ((reihe[i + 1] as number) - my);
  }
  if (sxx === 0) return { ok: false, grund: 'Die Reihe ist konstant, es gibt nichts zu schätzen.' };
  const b = sxy / sxx;
  const a = my - b * mx;
  const kappa = 1 - b;
  if (!(kappa > 0))
    return { ok: false, grund: 'Die Reihe kehrt nicht zu einem Mittel zurück (kein stationäres AR(1)).' };
  let ss = 0;
  for (let i = 0; i < n; i++) {
    const r = (reihe[i + 1] as number) - (a + b * (reihe[i] as number));
    ss += r * r;
  }
  const mu = a / kappa;
  const sigma = Math.sqrt(ss / (n - 2));
  return {
    ok: true,
    schaetzung: {
      kappaBp: Math.round(kappa * 10_000),
      mu,
      sigma,
      n,
      reihenHash: pruefsumme(reihe),
      status: 'ABGELEITET',
      rechenweg: `Regression x(t+1) = a + b·x(t) über ${n} Übergänge: b = ${b.toFixed(4)}, a = ${a.toFixed(2)}; κ = 1 − b, μ = a / κ, σ = Streuung der Residuen (n − 2).`,
    },
  };
}
