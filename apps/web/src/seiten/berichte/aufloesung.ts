/** Sätze zu „Was daraus wurde“ (Z26 T2). Gerechnet wird in `aufloesung/schicksal.ts`, hier stehen nur Worte und gerundete Beträge. */
import {
  aufloesungenDesJahres,
  type Schicksal,
  type SchicksalMangel,
  type Spielstand,
  spielerSicht,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { mangelName } from '../../spiel/gewerk.ts';
import { euro, monatLang, rueckblickText } from '../../spiel/texte.ts';
import { angebotTitel } from '../markt/ansicht.ts';

export interface RechnungsZeile {
  text: string;
  betrag: string;
  art: 'posten' | 'summe';
}

export interface AufloesungsFall {
  angebotId: string;
  objekt: string;
  urteil: string;
  verlauf: string;
  rechnung: RechnungsZeile[];
  maengel: Array<{ name: string; stand: string; text: string }>;
  markt: string | null;
}

export interface AufloesungAnsicht {
  einleitung: string;
  faelle: AufloesungsFall[];
  ausblick: string | null;
}

const HUNDERT_EURO = 10_000;
const aufHundert = (cent: number) => Math.round(cent / HUNDERT_EURO) * HUNDERT_EURO;

const STAND: Readonly<Record<SchicksalMangel['erkennbar'], string>> = {
  ERKANNT: 'Erkannt',
  UEBERSEHEN: 'Übersehen',
  NICHT_GEPRUEFT: 'Nicht geprüft',
  VERBORGEN: 'Nicht zu erkennen',
};

const ZAHLWORT = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
/** Zahl als Satzgegenstand, der sich auf „Angebot“ bezieht. */
const davon = (n: number) => (n === 1 ? 'eines' : zahlwort(n));
/** Zahl bis zehn als Wort, darüber als Ziffer. */
export const zahlwort = (n: number): string => ZAHLWORT[n] ?? String(n);
const angebote = (n: number) => `${zahlwort(n)} ${n === 1 ? 'Angebot' : 'Angebote'}`;
export const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function urteilSatz(x: Schicksal, abstandCent: number): string {
  const betrag = euro(Math.abs(abstandCent), true);
  if (x.urteil === 'ZU_TEUER') {
    if (x.ausgang === 'ZURUECKGEZOGEN') return `Niemand wollte es: ${betrag} über dem Wert`;
    return x.weg === 'ZU_SPAET'
      ? `Jemand anderes hat ${betrag} zu viel bezahlt`
      : `Richtig, nicht zu kaufen: ${betrag} über dem Wert`;
  }
  if (x.urteil === 'GUENSTIG')
    return abstandCent < 0 ? `Ein guter Preis: ${betrag} unter dem Wert` : 'Ein guter Preis, genau der Wert';
  return `Der Preis ging in Ordnung: ${betrag} über dem Wert`;
}

function verlaufSatz(x: Schicksal): string {
  const wann = monatLang(x.entschieden);
  const du =
    x.weg === 'ABGELEHNT'
      ? `Du hast im ${wann} abgesagt.`
      : x.weg === 'ZU_SPAET'
        ? `Du hattest geboten, im ${wann} war es vorbei.`
        : `Du hast es im ${wann} zuletzt geprüft und nicht geboten.`;
  return `${du} ${
    x.ausgang === 'VERKAUFT'
      ? 'Ein anderer Käufer hat es genommen.'
      : 'Der Verkäufer hat es ohne Käufer vom Markt genommen.'
  }`;
}

function fall(s: Spielstand, welt: Welt | null, x: Schicksal): AufloesungsFall {
  const sicht = spielerSicht(s, x.angebotId);
  const region = welt?.regionen.find((r) => r.id === sicht.regionId)?.name;
  const preis = aufHundert(x.preisCent);
  const gezeigt = aufHundert(x.wertGezeigtCent);
  const maengel = x.maengel.map((m) => ({ m, kosten: aufHundert(m.kostenCent) }));
  // Der ausgewiesene Wert ist die Summe der Zeilen darüber, damit die Rechnung aufgeht.
  const wert = Math.max(gezeigt - maengel.reduce((n, y) => n + y.kosten, 0), aufHundert(x.wertCent));
  const markt = x.marktBp;
  return {
    angebotId: x.angebotId,
    objekt: `${angebotTitel(sicht)}${region ? `, ${region}` : ''}`,
    urteil: urteilSatz(x, preis - wert),
    verlauf: verlaufSatz(x),
    rechnung: [
      {
        text: maengel.length > 0 ? 'Wert nach dem Exposé' : 'Wert',
        betrag: euro(gezeigt, true),
        art: 'posten',
      },
      ...maengel.map(
        ({ m, kosten }): RechnungsZeile => ({
          text: mangelName(m.code, m.bauteil),
          betrag: `−${euro(kosten, true)}`,
          art: 'posten',
        }),
      ),
      ...(maengel.length > 0
        ? [{ text: 'Wert mit allem', betrag: euro(wert, true), art: 'summe' } as const]
        : []),
      {
        text: x.ausgang === 'VERKAUFT' ? 'Verkauft für' : 'Letzter Preis',
        betrag: euro(preis, true),
        art: 'summe',
      },
    ],
    maengel: x.maengel.map((m) => ({
      name: mangelName(m.code, m.bauteil),
      stand: STAND[m.erkennbar],
      text: rueckblickText({ mangel: m.code, ...m.spuren }, false),
    })),
    markt:
      markt === null || Math.abs(markt) < 100
        ? null
        : `Die Preise der Region${region ? ` ${region}` : ''} sind in den zwölf Monaten danach um ${formatProzentAusBp(Math.abs(markt), 1)} ${markt > 0 ? 'gestiegen' : 'gefallen'}. Das konnte vorher niemand wissen.`,
  };
}

/** Abschnitt im Jahresbericht; `null`, wenn es nichts aufzulösen und nichts anzukündigen gibt. */
export function aufloesungAnsicht(s: Spielstand, welt: Welt | null, jahr: number): AufloesungAnsicht | null {
  const a = aufloesungenDesJahres(s, jahr);
  if (a.gesamt === 0 && a.wartend === 0) return null;
  const teile = [
    a.zuTeuer > 0 ? `${davon(a.zuTeuer)} ${a.zuTeuer === 1 ? 'war' : 'waren'} zu teuer` : null,
    a.guenstig > 0 ? `${davon(a.guenstig)} ${a.guenstig === 1 ? 'hatte' : 'hatten'} einen guten Preis` : null,
  ].filter((x) => x !== null);
  return {
    einleitung:
      a.gesamt === 0
        ? ''
        : `${jahr - 1} hast du ${angebote(a.gesamt)} geprüft und nicht gekauft. ${
            teile.length > 0 ? `${gross(teile.join(', '))}.` : 'Alle Preise gingen in Ordnung.'
          }`,
    // Derselbe Satz zum Markt steht nur beim ersten Fall der Region.
    faelle: a.faelle
      .map((x) => fall(s, welt, x))
      .map((f, i, alle) => (alle.slice(0, i).some((g) => g.markt === f.markt) ? { ...f, markt: null } : f)),
    ausblick:
      a.wartend > 0
        ? `${jahr} ${a.wartend === 1 ? 'kam' : 'kamen'} ${angebote(a.wartend)} dazu. Was daraus wurde, steht im nächsten Bericht.`
        : null,
  };
}
