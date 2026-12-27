/** Ansichtslogik des Rundgangs (ZR T8): liest nur die Spielersicht, nie `wahr` (INV-09). */
import type { AngebotSicht, RundgangMerkmal, RundgangSicht, StelleSicht } from '@immo/sim-core';
import {
  istMessung,
  merkmalZu,
  RUNDGANG_MERKMALE,
  STATIONEN,
  type Station,
  type Stelle,
} from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { STELLEN_NAME } from '../../spiel/stellen.ts';
import { euro, flaeche } from '../../spiel/texte.ts';
import { befundText, genauerText, MENTOR_FRAGE, STAND_TEXT } from './texte.ts';

/** Text zu einer angesehenen Stelle. */
export function stelleText(s: StelleSicht, sicht: AngebotSicht): string {
  if (!s.blick) return '';
  if (istMessung(s.stelle)) return s.stelle === 'UMGEBUNG' ? umgebungText(sicht) : flaecheText(sicht);
  return befundText(s.stelle, s.blick);
}

export function zweiterBlick(s: StelleSicht, art: AngebotSicht['objektart']): string | null {
  if (!s.blick?.genauer || istMessung(s.stelle)) return null;
  return genauerText(s.stelle, s.blick.genauer, merkmalZu(s.stelle, art, s.blick.wo) !== null);
}

function umgebungText(sicht: AngebotSicht): string {
  const w = sicht.wissen.MIKROLAGE;
  if (w.stufe !== 'GEPRUEFT' && w.stufe !== 'AMTLICH') return 'Du bist einmal um den Block gegangen.';
  const wort = w.wert >= 10_300 ? 'besser als' : w.wert <= 9_700 ? 'schlechter als' : 'etwa so gut wie';
  return `Einmal um den Block: Läden, Lärm und Haltestellen sind ${wort} im Schnitt der Region (${formatProzentAusBp(w.wert, 0)}).`;
}

function flaecheText(sicht: AngebotSicht): string {
  const w = sicht.wissen.WOHNFLAECHE;
  const expose = flaeche(sicht.expose.flaecheM2x100);
  if (w.stufe === 'SCHAETZUNG')
    return `Du schreitest die Räume ab und kommst auf ${formatZahl(Math.floor(w.spanne[0] / 100))} bis ${flaeche(Math.ceil(w.spanne[1] / 100) * 100)}. Im Exposé stehen ${expose}.`;
  if (w.stufe === 'GEPRUEFT' || w.stufe === 'AMTLICH')
    return `Du schreitest die Räume ab. Das Aufmaß aus den Unterlagen mit ${flaeche(w.wert)} ist genauer.`;
  return `Du schreitest die Räume ab. Im Exposé stehen ${expose}.`;
}

/** Was ein Anstrich an dieser Stelle bedeutet, für den Lernmodus. */
export function anstrichFolge(s: StelleSicht, art: AngebotSicht['objektart']): string {
  const m = merkmalZu(s.stelle, art, s.blick?.wo);
  if (m === null) return 'Das ist nur ein Eindruck und ändert deine Kostenspanne nicht.';
  if (m === 'WEG')
    return 'Das gehört meist der Gemeinschaft, dann zahlst du anteilig. Was gilt, steht in der Teilungserklärung.';
  if (s.stelle === 'KELLER' && art === 'ETW')
    return 'Das zählt in deine Kostenspanne. Der Keller gehört meist der Gemeinschaft, lies auch die Protokolle.';
  return 'Das zählt in deine Kostenspanne.';
}

export function gruppen(r: RundgangSicht): { station: Station; stellen: StelleSicht[] }[] {
  return STATIONEN.map((station) => ({ station, stellen: r.stellen.filter((s) => s.station === station) }));
}

const WICHTIG: readonly Stelle[] = [
  'HEIZUNG',
  'SICHERUNGSKASTEN',
  'DACH',
  'FENSTER',
  'KELLER',
  'AUSSENECKE',
  'BAD',
  'FASSADE',
];

