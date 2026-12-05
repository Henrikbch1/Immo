/**
 * Gebot (03 S-18, Z7 T9): was der Dialog neben dem Gebotsfeld zeigt. Der Höchstpreis ist der höchste Kaufpreis,
 * bei dem der Überschuss nach Zins und Tilgung noch mindestens 0 € im Monat beträgt (`hoechstpreis`). Gerechnet
 * wird nur mit deinem Wissen über das Objekt (INV-09): Miete und Fläche mit bestem Wissen, Hausgeld als Annahme.
 */
import {
  type Cents,
  cents,
  type Gebot,
  hoechstpreis,
  type KalkulationsEingabe,
  type Spielstand,
  spielerSicht,
  type Welt,
} from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import { euroText, kalkulationsEingabeAus, P_TILGUNG, P_ZINS, prozentText } from '../kalkulator/ansicht.ts';
import { vorbelegungAusSicht } from '../kalkulator/vorbelegung.ts';
import { gebundenInAnderenKaeufen, RESERVE_MONATE } from './ansicht.ts';

/** Zusätzliches Eigenkapital für den Hebel „mehr Eigenkapital“, in Euro. */
export const HEBEL_EK_EURO = 10_000;

export interface GebotAnsicht {
  angebotspreisCent: number;
  /** Vorschlag im Feld: der Angebotspreis. */
  vorschlagCent: number;
  /** Höchstpreis bei 0 € Überschuss im Monat; `null`, wenn die Rechnung nicht möglich ist (keine Welt). */
  hoechstpreisCent: number | null;
  eigenkapitalCent: number;
  /** Höchstpreis mit `HEBEL_EK_EURO` mehr Eigenkapital. */
  hoechstpreisMitMehrEkCent: number | null;
  /** Rechenvorgabe aus deinem Wissen für den Monatseffekt je Gebot (`cfMonatBeiPreis`); `null` ohne Welt. */
  eingabe: KalkulationsEingabe | null;
  hatZusage: boolean;
  warnung: string | null;
  konkurrenz: string;
  hebel: string[];
  /** Der Verlauf aller Gebote dieses Kaufs, jüngstes zuletzt. */
  verlauf: string[];
}

function marktdauerSatz(monate: number): string {
  if (monate <= 0) return 'Das Angebot ist neu auf dem Markt.';
  return `Das Angebot ist seit ${monate === 1 ? 'einem Monat' : `${monate} Monaten`} auf dem Markt.`;
}

function gebotZeile(g: Gebot): string {
  const antwort =
    g.antwort === undefined
      ? 'Antwort offen'
      : g.antwort === 'ANGENOMMEN'
        ? 'angenommen'
        : g.antwort === 'GEGEN'
          ? `Gegenangebot ${euro(g.gegenCent ?? 0, true)}`
          : 'abgelehnt';
  return `Runde ${g.runde}: dein Gebot ${euro(g.preisCent, true)}, ${antwort}`;
}

/** Rechenvorgabe für den Höchstpreis aus deinem Wissen; `null`, wenn die Eingabe nicht prüfbar ist. */
export function gebotEingabe(
  s: Spielstand,
  angebotId: string,
  welt: Welt | null,
  /** Dieser Kauf zählt nicht als „anderer Kauf“, der Geld bindet. */
  dealId: string | null = null,
): { e: KalkulationsEingabe; ekCent: number } | null {
  const sicht = spielerSicht(s, angebotId);
  const region = welt?.regionen.find((r) => r.id === sicht.regionId);
  const vor = vorbelegungAusSicht(sicht, region).eingabe;
  const reserve = RESERVE_MONATE * s.spieler.lebenshaltungMonatCent;
  const ekCent = Math.max(0, s.konten.giroCent - reserve - gebundenInAnderenKaeufen(s, dealId, welt));
  const e = kalkulationsEingabeAus({
    ...vor,
    kaufpreis: euroText(sicht.preisCent),
    eigenkapital: euroText(ekCent),
    zins: prozentText(P_ZINS.wert),
    tilgung: prozentText(P_TILGUNG.wert),
  });
  return e ? { e, ekCent } : null;
}

export function gebotAnsicht(s: Spielstand, dealId: string, welt: Welt | null): GebotAnsicht | null {
  const d = s.deals[dealId];
  if (!d) return null;
  const sicht = spielerSicht(s, d.angebotId);
  const hatZusage = d.darlehenId !== undefined && s.darlehen[d.darlehenId] !== undefined;
  const r = gebotEingabe(s, d.angebotId, welt, dealId);
  const ziel = cents(0);
  const hoechst: Cents | null = r ? hoechstpreis(r.e, ziel) : null;
  const mehr: Cents | null = r
    ? hoechstpreis({ ...r.e, eigenkapital: cents(r.e.eigenkapital + HEBEL_EK_EURO * 100) }, ziel)
    : null;
  const hebel: string[] = [];
  if (hoechst !== null && mehr !== null && mehr > hoechst) {
    hebel.push(
      `${euro(HEBEL_EK_EURO * 100, true)} mehr Eigenkapital heben deinen Höchstpreis von ${euro(hoechst, true)} auf ${euro(mehr, true)}.`,
    );
  }
  hebel.push(
    'Ein Gebot unter dem Angebotspreis kann der Verkäufer annehmen, ablehnen oder mit einem Gegenangebot beantworten.',
  );
  return {
    angebotspreisCent: sicht.preisCent,
    vorschlagCent: sicht.preisCent,
    hoechstpreisCent: hoechst,
    eigenkapitalCent: r?.ekCent ?? 0,
    hoechstpreisMitMehrEkCent: mehr,
    eingabe: r?.e ?? null,
    hatZusage,
    warnung: hatZusage
      ? null
      : 'Du hast noch keine Finanzierungszusage. Du kannst trotzdem bieten, aber vor der Beurkundung brauchst du sie.',
    konkurrenz: `${marktdauerSatz(sicht.alterMonate)} Ein anderer Käufer kann es wegkaufen, bis du beurkundest.`,
    hebel,
    verlauf: d.gebote.map(gebotZeile),
  };
}
