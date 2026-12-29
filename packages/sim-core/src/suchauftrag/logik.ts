/**
 * Suchaufträge: Treffer und Befehle. `trifft` sieht nur, was im Inserat steht (INV-09). Ein Angebot meldet sich, wenn es neu ist oder wenn
 * eine Preissenkung es erst jetzt in deine Kriterien bringt, also höchstens einmal je Auftrag.
 */
import type { Angebot } from '../angebote/typen.ts';
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt, WeltLand } from '../welt/typen.ts';
import type { Suchauftrag, Suchkriterien } from './typen.ts';

/** Grenze der Oberfläche, keine Fachzahl: Mehr Aufträge füllen nur den Posteingang. */
export const SUCHAUFTRAEGE_MAX = 5;

export type InseratAngaben = Pick<Angebot, 'regionId' | 'objektart' | 'preisCent'> & {
  expose: Pick<Angebot['expose'], 'istMieteCent'>;
};

/** Bruttorendite nach Exposé, gerundet wie in der Marktliste. */
const renditeBp = (mieteCent: number, preisCent: number): number =>
  Math.round((mieteCent * 12 * 10_000) / preisCent);

export function trifft(a: InseratAngaben, q: Suchkriterien, land: WeltLand | undefined): boolean {
  return (
    (q.regionId === undefined || a.regionId === q.regionId) &&
    (q.land === undefined || land === q.land) &&
    (q.art === undefined || a.objektart === q.art) &&
    (q.bisPreisCent === undefined || a.preisCent <= q.bisPreisCent) &&
    (q.abRenditeBp === undefined || renditeBp(a.expose.istMieteCent, a.preisCent) >= q.abRenditeBp)
  );
}

export interface Suchtreffer {
  /** Neu am Markt, nach Rendite sortiert, die beste zuerst. */
  neu: string[];
  /** Erst durch eine Preissenkung in diesem Monat passend. */
  gesenkt: string[];
}

export function trefferImMonat(
  angebote: Spielstand['angebote'],
  q: Suchkriterien,
  monat: MonthIndex,
  landVon: ReadonlyMap<string, WeltLand>,
): Suchtreffer {
  const neu: Angebot[] = [];
  const gesenkt: Angebot[] = [];
  for (const a of Object.values(angebote)) {
    // Hinweise aus deinem Netzwerk stehen in keinem Inserat, die meldet dir der Kontakt selbst.
    if (a.status !== 'AKTIV' || a.kontaktId !== undefined) continue;
    const land = landVon.get(a.regionId);
    if (!trifft(a, q, land)) continue;
    if (a.eingestellt === monat) neu.push(a);
    else {
      const vorher = a.preise?.at(-2);
      if (a.preise?.at(-1)?.ab === monat && vorher && !trifft({ ...a, preisCent: vorher.preisCent }, q, land))
        gesenkt.push(a);
    }
  }
  const ids = (x: Angebot[]) =>
    x
      .map((a) => ({ id: a.id, r: renditeBp(a.expose.istMieteCent, a.preisCent) }))
      .sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1))
      .map((a) => a.id);
  return { neu: ids(neu), gesenkt: ids(gesenkt) };
}

export const landVonRegion = (welt: Welt): ReadonlyMap<string, WeltLand> =>
  new Map(welt.regionen.map((r) => [r.id, r.land]));

export function suchauftraege(s: Pick<Spielstand, 'suchauftraege'>): Suchauftrag[] {
  return Object.values(s.suchauftraege ?? {}).sort((a, b) => nummer(a.id) - nummer(b.id));
}

const nummer = (id: string): number => Number(id.slice(2));
const FELDER = ['regionId', 'land', 'art', 'bisPreisCent', 'abRenditeBp'] as const;
export const gleicheKriterien = (a: Suchkriterien, b: Suchkriterien): boolean =>
  FELDER.every((f) => a[f] === b[f]);

export type SuchBefehl = Extract<
  Befehl,
  { typ: 'suchauftragAnlegen' | 'suchauftragAendern' | 'suchauftragLoeschen' }
>;

export function suchauftragFehler(s: Spielstand, b: SuchBefehl, welt: Welt | null): Fehler | null {
  if (b.typ !== 'suchauftragAnlegen') {
    return Object.hasOwn(s.suchauftraege ?? {}, b.auftragId)
      ? null
      : { code: 'SUCHAUFTRAG_UNBEKANNT', params: { auftragId: b.auftragId } };
  }
  const q = b.kriterien;
  const zahlOk = (n: number | undefined) => n === undefined || (Number.isSafeInteger(n) && n > 0);
  const gueltig =
    FELDER.some((f) => q[f] !== undefined) &&
    !(q.regionId !== undefined && q.land !== undefined) &&
    (q.regionId === undefined || Object.hasOwn(s.regionen, q.regionId)) &&
    (q.land === undefined || !welt || welt.regionen.some((r) => r.land === q.land)) &&
    (q.art === undefined || q.art === 'ETW' || q.art === 'MFH') &&
    zahlOk(q.bisPreisCent) &&
    zahlOk(q.abRenditeBp);
  if (!gueltig) return { code: 'SUCHAUFTRAG_UNGUELTIG', params: {} };
  const alle = suchauftraege(s);
  if (alle.some((x) => gleicheKriterien(x.kriterien, q))) return { code: 'SUCHAUFTRAG_DOPPELT', params: {} };
  if (alle.length >= SUCHAUFTRAEGE_MAX)
    return { code: 'SUCHAUFTRAEGE_VOLL', params: { max: SUCHAUFTRAEGE_MAX } };
  return null;
}

/** Ohne Auftrag fehlt das Feld ganz, damit der Stand derselbe ist wie vor dem ersten. */
export function wendeSuchbefehlAn(s: Spielstand, b: SuchBefehl): Spielstand {
  const alt = s.suchauftraege ?? {};
  if (b.typ === 'suchauftragAnlegen') {
    const id = `SA${Math.max(0, ...Object.keys(alt).map(nummer)) + 1}`;
    const kriterien = Object.fromEntries(
      FELDER.flatMap((f) => (b.kriterien[f] === undefined ? [] : [[f, b.kriterien[f]]])),
    ) as Suchkriterien;
    return { ...s, suchauftraege: { ...alt, [id]: { id, seit: s.uhr.monat, kriterien } } };
  }
  if (b.typ === 'suchauftragLoeschen') {
    const { [b.auftragId]: _weg, ...rest } = alt;
    if (Object.keys(rest).length > 0) return { ...s, suchauftraege: rest };
    const { suchauftraege: _feld, ...ohne } = s;
    return ohne;
  }
  const { pausiert, haeltAn, ...kern } = alt[b.auftragId] as Suchauftrag;
  const neu: Suchauftrag = {
    ...kern,
    ...((b.pausiert ?? pausiert === true) ? { pausiert: true as const } : {}),
    ...((b.haeltAn ?? haeltAn === true) ? { haeltAn: true as const } : {}),
  };
  return { ...s, suchauftraege: { ...alt, [b.auftragId]: neu } };
}

/** Hat ein Auftrag, der „Weiter“ anhalten soll, in diesem Monat etwas gefunden? */
export function suchtrefferHaeltAn(s: Spielstand): boolean {
  return suchauftraege(s).some(
    (q) => q.haeltAn && Object.hasOwn(s.posteingang, `SUCHAUFTRAG_TREFFER-${s.uhr.monat}-${q.id}`),
  );
}
