/**
 * Überschuss im Monat je Angebot mit deinen Annahmen, gerechnet wie im Kalkulator: aus deinem besten Wissen, nach Zins, Tilgung,
 * Instandhaltung und Mietausfall, vor Steuern. Gerechnet wird erst, wenn eine Zeile ihn braucht, und je Angebot nur einmal.
 */
import { kalkuliere, type Spielstand, spielerSicht, type Welt } from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import { objektAusSicht } from '../kalkulator/vorbelegung.ts';
import type { AnnahmenZahlen } from '../vergleich/annahmen.ts';

/** Cent im Monat; `null` ohne Miete oder solange deine Annahmen unvollständig sind. */
export type Ueberschuss = (angebotId: string) => number | null;

export const OHNE_UEBERSCHUSS: Ueberschuss = () => null;

export function ueberschussRechner(s: Spielstand, welt: Welt, annahmen: AnnahmenZahlen | null): Ueberschuss {
  if (!annahmen) return OHNE_UEBERSCHUSS;
  const fertig = new Map<string, number | null>();
  const regionen = new Map(welt.regionen.map((r) => [r.id, r]));
  const eigene = s.einstellungen.annahmen;
  const rechne = (id: string): number | null => {
    const sicht = spielerSicht(s, id);
    const objekt = objektAusSicht(sicht, regionen.get(sicht.regionId), eigene);
    if (objekt.mieteMonat <= 0) return null;
    const r = kalkuliere({
      ...objekt,
      ...annahmen,
      // Gefragt ist nur das erste Jahr, dafür genügt der Tilgungsplan über ein Jahr.
      zinsbindungJahre: 1,
      monat: s.uhr.monat,
      ...(eigene?.mietausfallBp === undefined ? {} : { mietausfallQuoteBp: eigene.mietausfallBp }),
    });
    return Math.round(r.kaskade.liquiditaetNachRuecklagen.wert / 12);
  };
  return (id) => {
    const da = fertig.get(id);
    if (da !== undefined) return da;
    const neu = rechne(id);
    fertig.set(id, neu);
    return neu;
  };
}

/** „Zuschuss 312 € im Monat, geschätzt“: Das Wort trägt die Richtung, nicht das Vorzeichen oder die Farbe. */
export function ueberschussText(cent: number): string {
  // Auf volle Euro, damit „Zuschuss 0 €“ nicht vorkommt.
  const voll = Math.round(cent / 100) * 100;
  return `${voll < 0 ? 'Zuschuss' : 'Überschuss'} ${euro(Math.abs(voll), true)} im Monat, geschätzt`;
}
