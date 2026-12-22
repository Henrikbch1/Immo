/**
 * Regeln der Mängelfolgen (Sprint ZF): Stand bei der Übergabe, Entdecken mit Rückblick, Bauteil aus dem Mangel. Reine
 * Funktionen; den Ablauf im Monat führt `engine.ts`.
 */
import { type AngebotsWissen, MANGEL_JE_MERKMAL, type PruefArt } from '../akquise/typen.ts';
import type { AngebotWahrheit, Mangel, MangelCode } from '../angebote/typen.ts';
import type { Objekt } from '../bestand/typen.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import { type MonthIndex, monatVon } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import { info } from '../vermietung/meldung.ts';
import type { MangelFund, ObjektMangel } from './typen.ts';

const EINS = 10_000;

/** Bauteil eines Mangels. Angebote von vor ZF nennen keins: dann die Heizung beziehungsweise das Dach. */
export function bauteilZu(m: Pick<Mangel, 'code' | 'bauteil'>): BauteilTyp | undefined {
  if (m.bauteil) return m.bauteil;
  return m.code === 'GEWERK' ? 'HEIZUNG' : m.code === 'SONDERUMLAGE' ? 'DACH' : undefined;
}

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

/**
 * Nachricht zum Fund mit den Angaben für den Rückblick: welche Prüfschritte du vor dem Kauf gemacht hattest und ob es einen
 * Hinweis gab (Spanne über null). Den Satz formuliert die Oberfläche; er sagt nur, was in der Akte steht.
 */
export function fundNachricht(
  o: Pick<Objekt, 'id' | 'angebotId'>,
  m: ObjektMangel,
  durch: MangelFund,
  w: AngebotsWissen | undefined,
  monat: MonthIndex,
  vermietet: boolean,
): Nachricht {
  const stand = w?.merkmale[MANGEL_JE_MERKMAL[m.code]];
  const hinweis = stand?.stufe === 'SCHAETZUNG' && stand.spanne[1] > 0;
  return {
    ...info('MANGEL_ENTDECKT', monat, `${o.id}-${m.code}`, {
      objektId: o.id,
      angebotId: o.angebotId,
      mangel: m.code,
      durch,
      kostenCent: m.kostenCent,
      ...(m.bauteil ? { bauteil: m.bauteil } : {}),
      besichtigt: gemacht(w, 'BESICHTIGUNG') ? 1 : 0,
      unterlagen: gemacht(w, 'UNTERLAGEN') ? 1 : 0,
      gutachter: gemacht(w, 'GUTACHTER') ? 1 : 0,
      hinweis: hinweis ? 1 : 0,
      vermietet: vermietet ? 1 : 0,
    }),
  };
}

/** Monatsrate, mit der verdeckte Feuchte sichtbar wird; in der Heizperiode höher. */
export function feuchteRateBp(monat: MonthIndex): number {
  const m = monatVon(monat);
  const winter = m >= pw('mangel.feuchte.winterVon') || m <= pw('mangel.feuchte.winterBis');
  const rate = pw('mangel.feuchte.rate');
  return winter ? Math.floor((rate * pw('mangel.feuchte.winterfaktor')) / EINS) : rate;
}
