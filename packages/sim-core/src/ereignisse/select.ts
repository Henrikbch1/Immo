/**
 * Lesesichten des Ereignissystems (02 §2.15): Instanzen, Vorschau und der Befehl hinter einer Option. Die Vorschau ist
 * reiner Katalogtext und verbraucht keinen Spielzufall (INV-08); sie ändert den Zustand nicht.
 */
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import type { EreignisInstanz, EreignisKatalogEintrag, EreignisKatalogOption } from './typen.ts';

export function katalogEintrag(
  welt: Pick<Welt, 'ereignisse'> | null,
  id: string,
): EreignisKatalogEintrag | undefined {
  return welt?.ereignisse?.find((e) => e.id === id);
}

export function instanzOrNull(s: Pick<Spielstand, 'ereignisse'>, id: string): EreignisInstanz | undefined {
  return Object.hasOwn(s.ereignisse.instanzen, id) ? s.ereignisse.instanzen[id] : undefined;
}

/** Offene Instanzen nach Id sortiert. */
export function offeneInstanzen(s: Pick<Spielstand, 'ereignisse'>): EreignisInstanz[] {
  return Object.keys(s.ereignisse.instanzen)
    .sort()
    .map((id) => s.ereignisse.instanzen[id] as EreignisInstanz)
    .filter((i) => i.status === 'OFFEN');
}

export function optionVon(e: EreignisKatalogEintrag, optionId: string): EreignisKatalogOption | undefined {
  return e.optionen.find((o) => o.id === optionId);
}

export interface OptionVorschau {
  optionId: string;
  erwartung: readonly string[];
  /** Die Folge ist unsicher; die Oberfläche zeigt eine Bandbreite. */
  spanne: boolean;
  apKosten: number;
  geldParam?: string;
}

/** Folgenvorschau einer Option aus dem Katalog (INV-08: kein Zufall, keine Zustandsänderung). */
export function optionVorschau(e: EreignisKatalogEintrag, optionId: string): OptionVorschau | null {
  const o = optionVon(e, optionId);
  if (!o) return null;
  return {
    optionId,
    erwartung: o.folgenvorschau.erwartung,
    spanne: o.folgenvorschau.spanne,
    apKosten: o.kosten.ap,
    ...(o.kosten.geldParam ? { geldParam: o.kosten.geldParam } : {}),
  };
}

/** Katalogeintrag zu einer Nachricht: `EREIGNIS` trägt die Katalog-ID, externe Nachrichten werden über ihren Code gebunden. */
export function ereignisKatalogEintragVon(
  welt: Pick<Welt, 'ereignisse'> | null,
  n: Pick<Nachricht, 'code' | 'params'>,
): EreignisKatalogEintrag | undefined {
  if (n.code === 'EREIGNIS') return katalogEintrag(welt, String(n.params.katalogId ?? ''));
  return welt?.ereignisse?.find((e) => e.ausloeser.typ === 'EXTERN' && e.ausloeser.codes?.includes(n.code));
}
