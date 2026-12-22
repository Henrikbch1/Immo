/**
 * Lesesicht auf den Angebotsmarkt (02 §2.3): nur Ids und Anzahl, keine Wahrheit. Was der Spieler von einem Angebot
 * sieht, liefert die Projektion (`projektion/spielerSicht.ts`, T5), nie `wahr` oder `verkaeufer` (INV-09).
 */
import { bp } from '../kern/geld.ts';
import { teileKontaktId } from '../netzwerk/typen.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Angebot } from './typen.ts';

function laufendeNr(id: string): number {
  return Number(id.slice(id.lastIndexOf('-') + 1));
}

/** Neueste zuerst, bei gleichem Monat nach laufender Nummer. */
function reihenfolge(a: Angebot, b: Angebot): number {
  return b.eingestellt - a.eingestellt || laufendeNr(a.id) - laufendeNr(b.id);
}

/** Ids der aktiven Angebote einer Region, neueste zuerst. */
export function aktiveAngebotIds(s: Pick<Spielstand, 'angebote'>, regionId: string): string[] {
  return Object.values(s.angebote)
    .filter((a) => a.status === 'AKTIV' && a.regionId === regionId)
    .sort(reihenfolge)
    .map((a) => a.id);
}

/** Anzahl aktiver Angebote einer Region. */
export function anzahlAktiverAngebote(s: Pick<Spielstand, 'angebote'>, regionId: string): number {
  let n = 0;
  for (const a of Object.values(s.angebote)) if (a.status === 'AKTIV' && a.regionId === regionId) n++;
  return n;
}

/** Steckt ein Makler dahinter: öffentliches Maklerinserat oder der Hinweis deines Maklers (`netzwerk/`)? */
export function kommtVomMakler(a: Pick<Angebot, 'kanal' | 'kontaktId'>): boolean {
  return (
    a.kanal === 'MAKLER' || (a.kontaktId !== undefined && teileKontaktId(a.kontaktId)?.rolle === 'MAKLER')
  );
}

/**
 * Maklersatz, den du als Käufer trägst (bp), oder null ohne Makler. Wohnung: `knk.makler.kaeuferSatz` (Halbteilung,
 * § 656c BGB); Mehrfamilienhaus: `knk.makler.kaeuferSatzMfh`, die Halbteilung gilt dort nicht.
 */
export function maklerSatzKaeufer(a: Pick<Angebot, 'kanal' | 'objektart' | 'kontaktId'>) {
  if (!kommtVomMakler(a)) return null;
  return bp(pw(a.objektart === 'MFH' ? 'knk.makler.kaeuferSatzMfh' : 'knk.makler.kaeuferSatz'));
}
