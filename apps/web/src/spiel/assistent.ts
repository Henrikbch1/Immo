/**
 * Logik des Startassistenten (S-02) ohne React: eigene Angaben prüfen, Startwerte für die Vorschau,
 * Folgenvorschau als Satz. Die Oberfläche in `seiten/Startassistent.tsx` ruft nur diese Funktionen.
 */
import { type Referenzregion, referenzregionen } from '@immo/data';
import {
  type EigeneAngaben,
  erwachseneVon,
  type Haushalt,
  lebenshaltungObergrenzeFuerNetto,
  pw,
  START_REGION,
  type StartprofilId,
  type Startwerte,
  startwerte,
} from '@immo/sim-core';
import { formatEuro, parseDeZahl } from '@immo/ui';

/** Grenzen der Eingabefelder in Euro (Plausibilität, keine Fachwerte). */
export const GRENZEN = {
  netto: { min: 1, max: 50_000 },
  lebenshaltung: { min: 1, max: 50_000 },
  startkapital: { min: 0, max: 5_000_000 },
} as const;

/** Vorgabe der Region für eigene Angaben: Stadt Bremen (R01), wie bei allen Vorlagen. */
export const VORGABE_REGION = START_REGION.id;

export interface EigeneFelder {
  netto: string;
  lebenshaltung: string;
  startkapital: string;
  haushalt: Haushalt;
  regionId: string;
}

function euroText(cent: number): string {
  return formatEuro(cent, { ganz: true }).replace(/ €$/, '');
}

/** Vorbelegung der Felder aus den Werten von S6 (= Einsteiger 2026). */
export function vorbelegung(): EigeneFelder {
  const w = startwerte('S6');
  return {
    netto: euroText(w.nettoMonatCent),
    lebenshaltung: euroText(w.lebenshaltungMonatCent),
    startkapital: euroText(w.eigenkapitalCent),
    haushalt: w.haushalt,
    regionId: VORGABE_REGION,
  };
}

export function regionNachId(id: string): Referenzregion | undefined {
  return referenzregionen.find((r) => r.id === id);
}

/**
 * ID, ARS und Name zur Referenzregion. Die ARS ist immer die des ersten Gebiets, so wie die Referenzregion sie
 * definiert (5 oder 12 Stellen, siehe `Spieler.regionArs`); maßgeblich ist die ID. Bremen heißt wie in den Vorlagen.
 */
export function regionAngaben(
  id: string,
): { regionId: string; regionArs: string; regionName: string } | null {
  const r = regionNachId(id);
  const g = r?.gebiete[0];
  if (!r || !g) return null;
  return {
    regionId: r.id,
    regionArs: g.ars,
    regionName: id === START_REGION.id ? START_REGION.name : r.name,
  };
}

function inCent(text: string, g: { min: number; max: number }): number | null {
  const z = parseDeZahl(text);
  if (z === null || z < g.min || z > g.max) return null;
  return Math.round(z * 100);
}

type Pruefung =
  | { angaben: EigeneAngaben; fehler: null; obergrenze: false }
  | { angaben: null; fehler: string; obergrenze: boolean };

/** Prüft die Felder wie der Kern beim Start (auch die Obergrenze der Lebenshaltung) und erklärt den Fehler. */
export function pruefeFelder(f: EigeneFelder): Pruefung {
  const nettoMonatCent = inCent(f.netto, GRENZEN.netto);
  const lebenshaltungMonatCent = inCent(f.lebenshaltung, GRENZEN.lebenshaltung);
  const eigenkapitalCent = inCent(f.startkapital, GRENZEN.startkapital);
  const region = regionAngaben(f.regionId);
  if (nettoMonatCent === null || lebenshaltungMonatCent === null || eigenkapitalCent === null || !region) {
    return {
      angaben: null,
      fehler: 'Bitte alle drei Beträge gültig eingeben, dann geht es weiter.',
      obergrenze: false,
    };
  }
  const max = lebenshaltungObergrenzeFuerNetto(nettoMonatCent);
  if (lebenshaltungMonatCent > max) {
    const faktor = pw('spieler.lebenshaltung.obergrenze') / 10_000;
    return {
      angaben: null,
      fehler: `Die Lebenshaltung darf höchstens das ${faktor}-Fache deines Nettos sein, bei diesem Netto also bis ${formatEuro(max, { ganz: true })}. Prüf bitte beide Beträge, vielleicht fehlt beim Netto eine Stelle.`,
      obergrenze: true,
    };
  }
  return {
    angaben: { nettoMonatCent, lebenshaltungMonatCent, eigenkapitalCent, haushalt: f.haushalt, ...region },
    fehler: null,
    obergrenze: false,
  };
}

/** Eigene Angaben, wenn alle Felder gültig sind; sonst null. Den Grund nennt `pruefeFelder`. */
export function eigeneAngabenAus(f: EigeneFelder): EigeneAngaben | null {
  return pruefeFelder(f).angaben;
}

/** Startwerte für Vorschau und Zusammenfassung; bei S6 mit den eigenen Angaben überlagert. */
export function vorschauWerte(profilId: StartprofilId, eigene: EigeneAngaben | null): Startwerte {
  const w = startwerte(profilId);
  if (profilId !== 'S6' || !eigene) return w;
  return {
    ...w,
    haushalt: eigene.haushalt,
    erwachsene: erwachseneVon(eigene.haushalt),
    nettoMonatCent: eigene.nettoMonatCent,
    lebenshaltungMonatCent: eigene.lebenshaltungMonatCent,
    eigenkapitalCent: eigene.eigenkapitalCent,
    regionId: eigene.regionId,
    regionArs: eigene.regionArs,
    regionName: eigene.regionName,
  };
}

/** Folgenvorschau für Schritt 3, in ganzen Euro. */
export function folgenvorschau(w: Startwerte): string[] {
  const ganz = (c: number) => formatEuro(c, { ganz: true });
  const schwankt = w.nettoSchwankungBp > 0;
  const saetze = [
    `Dein Konto startet mit ${ganz(w.eigenkapitalCent)}, jeden Monat kommen ${schwankt ? 'im Schnitt ' : ''}${ganz(w.nettoMonatCent)} Gehalt, ${ganz(w.lebenshaltungMonatCent)} gehen für Lebenshaltung ab.`,
  ];
  const ueberschuss = w.nettoMonatCent - w.lebenshaltungMonatCent;
  const nachJahr = w.eigenkapitalCent + 12 * ueberschuss;
  if (ueberschuss >= 0) {
    saetze.push(
      `Nach zwölf Monaten stehen damit ${schwankt ? 'ungefähr ' : ''}${ganz(nachJahr)} auf deinem Konto.`,
    );
  } else {
    saetze.push(
      `Dein Konto sinkt jeden Monat um ${ganz(-ueberschuss)}. Nach zwölf Monaten stehen ${nachJahr < 0 ? 'minus ' : ''}${ganz(Math.abs(nachJahr))} darauf.`,
    );
  }
  if (w.geerbteEtw)
    saetze.push(
      'Dazu kommt die Miete der geerbten Wohnung. Hausgeld, Reparaturen und Steuer gehen davon ab.',
    );
  return saetze;
}
