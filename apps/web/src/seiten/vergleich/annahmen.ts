/**
 * Deine Annahmen für Marktliste und Vergleich: Eigenkapital, Zins, Tilgung. Was du änderst, bleibt auf diesem Gerät und gilt nur
 * für dieses Spiel. Alles andere folgt der Vorgabe: deinem Konto, dem Bauzins im Spiel und der Standardtilgung.
 */
import {
  type Bp,
  beispielzins,
  type Cents,
  eur,
  lebenshaltungCent,
  prozent,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { useMemo, useState } from 'react';
import { gueltig } from '../../komponenten/Zahlenfeld.tsx';
import { lokalerSpeicher } from '../../spiel/lokal.ts';
import { euroText, P_TILGUNG, prozentText } from '../kalkulator/ansicht.ts';
import { gebundenInAnderenKaeufen, RESERVE_MONATE } from '../kauf/ansicht.ts';

/** Als Text wie im Formular. */
export interface Annahmen {
  eigenkapital: string;
  zins: string;
  tilgung: string;
}
type Feld = keyof Annahmen;

/** Grenzen der Felder, dieselben wie im Kalkulator. */
export const GRENZEN: Readonly<Record<Feld, readonly [number, number]>> = {
  eigenkapital: [0, 20_000_000],
  zins: [0, 15],
  tilgung: [0.5, 20],
};
const FELDER = Object.keys(GRENZEN) as Feld[];

/** Freies Eigenkapital wie beim Höchstgebot: Konto minus Reserve minus Geld, das andere Käufe binden. */
export function freiesEigenkapital(s: Spielstand, welt: Welt | null): number {
  const reserve = RESERVE_MONATE * lebenshaltungCent(s);
  return Math.max(0, s.konten.giroCent - reserve - gebundenInAnderenKaeufen(s, null, welt));
}

export function standardAnnahmen(s: Spielstand, welt: Welt | null): Annahmen {
  return {
    eigenkapital: euroText(Math.floor(freiesEigenkapital(s, welt) / 100_000) * 100_000),
    zins: prozentText(beispielzins(s)),
    tilgung: prozentText(P_TILGUNG.wert),
  };
}

export const annahmenSpeicher = lokalerSpeicher<{ spiel: string; werte: Partial<Annahmen> }>(
  'immo.annahmen',
  {
    spiel: '',
    werte: {},
  },
);

const spielVon = (s: Spielstand) => `${s.meta.seed}.${s.meta.startMonat}`;
const ok = (feld: Feld, text: string | undefined): text is string =>
  typeof text === 'string' && gueltig(text, ...GRENZEN[feld]) !== null;

/** Gespeicherte Werte dieses Spiels; Unbrauchbares fällt weg. */
function eigene(s: Spielstand, gespeichert: { spiel: string; werte: Partial<Annahmen> }): Partial<Annahmen> {
  if (gespeichert.spiel !== spielVon(s)) return {};
  return Object.fromEntries(
    FELDER.flatMap((f) => (ok(f, gespeichert.werte[f]) ? [[f, gespeichert.werte[f]]] : [])),
  );
}

/** Was gerade gilt, ohne Formular: zum Vorbelegen des Kalkulators. `eigen` nennt die Felder, die du gesetzt hast. */
export function meineAnnahmen(s: Spielstand, welt: Welt | null): { werte: Annahmen; eigen: readonly Feld[] } {
  const meine = eigene(s, annahmenSpeicher.lese());
  return { werte: { ...standardAnnahmen(s, welt), ...meine }, eigen: Object.keys(meine) as Feld[] };
}

export interface AnnahmenZahlen {
  eigenkapital: Cents;
  sollzins: Bp;
  anfangstilgung: Bp;
}

/** Zahlen zum Rechnen; `null`, solange ein Feld ungültig ist. */
export function annahmenZahlen(a: Annahmen): AnnahmenZahlen | null {
  const [ek, zins, tilgung] = [
    gueltig(a.eigenkapital, ...GRENZEN.eigenkapital),
    gueltig(a.zins, ...GRENZEN.zins),
    gueltig(a.tilgung, ...GRENZEN.tilgung),
  ];
  if (ek === null || zins === null || tilgung === null) return null;
  return { eigenkapital: eur(ek), sollzins: prozent(zins), anfangstilgung: prozent(tilgung) };
}

export interface MeineAnnahmen {
  /** Was in den Feldern steht, auch Unfertiges. */
  text: Annahmen;
  /** Mindestens ein Wert weicht von der Vorgabe ab. */
  geaendert: boolean;
  setze: (feld: Feld, text: string) => void;
  zuruecksetzen: () => void;
}

/** Annahmen dieses Spiels. Gespeichert wird nur, was sich rechnen lässt, damit ein halb getippter Wert nicht bleibt. */
export function useAnnahmen(stand: Spielstand, welt: Welt | null): MeineAnnahmen {
  const gespeichert = annahmenSpeicher.use();
  const [unfertig, setUnfertig] = useState<Partial<Annahmen>>({});
  const vorgabe = useMemo(() => standardAnnahmen(stand, welt), [stand, welt]);
  const meine = useMemo(() => eigene(stand, gespeichert), [stand, gespeichert]);
  return {
    text: { ...vorgabe, ...meine, ...unfertig },
    geaendert: Object.keys(meine).length + Object.keys(unfertig).length > 0,
    setze: (feld, text) => {
      if (!ok(feld, text)) {
        setUnfertig((u) => ({ ...u, [feld]: text }));
        return;
      }
      setUnfertig(({ [feld]: _weg, ...rest }) => rest);
      annahmenSpeicher.aendere((alt) => ({
        spiel: spielVon(stand),
        werte: { ...eigene(stand, alt), [feld]: text },
      }));
    },
    zuruecksetzen: () => {
      setUnfertig({});
      annahmenSpeicher.vergiss();
    },
  };
}
