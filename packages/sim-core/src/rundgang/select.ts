/** Sicht auf den Rundgang für die Oberfläche (ZR): nur, was du gesehen hast (INV-09). Liest nie `wahr`. */
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { RUNDGANG_MERKMALE, type RundgangMerkmal, spanneAusAnstrichen } from './logik.ts';
import { merkmalZu, STATIONEN, stellenDer, stellenZu } from './stellen.ts';
import { type Blick, type RundgangWissen, STELLEN, type Station, type Stelle } from './typen.ts';

/** Stand einer Gruppe von Stellen. „Nichts aufgefallen“ gibt es nur, wenn du alle dazu angesehen hast. */
export type StellenStand = 'NICHT_ANGESEHEN' | 'NICHTS_AUFGEFALLEN' | 'AUFGEFALLEN' | 'ANGESTRICHEN';

export interface StelleSicht {
  stelle: Stelle;
  station: Station;
  /** null: noch nicht angesehen. */
  blick: Blick | null;
  angestrichen: boolean;
}

export interface RundgangSicht {
  /** Der Termin ist diesen Monat. */
  offen: boolean;
  offenSeit: MonthIndex | null;
  /** Selbst gegangen oder nach der Checkliste. */
  selbst: boolean;
  /** Alle 14 Stellen in der Reihenfolge der Liste. */
  stellen: StelleSicht[];
  gesehen: number;
  gesamt: number;
  /** Je Zeile der Akte: Stand und Kostenspanne aus deinen Anstrichen (null ohne Anstrich). */
  urteil: Record<RundgangMerkmal, { stand: StellenStand; spanne: [number, number] | null }>;
}

/** Stand der Stellen in deiner Akte. */
export function standDer(r: RundgangWissen, stellen: readonly Stelle[]): StellenStand {
  if (stellen.some((s) => r.angestrichen.includes(s))) return 'ANGESTRICHEN';
  if (stellen.some((s) => (r.gesehen[s]?.stufe ?? 'UNAUFFAELLIG') !== 'UNAUFFAELLIG')) return 'AUFGEFALLEN';
  return stellen.every((s) => r.gesehen[s]) ? 'NICHTS_AUFGEFALLEN' : 'NICHT_ANGESEHEN';
}

/** Stand einer Zeile der Akte. Der Keller zählt nur dort mit, wo sein Zeichen sitzt: an der Wand oder an den Rohren. */
function standMerkmal(r: RundgangWissen, m: RundgangMerkmal, art: Angebot['objektart']): StellenStand {
  return standDer(
    r,
    stellenZu(m, art).filter((s) => zeichenPasst(r, s, m, art)),
  );
}

/** Ein Zeichen im Keller gehört je nach Ort zu einer anderen Zeile. Ohne Zeichen passt jede. */
export function zeichenPasst(
  r: RundgangWissen,
  s: Stelle,
  m: RundgangMerkmal,
  art: Angebot['objektart'],
): boolean {
  const wo = r.gesehen[s]?.wo;
  return wo === undefined || merkmalZu(s, art, wo) === m;
}

export function sichtAus(
  r: RundgangWissen | undefined,
  a: Pick<Angebot, 'objektart' | 'expose'>,
): RundgangSicht | null {
  if (!r) return null;
  const urteil = {} as RundgangSicht['urteil'];
  for (const m of RUNDGANG_MERKMALE)
    urteil[m] = { stand: standMerkmal(r, m, a.objektart), spanne: spanneAusAnstrichen(r, m, a) };
  return {
    offen: r.offenSeit !== undefined,
    offenSeit: r.offenSeit ?? null,
    selbst: r.selbst,
    stellen: STATIONEN.flatMap((station) =>
      stellenDer(station, a.objektart).map((stelle) => ({
        stelle,
        station,
        blick: r.gesehen[stelle] ?? null,
        angestrichen: r.angestrichen.includes(stelle),
      })),
    ),
    gesehen: Object.keys(r.gesehen).length,
    gesamt: STELLEN.length,
    urteil,
  };
}

export function rundgangSicht(
  s: Pick<Spielstand, 'angebote' | 'wissen'>,
  angebotId: string,
): RundgangSicht | null {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  const w: AngebotsWissen | undefined = Object.hasOwn(s.wissen, angebotId) ? s.wissen[angebotId] : undefined;
  return a ? sichtAus(w?.rundgang, a) : null;
}

/** Rundgänge, die du selbst gegangen und beendet hast. */
export function eigeneRundgaenge(s: Pick<Spielstand, 'wissen'>): number {
  return Object.values(s.wissen).filter(
    (w) =>
      w.rundgang?.selbst && w.rundgang.offenSeit === undefined && Object.keys(w.rundgang.gesehen).length > 0,
  ).length;
}

/** Kannst du nach deiner Checkliste besichtigen? Erst, wenn du die Reihenfolge ein paarmal selbst gegangen bist. */
export function checklisteBereit(s: Pick<Spielstand, 'wissen'>): boolean {
  return eigeneRundgaenge(s) >= pw('rundgang.checkliste.ab');
}
