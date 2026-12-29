/**
 * Regeln der Mängelfolgen (Sprint ZF): Stand bei der Übergabe, Entdecken mit Rückblick, Bauteil aus dem Mangel. Reine
 * Funktionen; den Ablauf im Monat führt `engine.ts`.
 */
import { type AngebotsWissen, MANGEL_JE_MERKMAL, type PruefArt } from '../akquise/typen.ts';
import type { AngebotWahrheit, Mangel, MangelCode } from '../angebote/typen.ts';
import { objektArt } from '../bestand/select.ts';
import type { Objekt, Objektart } from '../bestand/typen.ts';
import type { PapierFund } from '../dokumente/rueckblick.ts';
import { type MonthIndex, monatVon } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { type StellenStand, standDer } from '../rundgang/select.ts';
import { feuchteOrte, STELLE_BAUTEIL } from '../rundgang/stellen.ts';
import { STELLEN } from '../rundgang/typen.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import { info } from '../vermietung/meldung.ts';
import { bauteilZu } from './bauteil.ts';
import type { MangelFund, ObjektMangel } from './typen.ts';

const EINS = 10_000;

/** Was sich schon bei der Schlüsselübergabe zeigt: das Typenschild der Heizung und das Mietkonto. */
const BEI_UEBERGABE: readonly MangelCode[] = ['GEWERK', 'MIETRUECKSTAND'];

/**
 * Mängelliste des Objekts beim Nutzen-Lasten-Wechsel. Belegte Mängel kennst du schon, Gewerk und Mietrückstand siehst du
 * jetzt, der Rest bleibt verdeckt. Der Mietrückstand geht ins Mietverhältnis über und mindert den Wert danach nicht mehr.
 */
export function maengelBeiUebergabe(
  wahr: Pick<AngebotWahrheit, 'maengel'>,
  befunde: AngebotsWissen['befunde'] | undefined,
  monat: MonthIndex,
): ObjektMangel[] {
  return wahr.maengel.map((m): ObjektMangel => {
    const bauteil = bauteilZu(m);
    const basis = { ...m, ...(bauteil ? { bauteil } : {}) };
    const durch: MangelFund | null =
      befunde?.[m.code] !== undefined ? 'PRUEFUNG' : BEI_UEBERGABE.includes(m.code) ? 'UEBERGABE' : null;
    if (durch === null) return { ...basis, status: 'VERDECKT' };
    return {
      ...basis,
      status: m.code === 'MIETRUECKSTAND' ? 'ERLEDIGT' : 'BEKANNT',
      entdeckt: { monat, durch },
    };
  });
}

/** Prüfschritte vor dem Kauf, die mit Ergebnis abgeschlossen waren. */
function gemacht(w: AngebotsWissen | undefined, art: PruefArt): boolean {
  return w?.erledigt.some((e) => e.art === art && e.ergebnis === 'FERTIG') ?? false;
}

/** Was deine Akte zu einem Mangel hergab. Zahlen und Codes, damit es in eine Nachricht passt; 1 heißt ja. */
export interface MangelSpuren {
  besichtigt: 0 | 1;
  unterlagen: 0 | 1;
  gutachter: 0 | 1;
  hinweis: 0 | 1;
  stellenStand?: StellenStand;
  einbauJahr?: number;
  papierStand?: PapierFund['stand'];
  papierStelle?: PapierFund['stelle'];
  papierNr?: number;
}

/**
 * Welche Prüfschritte du gemacht hattest und ob es einen Hinweis gab: ob du die Stelle im Rundgang gar nicht angesehen, gesehen oder
 * angestrichen hattest (ZR) und wo es im Papier stand (Z25). Den Satz formuliert die Oberfläche; er sagt nur, was in der Akte steht.
 */
export function mangelSpuren(
  objektart: Objektart,
  m: Mangel,
  w: AngebotsWissen | undefined,
  papier: PapierFund | null,
): MangelSpuren {
  const stand = w?.merkmale[MANGEL_JE_MERKMAL[m.code]];
  // Prüfungen von vor ZR kennen keinen Rundgang: Dort war eine Spanne über null der Hinweis.
  const hinweis =
    !w?.rundgang && stand?.stufe === 'SCHAETZUNG' && stand.basis === 'BESICHTIGUNG' && stand.spanne[1] > 0;
  const imHaus = w?.rundgang?.gesehen.KELLER?.wo;
  const stellen = STELLEN.filter((x) => {
    // Im Haus entscheidet der Ort im Keller: Nasse Wände sind kein Hinweis auf Leitungen, rostige Rohre keiner auf Feuchte.
    const wo = x === 'KELLER' && objektart === 'MFH' ? imHaus : undefined;
    return m.code === 'FEUCHTE'
      ? feuchteOrte(objektart).includes(x) && wo !== 'ROHRE'
      : m.bauteil !== undefined && STELLE_BAUTEIL[x] === m.bauteil && wo !== 'WAND';
  });
  return {
    besichtigt: gemacht(w, 'BESICHTIGUNG') ? 1 : 0,
    unterlagen: gemacht(w, 'UNTERLAGEN') ? 1 : 0,
    gutachter: gemacht(w, 'GUTACHTER') ? 1 : 0,
    hinweis: hinweis ? 1 : 0,
    ...(w?.rundgang && stellen.length > 0 ? { stellenStand: standDer(w.rundgang, stellen) } : {}),
    ...(m.bauteil && w?.einbauJahre?.[m.bauteil] !== undefined
      ? { einbauJahr: w.einbauJahre[m.bauteil] as number }
      : {}),
    ...(papier ? { papierStand: papier.stand, papierStelle: papier.stelle, papierNr: papier.nr } : {}),
  };
}

/** Nachricht zum Fund mit den Angaben für den Rückblick (`mangelSpuren`). */
export function fundNachricht(
  o: Pick<Objekt, 'id' | 'angebotId' | 'art'>,
  m: ObjektMangel,
  durch: MangelFund,
  w: AngebotsWissen | undefined,
  monat: MonthIndex,
  vermietet: boolean,
  /** Wo der Mangel in deinen Unterlagen stand (`dokumente/rueckblick.ts`). */
  papier: PapierFund | null,
): Nachricht {
  const { besichtigt, unterlagen, gutachter, hinweis, stellenStand, einbauJahr, ...imPapier } = mangelSpuren(
    objektArt(o),
    m,
    w,
    papier,
  );
  // Feste Reihenfolge der Schlüssel: So bleiben gespeicherte Nachrichten und Prüfsummen, wie sie waren.
  return info('MANGEL_ENTDECKT', monat, `${o.id}-${m.code}`, {
    objektId: o.id,
    angebotId: o.angebotId,
    mangel: m.code,
    durch,
    kostenCent: m.kostenCent,
    ...(m.bauteil ? { bauteil: m.bauteil } : {}),
    besichtigt,
    unterlagen,
    gutachter,
    hinweis,
    ...(stellenStand !== undefined ? { stellenStand } : {}),
    ...(einbauJahr !== undefined ? { einbauJahr } : {}),
    vermietet: vermietet ? 1 : 0,
    ...imPapier,
  });
}

/** Monatsrate, mit der verdeckte Feuchte sichtbar wird; in der Heizperiode höher. */
export function feuchteRateBp(monat: MonthIndex): number {
  const m = monatVon(monat);
  const winter = m >= pw('mangel.feuchte.winterVon') || m <= pw('mangel.feuchte.winterBis');
  const rate = pw('mangel.feuchte.rate');
  return winter ? Math.floor((rate * pw('mangel.feuchte.winterfaktor')) / EINS) : rate;
}
