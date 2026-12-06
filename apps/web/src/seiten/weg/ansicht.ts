/**
 * WEG-Bereich (03 S-25): Hausgeld mit Übersetzer, Rücklage, Wirtschaftsplan, Versammlung mit Tagesordnung und
 * Beschlusssammlung. Rein aus dem Spielstand. Das Ergebnis einer Abstimmung steht erst nach der Versammlung in der
 * Sicht (INV-09): vorher kennt der Zustand es nicht, die Sicht zeigt nur Folgen und die eigene Stimme.
 */
import {
  BETRKV_KATALOG,
  type Beschluss,
  hausgeld,
  hausgeldSumme,
  jahrVon,
  type KostenArt,
  type MonthIndex,
  pw,
  ruecklageAnteilCent,
  ruecklageZufuehrungMonat,
  type Spielstand,
  type Stimme,
  sonderumlageVorschau,
  stimmGewichtBp,
  uebersetze,
  versammlungsMonat,
  type Weg,
  wegVonObjekt,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';
import { type Regelverweis, regelverweis } from '../abrechnung/ansicht.ts';
import { KOSTENART_TEXT } from '../abrechnung/texte.ts';
import { grundText } from './texte.ts';

const EINS = 10_000;
const NBSP = ' ';

export interface HausgeldZeile {
  id: string;
  art: KostenArt;
  name: string;
  nummer: string | null;
  monatCent: number;
  umlagefaehig: boolean;
  grund: string;
  regel: Regelverweis;
}

export interface PlanZeile {
  id: string;
  name: string;
  gesamtMonatCent: number;
  anteilCent: number;
}

export interface AbstimmungSicht {
  beschlussId: string;
  titel: string;
  versammlung: MonthIndex;
  faelligMonat: MonthIndex;
  anteilCent: number;
  gesamtCent: number;
  ruecklageNachCent: number;
  gewichtBp: number;
  stimme: Stimme | null;
}

export interface BeschlussZeile {
  id: string;
  titel: string;
  versammlung: MonthIndex;
  ergebnisText: string;
  zustimmungText: string;
  stimmeText: string;
  faelligText: string;
}

export interface WegAnsicht {
  objektId: string;
  wegId: string;
  /** Eigener Miteigentumsanteil in bp und die Zahl der weiteren Eigentümer. */
  meaBp: number;
  meaText: string;
  weitere: number;
  hausgeld: {
    zeilen: HausgeldZeile[];
    summeCent: number;
    umlagefaehigCent: number;
    nichtUmlagefaehigCent: number;
  };
  ruecklage: {
    gesamtCent: number;
    sollCent: number;
    anteilCent: number;
    fuellstandBp: number;
    zufuehrungMonatCent: number;
    text: string;
  };
  plan: PlanZeile[];
  versammlung: { monat: MonthIndex; tagesordnung: string[]; offen: AbstimmungSicht[] };
  beschluesse: BeschlussZeile[];
  abrechnungsJahre: number[];
}

export function beschlussTitel(b: Pick<Beschluss, 'art' | 'betragGesamtCent'>): string {
  return `Sonderumlage über ${euro(b.betragGesamtCent, true)} für die ganze Gemeinschaft`;
}

/** Nächste Versammlung ab dem aktuellen Monat; solange ein Antrag zur Abstimmung offen ist, dessen Termin. */
export function naechsteVersammlung(weg: Weg, monat: MonthIndex): MonthIndex {
  const offen = weg.beschluesse.filter((b) => b.ergebnis === undefined && b.versammlung >= monat);
  if (offen.length > 0) return Math.min(...offen.map((b) => b.versammlung)) as MonthIndex;
  const j = jahrVon(monat);
  const dieses = versammlungsMonat(weg, j);
  return dieses >= monat ? dieses : versammlungsMonat(weg, j + 1);
}

const STIMME_TEXT: Readonly<Record<Stimme, string>> = {
  ZUSTIMMEN: 'dafür',
  ABLEHNEN: 'dagegen',
  ENTHALTEN: 'enthalten',
};

function beschlussZeile(b: Beschluss): BeschlussZeile {
  return {
    id: b.id,
    titel: beschlussTitel(b),
    versammlung: b.versammlung,
    ergebnisText: b.ergebnis === 'ANGENOMMEN' ? 'angenommen' : 'abgelehnt',
    zustimmungText: b.zustimmungBp !== undefined ? formatProzentAusBp(b.zustimmungBp, 0) : '',
    stimmeText: b.spielerStimme ? STIMME_TEXT[b.spielerStimme] : 'keine Stimme abgegeben',
    faelligText:
      b.ergebnis === 'ANGENOMMEN'
        ? b.gebucht
          ? `gezahlt im ${monatLang(b.faelligMonat)}`
          : `fällig im ${monatLang(b.faelligMonat)}`
        : 'keine Zahlung',
  };
}

export function wegAnsicht(s: Spielstand, objektId: string): WegAnsicht | null {
  if (!Object.hasOwn(s.objekte, objektId)) return null;
  const weg = wegVonObjekt(s, objektId);
  if (!weg) return null;
  const monat = s.uhr.monat;
  const ich = weg.einheiten.find((e) => e.eigentuemer === 'SPIELER');
  const mea = ich?.meaBp ?? 0;
  const zeilen: HausgeldZeile[] = hausgeld(weg).map(({ position, anteilCent }) => {
    const k = BETRKV_KATALOG[position.art];
    const u = uebersetze(position);
    return {
      id: position.id,
      art: position.art,
      name: KOSTENART_TEXT[position.art],
      nummer: k.nr ? `Nr.${NBSP}${k.nr} BetrKV` : null,
      monatCent: anteilCent,
      umlagefaehig: u.ziel === 'PRUEFKETTE',
      grund: grundText(u.grund) ?? '',
      regel: regelverweis('opex.betrkv.katalog'),
    };
  });
  const umlagef = zeilen.filter((z) => z.umlagefaehig).reduce((a, z) => a + z.monatCent, 0);
  const summe = hausgeldSumme(weg);
  const fuell =
    weg.ruecklageSollCent > 0 ? Math.round((weg.ruecklageCent * EINS) / weg.ruecklageSollCent) : 0;
  const naechste = naechsteVersammlung(weg, monat);
  const offene = weg.beschluesse.filter((b) => b.ergebnis === undefined && b.versammlung >= monat);
  const vorjahr = jahrVon(naechste) - 1;
  const tagesordnung = [
    ...(weg.abrechnungen[String(vorjahr)] ? [`Jahresabrechnung ${vorjahr} der Gemeinschaft`] : []),
    `Wirtschaftsplan ${jahrVon(naechste)}`,
    ...offene.map(beschlussTitel),
  ];
  return {
    objektId,
    wegId: weg.id,
    meaBp: mea,
    meaText: formatProzentAusBp(mea, 1),
    weitere: weg.einheiten.length - 1,
    hausgeld: { zeilen, summeCent: summe, umlagefaehigCent: umlagef, nichtUmlagefaehigCent: summe - umlagef },
    ruecklage: {
      gesamtCent: weg.ruecklageCent,
      sollCent: weg.ruecklageSollCent,
      anteilCent: ruecklageAnteilCent(weg),
      fuellstandBp: fuell,
      zufuehrungMonatCent: ruecklageZufuehrungMonat(weg),
      text:
        fuell >= EINS
          ? 'Die Rücklage der Gemeinschaft hat ihr Soll erreicht.'
          : `Die Rücklage der Gemeinschaft liegt bei ${formatProzentAusBp(fuell, 0)} des Solls. Soll sind ${pw('weg.ruecklage.sollJahre')} Jahreszuführungen. Eine dünne Rücklage macht Sonderumlagen wahrscheinlicher.`,
    },
    plan: weg.wirtschaftsplan.map((p) => ({
      id: p.id,
      name: KOSTENART_TEXT[p.art],
      gesamtMonatCent: p.gesamtMonatCent,
      anteilCent: hausgeld(weg).find((h) => h.position.id === p.id)?.anteilCent ?? 0,
    })),
    versammlung: {
      monat: naechste,
      tagesordnung,
      offen: offene.map((b) => {
        const v = sonderumlageVorschau(weg, b);
        return {
          beschlussId: b.id,
          titel: beschlussTitel(b),
          versammlung: b.versammlung,
          faelligMonat: b.faelligMonat,
          anteilCent: v.anteilCent,
          gesamtCent: b.betragGesamtCent,
          ruecklageNachCent: v.ruecklageNachCent,
          gewichtBp: stimmGewichtBp(weg, 'SPIELER'),
          stimme: b.spielerStimme ?? null,
        };
      }),
    },
    beschluesse: weg.beschluesse
      .filter((b) => b.ergebnis !== undefined)
      .map(beschlussZeile)
      .sort((a, b) => b.versammlung - a.versammlung),
    abrechnungsJahre: Object.keys(weg.abrechnungen)
      .map(Number)
      .sort((a, b) => b - a),
  };
}
