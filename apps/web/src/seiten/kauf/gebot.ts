/**
 * Gebot (03 S-18, Z7 T9): was der Dialog neben dem Gebotsfeld zeigt. Der Höchstpreis ist der höchste Kaufpreis,
 * bei dem der Überschuss nach Zins und Tilgung noch mindestens 0 € im Monat beträgt (`hoechstpreis`). Gerechnet
 * wird nur mit deinem Wissen über das Objekt (INV-09): Miete, Fläche und Hausgeld mit bestem Wissen.
 */
import { antwortSatz } from '@immo/content';
import {
  type BestaetigungAbstand,
  beispielzins,
  type Cents,
  cents,
  dokumenteSicht,
  type Gebot,
  hoechstpreis,
  istEnde,
  type KalkulationsEingabe,
  lebenshaltungCent,
  pw,
  type Spielstand,
  spielerSicht,
  telefonSicht,
  type Welt,
} from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import { belege } from '../../spiel/unterlagen.ts';
import { bestaetigungsPruefer } from '../bank/pruefer.ts';
import { euroText, kalkulationsEingabeAus, P_TILGUNG, prozentText } from '../kalkulator/ansicht.ts';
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
  /** Ein Gebot neben deiner Finanzierungsbestätigung; `null`, wenn du keine gültige hast. */
  bestaetigung: ((preisCent: number) => BestaetigungAbstand | null) | null;
  warnung: string | null;
  konkurrenz: string;
  hebel: string[];
  /** Kosten der belegten Mängel; 0 ohne Beleg. */
  maengelCent: number;
  /** Der Verlauf aller Gebote dieses Kaufs, jüngstes zuletzt. */
  verlauf: string[];
}

function marktdauerSatz(monate: number): string {
  if (monate <= 0) return 'Das Angebot ist neu auf dem Markt.';
  return `Das Angebot ist seit ${monate === 1 ? 'einem Monat' : `${monate} Monaten`} auf dem Markt.`;
}

/**
 * Konkurrenzlage als Text (S-18, keine Countdowns): Wegkauf ist möglich, zügiges Verhandeln senkt das Risiko, ab der Runde nach
 * `acq.verhandlung.runden.zuegig` steigt es mit jeder weiteren (02 §3.2, `wegkaufFaktorBp`).
 */
export function konkurrenzSatz(alterMonate: number, gebote: number): string {
  const zuegig = pw('acq.verhandlung.runden.zuegig');
  const lage =
    gebote > zuegig
      ? `Du verhandelst schon ${gebote} Runden. Mit jeder weiteren Runde steigt das Risiko, dass ein anderer Käufer schneller ist.`
      : `Solange du zügig verhandelst, bis ${zuegig === 1 ? 'zu einem Gebot' : `zu ${zuegig} Geboten`}, ist das Risiko geringer. Danach steigt es mit jeder Runde.`;
  return `${marktdauerSatz(alterMonate)} Ein anderer Käufer kann es wegkaufen, bis du beurkundest. ${lage}`;
}

/** Gebote früherer, beendeter Käufe dieses Angebots (Exposé-Verlauf, AK-S18-2), jüngster Kauf zuletzt. */
export function fruehereGebote(s: Spielstand, angebotId: string): string[] {
  return Object.keys(s.deals)
    .sort()
    .map((id) => s.deals[id])
    .filter((d) => d !== undefined && d.angebotId === angebotId && istEnde(d.status))
    .flatMap((d) => (d ? d.gebote.map(gebotZeile) : []));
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
  const reserve = RESERVE_MONATE * lebenshaltungCent(s);
  const ekCent = Math.max(0, s.konten.giroCent - reserve - gebundenInAnderenKaeufen(s, dealId, welt));
  const e = kalkulationsEingabeAus({
    ...vor,
    kaufpreis: euroText(sicht.preisCent),
    eigenkapital: euroText(ekCent),
    zins: prozentText(beispielzins(s)),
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
  const angebot = s.angebote[d.angebotId];
  const pruefer = angebot ? bestaetigungsPruefer(s, welt) : null;
  const maengelCent = Object.values(sicht.befunde).reduce((n, k) => n + (k ?? 0), 0);
  const hebel: string[] = [];
  const telefon = telefonSicht(s, d.angebotId);
  const zumPreis = telefon?.antworten.find((x) => x.frage === 'PREIS');
  if (telefon && zumPreis)
    hebel.push(
      `Am Telefon hieß es zum Preis: „${antwortSatz(zumPreis, telefon.sprecher, zumPreis.variante)}“`,
    );
  if (hatZusage) {
    hebel.push('Dein Darlehen steht. Der Verkäufer gibt das Objekt deshalb seltener an jemand anderen.');
  }
  if (maengelCent > 0) {
    hebel.push(
      `Du hast Mängel für ${euro(maengelCent, true)} belegt. Der Verkäufer verlangt deshalb weniger, trägt die Kosten aber nicht ganz.`,
    );
    const stellen = Object.values(belege(dokumenteSicht(s, d.angebotId), sicht.objektart === 'MFH'));
    if (stellen.length > 0)
      hebel.push(`${stellen.length === 1 ? 'Dein Beleg' : 'Deine Belege'}: ${stellen.join('; ')}.`);
  } else if (sicht.wissen.FEUCHTE.stufe === 'SCHAETZUNG') {
    hebel.push(
      'Dein Verdacht auf Feuchte zählt nicht als Argument. Erst der Bericht eines Gutachters senkt den Preis.',
    );
  }
  if (sicht.dokumente?.offen) {
    hebel.push(
      sicht.dokumente.gelesen.length > 0
        ? 'Dein Stapel Unterlagen ist noch offen. Deine Anstriche zählen erst, wenn du ihn abschließt.'
        : 'Die Unterlagen liegen ungelesen da. Was darin steht, kann den Preis senken.',
    );
  }
  if (hoechst !== null && mehr !== null && mehr > hoechst) {
    hebel.push(
      `${euro(HEBEL_EK_EURO * 100, true)} mehr Eigenkapital heben deinen Höchstpreis von ${euro(hoechst, true)} auf ${euro(mehr, true)}.`,
    );
  }
  hebel.push(
    'Ein Gebot unter dem Angebotspreis kann der Verkäufer annehmen, ablehnen oder mit einem Gegenangebot beantworten.',
  );
  const frueher = d.gebote.filter((g) => g.antwort !== undefined).map((g) => g.preisCent);
  if (frueher.length > 0) {
    hebel.push(
      `Ein Gebot unter deinem bisher höchsten Gebot von ${euro(Math.max(...frueher), true)} lehnt der Verkäufer ab.`,
    );
  }
  return {
    angebotspreisCent: sicht.preisCent,
    vorschlagCent: sicht.preisCent,
    hoechstpreisCent: hoechst,
    eigenkapitalCent: r?.ekCent ?? 0,
    hoechstpreisMitMehrEkCent: mehr,
    eingabe: r?.e ?? null,
    hatZusage,
    bestaetigung: pruefer && angebot ? (preisCent) => pruefer(angebot, preisCent) : null,
    warnung: hatZusage
      ? null
      : pruefer
        ? 'Deine Finanzierungsbestätigung ist noch keine Zusage. Vor der Beurkundung brauchst du den Kreditantrag mit diesem Objekt.'
        : 'Du hast noch keine Finanzierungszusage. Du kannst trotzdem bieten, aber vor der Beurkundung brauchst du sie.',
    konkurrenz: konkurrenzSatz(sicht.alterMonate, d.gebote.length),
    hebel,
    maengelCent,
    verlauf: d.gebote.map(gebotZeile),
  };
}
