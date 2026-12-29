/**
 * Rund um Pausen (Z26 T6): „Wo du warst“ nennt im Cockpit deine letzten drei Entscheidungen, der Schlusspunkt sagt nach einem
 * Jahr oder einer Übergabe, dass du gut aufhören kannst. Kein Zähler, keine verpassten Tage, keine Belohnung fürs Wiederkommen.
 */
import {
  type Befehl,
  KRISEN_STUFE_NUMMER,
  letzteEntscheidungen,
  offeneEntscheidungen,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { einheitName, objektName, ortsname } from '../../spiel/namen.ts';
import { chronikZeile } from '../berichte/ansicht.ts';
import { naechsteSchritte } from './schritte.ts';

/** Ab dieser Pause (Stunden) lohnt sich der Rückblick; wer nur neu lädt, sieht ihn nicht. */
const PAUSE_STUNDEN = 6;
const ZEILEN = 3;

export interface RueckkehrZeile {
  id: string;
  monatText: string;
  text: string;
}

function angebotName(s: Spielstand, angebotId: string): string | null {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) return null;
  const art = a.objektart === 'MFH' ? 'Haus' : 'Wohnung';
  return `${art} ${ortsname(a.regionId)}, ${formatZahl(Math.round(a.expose.flaecheM2x100 / 100))}\u00a0m²`;
}

/** Worum es bei einem Befehl ging: Objekt, Wohnung oder Angebot; `null`, wenn er keines nennt. */
export function bezugVon(s: Spielstand, b: Befehl): string | null {
  if ('einheitId' in b && b.einheitId && Object.hasOwn(s.einheiten, b.einheitId))
    return einheitName(s, b.einheitId);
  if ('objektId' in b && b.objektId && Object.hasOwn(s.objekte, b.objektId)) return objektName(s, b.objektId);
  if ('mvId' in b && b.mvId && Object.hasOwn(s.mietvertraege, b.mvId))
    return einheitName(s, (s.mietvertraege[b.mvId] as Spielstand['mietvertraege'][string]).einheitId);
  if ('angebotId' in b && typeof b.angebotId === 'string') return angebotName(s, b.angebotId);
  if ('dealId' in b && b.dealId && Object.hasOwn(s.deals, b.dealId))
    return angebotName(s, (s.deals[b.dealId] as Spielstand['deals'][string]).angebotId);
  return null;
}

/** Deine letzten Entscheidungen, die neueste zuerst. */
export function rueckkehrZeilen(s: Spielstand): RueckkehrZeile[] {
  return letzteEntscheidungen(s, ZEILEN).map(({ eintrag, befehl }) => {
    const z = chronikZeile(s, eintrag);
    const bezug = bezugVon(s, befehl);
    return {
      id: z.id,
      monatText: z.monatText,
      text: `${z.titel}${bezug ? `: ${bezug}` : ''}${z.detail ? `. ${z.detail}` : ''}`,
    };
  });
}

/** Was nach einer Pause ansteht; `null`, solange noch eine Entscheidung oder eine Krise auf dich wartet (kein Haltepunkt). */
export function schlusspunkt(s: Spielstand, welt: Welt | null): string | null {
  if (offeneEntscheidungen(s).length > 0) return null;
  if (s.krise && KRISEN_STUFE_NUMMER[s.krise.stufe] >= KRISEN_STUFE_NUMMER.ORANGE) return null;
  return naechsteSchritte(s, welt).jetzt.titel;
}

/** Tag deines letzten Spiels als Text („27. Dezember“), wenn die Pause lang genug war; sonst `null`. */
export function pauseSeit(zuletzt: string | null, jetzt: Date): string | null {
  const t = zuletzt ? Date.parse(zuletzt) : Number.NaN;
  if (Number.isNaN(t) || jetzt.getTime() - t < PAUSE_STUNDEN * 3_600_000) return null;
  const d = new Date(t);
  const jahr = d.getFullYear() === jetzt.getFullYear() ? {} : { year: 'numeric' as const };
  return new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', ...jahr }).format(d);
}
