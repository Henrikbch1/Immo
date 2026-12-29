/**
 * Mentor in der Oberfläche (Z20 T7): Lage, aktive Themen und der eine Hinweis dieses Bildschirmbesuchs. Ein Besuch
 * ist ein Pfad; wechselt der Pfad, beginnt ein neuer Besuch. Gezeigte Hinweise zählen im Gerät, nie im Spielstand.
 */
import type { ThemaId } from '@immo/content';
import { useRouterState } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { useSpiel } from '../spiel/app.ts';
import { abgleichen, gezeigt, type Hinweis, waehleHinweis } from './daempfung.ts';
import { mentorLage } from './lage.ts';
import { type AktivesThema, aktiveThemen } from './regeln.ts';
import { mentorSpeicher } from './verlauf.ts';

/** Bereich der Navigation zu einem Pfad, für „Was kann ich hier tun?“. */
const BEREICH_VON: Readonly<Record<string, string>> = {
  bank: 'finanzen',
  steuern: 'finanzen',
  krise: 'finanzen',
  jahresabschluss: 'finanzen',
  portfolio: 'bestand',
  chronik: 'post',
  kalender: 'cockpit',
  bericht: 'cockpit',
};

export function bereichAusPfad(pfad: string): string | null {
  const teile = pfad.split('/');
  if (teile[1] !== 'spiel') return null;
  const b = teile[3] ?? '';
  return BEREICH_VON[b] ?? (b || null);
}

export interface MentorZustand {
  pfad: string;
  bereich: string | null;
  monat: number | null;
  aktiv: AktivesThema[];
  hinweis: Hinweis | null;
}

export function useMentor(): MentorZustand {
  const { stand } = useSpiel();
  const pfad = useRouterState({ select: (s) => s.location.pathname });
  const verlauf = mentorSpeicher.use();
  const lage = useMemo(() => (stand ? mentorLage(stand) : null), [stand]);
  const aktiv = useMemo(() => (lage ? aktiveThemen(lage) : []), [lage]);
  const [besuch, setBesuch] = useState<{ pfad: string; thema: ThemaId | null }>({ pfad, thema: null });
  const imBesuch = besuch.pfad === pfad ? besuch.thema : null;
  // Nur im Spiel: Auf der Startseite wäre der ausführliche Hinweis verbraucht, bevor es losgeht.
  const bereich = bereichAusPfad(pfad);
  const hinweis =
    lage && bereich
      ? waehleHinweis(
          aktiv.map((a) => a.thema),
          { stufe: lage.hilfestufe, monat: lage.monat, besuch: imBesuch },
          verlauf,
        )
      : null;
  const monat = lage?.monat ?? null;

  useEffect(() => {
    if (!hinweis || monat === null || imBesuch === hinweis.thema) return;
    setBesuch({ pfad, thema: hinweis.thema });
    mentorSpeicher.aendere((v) => gezeigt(v, hinweis.thema, monat));
  }, [hinweis, imBesuch, monat, pfad]);

  useEffect(() => {
    // Ohne Spielstand (Laden, kein Spiel) gibt es keine Lage; sonst zählten alle offenen Themen als erledigt.
    if (!lage) return;
    const v = mentorSpeicher.lese();
    const neu = abgleichen(
      v,
      aktiv.map((a) => a.thema),
    );
    if (neu !== v) mentorSpeicher.schreibe(neu);
  }, [lage, aktiv]);

  return { pfad, bereich, monat, aktiv, hinweis };
}
