/** Namen und Sätze zu den erfundenen Plattformen (Sprint ZP). Keine Namen echter Anbieter. */
import type { AngebotSicht, Inserat, Plattform } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { monatKurz, monatLang } from '../../spiel/texte.ts';

export const PLATTFORM_NAME: Readonly<Record<Plattform, string>> = {
  KLINGELSCHILD: 'Klingelschild',
  SCHWARZES_BRETT: 'Schwarzes Brett',
  REGIONALZEITUNG: 'Regionalzeitung',
  MAKLERSEITE: 'Seite des Maklers',
};

/** Was du dort findest, als Zusatz in der Auswahl. */
export const PLATTFORM_ART: Readonly<Record<Plattform, string>> = {
  KLINGELSCHILD: 'das große Portal',
  SCHWARZES_BRETT: 'Kleinanzeigen von privat',
  REGIONALZEITUNG: 'Immobilienteil',
  MAKLERSEITE: 'nur Maklerangebote',
};

export interface InseratZeile {
  plattform: Plattform;
  name: string;
  seit: string;
  preisCent: number;
  /** Was an diesem Inserat nicht stimmt: neu eingestellt oder alter Preis. */
  hinweise: string[];
}

export interface PreisZeile {
  ab: string;
  preisCent: number;
  /** Änderung zum Preis davor in Basispunkten, `null` beim ersten. */
  aenderungBp: number | null;
}

export interface InserateAnsicht {
  satz: string;
  inserate: InseratZeile[];
  /** Leer, solange der Preis gleich geblieben ist. */
  preise: PreisZeile[];
  /** Hinweis bei Spielständen aus der Zeit vor dem Preisverlauf, sonst `null`. */
  luecke: string | null;
}

function hinweiseZu(i: Inserat, a: AngebotSicht): string[] {
  const h: string[] = [];
  // Ein Monat Abstand ist normal: Das zweite Inserat kommt oft etwas später.
  if (i.seit > a.eingestellt + 1) h.push('gelöscht und neu eingestellt');
  if (i.preisCent !== a.preisCent) h.push('zeigt noch den alten Preis');
  return h;
}

/** Gesamte Senkung seit dem ersten Preis in Basispunkten, 0 ohne Senkung oder wenn der erste Preis nicht gespeichert ist. */
export function senkungBp(a: Pick<AngebotSicht, 'preisverlauf' | 'preisCent'>): number {
  if (!a.preisverlauf.vollstaendig) return 0;
  const erster = a.preisverlauf.staende[0]?.preisCent ?? a.preisCent;
  return erster > a.preisCent ? Math.round(((erster - a.preisCent) * 10_000) / erster) : 0;
}

const MAL = ['', 'einmal', 'zweimal', 'dreimal', 'viermal'];

export function inserateAnsicht(a: AngebotSicht): InserateAnsicht {
  const n = a.inserate.length;
  const wo =
    n === 0 ? 'nirgends öffentlich inseriert' : n === 1 ? 'auf einer Plattform' : `auf ${n} Plattformen`;
  const seit = `Seit ${monatLang(a.eingestellt)} am Markt, ${wo}.`;
  const gesamt = senkungBp(a);
  const mal = MAL[a.preisschritt] ?? `${a.preisschritt}-mal`;
  const preis =
    a.preisschritt === 0
      ? ' Der Preis ist seitdem gleich.'
      : gesamt > 0
        ? ` Der Preis fiel ${mal}, ${a.preisschritt > 1 ? 'zusammen ' : ''}um ${formatProzentAusBp(gesamt, 1)}.`
        : ` Der Preis fiel ${mal}.`;
  const { staende, vollstaendig } = a.preisverlauf;
  return {
    satz: `${seit}${preis}`,
    inserate: a.inserate.map((i) => ({
      plattform: i.plattform,
      name: PLATTFORM_NAME[i.plattform],
      seit: monatKurz(i.seit),
      preisCent: i.preisCent,
      hinweise: hinweiseZu(i, a),
    })),
    preise:
      vollstaendig && staende.length > 1
        ? staende.map((p, i) => {
            const davor = staende[i - 1]?.preisCent;
            return {
              ab: monatKurz(p.ab),
              preisCent: p.preisCent,
              aenderungBp: davor ? Math.round(((p.preisCent - davor) * 10_000) / davor) : null,
            };
          })
        : [],
    luecke: vollstaendig ? null : 'Frühere Preise sind in diesem Spielstand nicht gespeichert.',
  };
}

/** Was die Dauer und die Senkungen für dich heißen (Hilfestufe 1 und 2); `null`, wenn es nichts zu sagen gibt. */
export function deutung(
  a: Pick<AngebotSicht, 'alterMonate' | 'preisschritt' | 'inserate'>,
  neuEingestellt: boolean,
): string | null {
  if (a.inserate.length === 0) return null;
  const frisch = neuEingestellt
    ? 'Ein neu eingestelltes Inserat sieht frisch aus. Zähle deshalb vom ältesten Datum. '
    : '';
  if (a.alterMonate >= 3 || a.preisschritt > 0)
    return `${frisch}Je länger ein Objekt am Markt ist, desto eher lässt der Verkäufer mit sich reden. Frag dich aber auch, warum es noch keiner gekauft hat.`;
  return frisch || null;
}

export const euroGanz = (cent: number): string => formatEuro(cent, { ganz: true });

/** Wo eine Zeile der Marktliste steht: die gewählte Plattform oder alle. */
export function orteText(z: { plattform: Plattform | null; inserate: readonly Inserat[] }): string {
  if (z.plattform) return `Stand auf ${PLATTFORM_NAME[z.plattform]}`;
  return z.inserate.map((i) => PLATTFORM_NAME[i.plattform]).join(', ');
}
