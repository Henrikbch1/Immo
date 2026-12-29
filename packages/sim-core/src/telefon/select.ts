/** Sicht auf das Telefonat (Z27 T2): nur gestellte Fragen haben eine Antwort (INV-09). */
import { kommtVomMakler } from '../angebote/select.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { kontaktName } from '../netzwerk/namen.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { antwortAuf, antwortVariante } from './logik.ts';
import { type Antwort, type Frage, fragenZu } from './typen.ts';

export type Sprecher = 'MAKLER' | 'VERKAEUFER';
export type GegebeneAntwort = Antwort & { variante: number };

export interface TelefonSicht {
  sprecher: Sprecher;
  /** Frei erfunden, fest je Spiel und Angebot. */
  name: string;
  /** null: noch nicht angerufen. */
  monat: MonthIndex | null;
  antworten: GegebeneAntwort[];
  /** Fragen, die du noch stellen kannst; leer, wenn alle drei gestellt sind oder das Angebot weg ist. */
  moeglich: Frage[];
  /** Wie viele Fragen noch frei sind. */
  frei: number;
}

/** null: unbekanntes Angebot, oder es ist weg und du hast nie angerufen. */
export function telefonSicht(
  s: Pick<Spielstand, 'angebote' | 'wissen' | 'meta'>,
  angebotId: string,
): TelefonSicht | null {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) return null;
  const t = Object.hasOwn(s.wissen, angebotId) ? s.wissen[angebotId]?.telefonat : undefined;
  const aktiv = a.status === 'AKTIV';
  if (!t && !aktiv) return null;
  const { seed } = s.meta;
  const gefragt = t?.gefragt ?? [];
  const frei = aktiv ? Math.max(0, pw('acq.telefon.fragen') - gefragt.length) : 0;
  const makler = kommtVomMakler(a);
  return {
    sprecher: makler ? 'MAKLER' : 'VERKAEUFER',
    name: kontaktName(seed, makler && a.kontaktId !== undefined ? a.kontaktId : `telefon|${a.id}`),
    monat: t?.monat ?? null,
    antworten: gefragt.map((f) => ({ ...antwortAuf(a, f, seed), variante: antwortVariante(a, f, seed) })),
    moeglich: frei > 0 ? fragenZu(a).filter((f) => !gefragt.includes(f)) : [],
    frei,
  };
}
