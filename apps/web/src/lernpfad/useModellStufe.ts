import { KAPITEL, kapitelPerId } from '@immo/content';
import { useSpiel } from '../spiel/app.ts';
import { stufeFuerSpiel } from './modellStufe.ts';

const STUFE_VON_SZENARIO = (id: string): number | undefined =>
  KAPITEL.find((k) => k.szenario === id)?.modellStufe;

/** Aktuelle Stufe der Modell-Progression des laufenden Spiels; `null`: alles voll sichtbar. */
export function useModellStufe(): number | null {
  const { stand } = useSpiel();
  return stufeFuerSpiel(stand, STUFE_VON_SZENARIO);
}

export { kapitelPerId };
