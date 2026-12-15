/**
 * Archiv (03 S-36, Z20 T9): Rückblicke, Kauf-Rückblicke und Tagebuch an einem Ort, neueste zuerst, mit Suche über
 * Titel und Text. Reine Funktionen über den Spielstand; die Seite rechnet nichts selbst.
 */

import { normalisiere } from '@immo/content';
import { type MonthIndex, monthIndex, type Spielstand } from '@immo/sim-core';

export type ArchivArt = 'DEBRIEF' | 'REVIEW' | 'TAGEBUCH';

export interface ArchivEintrag {
  schluessel: string;
  art: ArchivArt;
  monat: MonthIndex;
  titel: string;
  text: string;
  /** Wohin der Eintrag führt: Jahr des Rückblicks oder Objekt des Kauf-Rückblicks. */
  ziel: { jahr: number } | { objektId: string } | null;
}

export const ART_NAME: Readonly<Record<ArchivArt, string>> = {
  DEBRIEF: 'Rückblick',
  REVIEW: 'Kauf-Rückblick',
  TAGEBUCH: 'Tagebuch',
};

export function archivEintraege(s: Spielstand, objektName: (objektId: string) => string): ArchivEintrag[] {
  const aus: ArchivEintrag[] = [];
  for (const [jahrText, z] of Object.entries(s.jahresabschluss)) {
    if (z.debrief === 'OFFEN') continue;
    const jahr = Number(jahrText);
    aus.push({
      schluessel: `debrief-${jahr}`,
      art: 'DEBRIEF',
      monat: z.vorsatzMonat ?? monthIndex(jahr, 12),
      titel: `Rückblick ${jahr}`,
      text: z.vorsatz
        ? `Vorsatz: ${z.vorsatz}`
        : z.debrief === 'UEBERSPRUNGEN'
          ? 'Übersprungen, du kannst ihn jederzeit nachholen.'
          : 'Ohne Vorsatz abgeschlossen.',
      ziel: { jahr },
    });
  }
  for (const [objektId, r] of Object.entries(s.review)) {
    if (r.faellig > s.uhr.monat) continue;
    aus.push({
      schluessel: `review-${objektId}`,
      art: 'REVIEW',
      monat: r.faellig,
      titel: `Kauf-Rückblick: ${objektName(objektId)}`,
      text: r.notiz
        ? `Notiz: ${r.notiz}`
        : r.gesehen
          ? 'Abgeschlossen, ohne Notiz.'
          : 'Noch nicht angesehen.',
      ziel: { objektId },
    });
  }
  for (const [i, t] of (s.tagebuch ?? []).entries()) {
    aus.push({
      schluessel: `tagebuch-${i}`,
      art: 'TAGEBUCH',
      monat: t.monat,
      titel: t.objektId ? `Notiz zu ${objektName(t.objektId)}` : 'Notiz',
      text: t.text,
      ziel: t.objektId ? { objektId: t.objektId } : null,
    });
  }
  return aus.sort((a, b) => b.monat - a.monat || a.schluessel.localeCompare(b.schluessel));
}

/** Volltextsuche: jedes Wort der Suche muss in Titel oder Text vorkommen (ohne Groß- und Kleinschreibung, ohne Akzente). */
export function filtere(eintraege: readonly ArchivEintrag[], suche: string): ArchivEintrag[] {
  const woerter = normalisiere(suche).split(/\s+/).filter(Boolean);
  if (woerter.length === 0) return [...eintraege];
  return eintraege.filter((e) => {
    const t = normalisiere(`${e.titel} ${e.text} ${ART_NAME[e.art]}`);
    return woerter.every((w) => t.includes(w));
  });
}