/** Frage nach der wichtigsten Stelle, die du noch nicht angesehen hast. */
export function mentorFrage(r: RundgangSicht): string | null {
  const offen = WICHTIG.find((w) => r.stellen.some((s) => s.stelle === w && !s.blick));
  return offen ? (MENTOR_FRAGE[offen] ?? null) : null;
}

const ZEILE: Readonly<Record<RundgangMerkmal, string>> = {
  GEWERKE: 'Heizung und Elektrik',
  FEUCHTE: 'Feuchte',
  WEG: 'Gemeinschaftseigentum',
};

type Wissen = Partial<AngebotSicht['wissen']>;

/** Belegter Betrag aus Unterlagen oder Gutachten: Er ersetzt die Schätzung aus deinen Anstrichen. */
function belegt(wissen: Wissen, m: RundgangMerkmal): number | null {
  const w = wissen[m];
  return w && (w.stufe === 'GEPRUEFT' || w.stufe === 'AMTLICH') ? w.wert : null;
}

/** Zeilen des Ergebnisses: Stand in Worten und Kostenspanne aus den Anstrichen, sobald geprüft der belegte Betrag. */
export function ergebnisZeilen(r: RundgangSicht, art: AngebotSicht['objektart'], wissen: Wissen = {}) {
  const merkmale: RundgangMerkmal[] = art === 'MFH' ? ['GEWERKE', 'FEUCHTE'] : ['GEWERKE', 'FEUCHTE', 'WEG'];
  return merkmale.map((m) => {
    const { stand, spanne } = r.urteil[m];
    const wert = belegt(wissen, m);
    return {
      merkmal: m,
      name: m === 'GEWERKE' && art === 'MFH' ? 'Heizung, Elektrik, Dach und Fenster' : ZEILE[m],
      stand: wert === null ? STAND_TEXT[stand] : `${STAND_TEXT[stand]}, inzwischen geprüft`,
      kosten:
        wert !== null
          ? euro(wert, true)
          : spanne
            ? `${euro(spanne[0], true)} bis ${euro(spanne[1], true)}`
            : null,
    };
  });
}

/** Angebotspreis plus Kosten, „Kaufpreis und fällige Arbeiten zusammen“ aus Lektion 29; null ohne Anstrich und ohne Beleg. */
export function mitArbeiten(r: RundgangSicht, preisCent: number, wissen: Wissen = {}): string | null {
  const spannen = RUNDGANG_MERKMALE.flatMap((m): (readonly [number, number])[] => {
    const wert = belegt(wissen, m);
    if (wert !== null) return [[wert, wert]];
    const { spanne } = r.urteil[m];
    return spanne ? [spanne] : [];
  });
  if (spannen.length === 0) return null;
  const von = spannen.reduce((n, x) => n + x[0], preisCent);
  const bis = spannen.reduce((n, x) => n + x[1], preisCent);
  return von === bis ? euro(von, true) : `${euro(von, true)} bis ${euro(bis, true)}`;
}

/** Ansage nach einem Anstrich: was jetzt in der Zeile steht. */
export function strichAnsage(s: StelleSicht, r: RundgangSicht, sicht: AngebotSicht): string {
  const tat = `${STELLEN_NAME[s.stelle]} ${s.angestrichen ? 'angestrichen' : 'nicht mehr angestrichen'}.`;
  const m = merkmalZu(s.stelle, sicht.objektart, s.blick?.wo);
  const zeile = ergebnisZeilen(r, sicht.objektart, sicht.wissen).find((z) => z.merkmal === m);
  return zeile ? `${tat} ${zeile.name}: ${zeile.kosten ?? 'keine Schätzung'}.` : tat;
}

/** „1 von 14 Stellen angesehen“ */
export const zaehler = (r: Pick<RundgangSicht, 'gesehen' | 'gesamt'>) =>
  `${r.gesehen} von ${r.gesamt} Stellen angesehen`;
