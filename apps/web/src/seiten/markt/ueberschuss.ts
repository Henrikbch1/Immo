/**
 * Überschuss im Monat je Angebot mit deinen Annahmen, gerechnet wie im Kalkulator: aus deinem besten Wissen, nach Zins, Tilgung,
 * Instandhaltung und Mietausfall, vor Steuern. Gerechnet wird erst, wenn eine Zeile ihn braucht, und je Angebot nur einmal.
 */
import {
  type AngebotSicht,
  cents,
  cfMonatBeiPreis,
  hoechstpreis,
  type KalkulationsEingabe,
  type RegionStatisch,
  type Spielstand,
  spielerSicht,
  type Welt,
} from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import { objektAusSicht } from '../kalkulator/vorbelegung.ts';
import type { AnnahmenZahlen } from '../vergleich/annahmen.ts';

/** Cent im Monat; `null` ohne Miete oder solange deine Annahmen unvollständig sind. */
export type Ueberschuss = (angebotId: string) => number | null;

export const OHNE_UEBERSCHUSS: Ueberschuss = () => null;

/** Rechenvorgabe für ein Angebot mit deinen Annahmen; `null` ohne Miete, denn dann gibt es nichts zu rechnen. */
function vorgabe(
  s: Spielstand,
  sicht: AngebotSicht,
  region: RegionStatisch | undefined,
  annahmen: AnnahmenZahlen,
): KalkulationsEingabe | null {
  const eigene = s.einstellungen.annahmen;
  const objekt = objektAusSicht(sicht, region, eigene);
  if (objekt.mieteMonat <= 0) return null;
  return {
    ...objekt,
    ...annahmen,
    // Gefragt ist nur das erste Jahr, dafür genügt der Tilgungsplan über ein Jahr.
    zinsbindungJahre: 1,
    monat: s.uhr.monat,
    ...(eigene?.mietausfallBp === undefined ? {} : { mietausfallQuoteBp: eigene.mietausfallBp }),
  };
}

export interface Tragfaehigkeit {
  /** Überschuss im Monat beim heutigen Preis, Cent. */
  ueberschussCent: number;
  /** Bis zu diesem Preis zahlst du nichts zu, auf volle 1.000 € abgerundet; 0, wenn auch ein kleiner Preis nicht reicht. */
  preisOhneZuschussCent: number;
}

/** Überschuss und der Preis, bis zu dem sich das Objekt mit deinen Annahmen selbst trägt. */
export function tragfaehigkeit(
  s: Spielstand,
  sicht: AngebotSicht,
  region: RegionStatisch | undefined,
  annahmen: AnnahmenZahlen | null,
): Tragfaehigkeit | null {
  const e = annahmen && vorgabe(s, sicht, region, annahmen);
  if (!e) return null;
  return {
    ueberschussCent: cfMonatBeiPreis(e, e.kaufpreis, 'RUECKLAGEN'),
    preisOhneZuschussCent: Math.floor(hoechstpreis(e, cents(0), 'RUECKLAGEN') / 100_000) * 100_000,
  };
}

export function ueberschussRechner(s: Spielstand, welt: Welt, annahmen: AnnahmenZahlen | null): Ueberschuss {
  if (!annahmen) return OHNE_UEBERSCHUSS;
  const fertig = new Map<string, number | null>();
  const regionen = new Map(welt.regionen.map((r) => [r.id, r]));
  const rechne = (id: string): number | null => {
    const sicht = spielerSicht(s, id);
    const e = vorgabe(s, sicht, regionen.get(sicht.regionId), annahmen);
    return e && cfMonatBeiPreis(e, e.kaufpreis, 'RUECKLAGEN');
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
