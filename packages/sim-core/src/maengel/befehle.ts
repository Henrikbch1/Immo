/**
 * Befehl `mangelBeheben` (Sprint ZF): Feuchte sanieren lassen. Kosten sofort, Ende nach `mangel.feuchte.dauer`; so lange läuft
 * die Minderung weiter. Ein Gewerk behebst du über eine Maßnahme, eine Sonderumlage über die Gemeinschaft.
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { bekannteMaengel } from './select.ts';
import type { ObjektMangel } from './typen.ts';

type MangelBefehl = Extract<Befehl, { typ: 'mangelBeheben' }>;

function feuchte(s: Spielstand, objektId: string): ObjektMangel | undefined {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  return o ? bekannteMaengel(o).find((m) => m.code === 'FEUCHTE') : undefined;
}

export function mangelFehler(s: Spielstand, b: MangelBefehl): Fehler | null {
  if (!Object.hasOwn(s.objekte, b.objektId))
    return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
  const m = feuchte(s, b.objektId);
  if (!m) return { code: 'MANGEL_UNBEKANNT', params: { objektId: b.objektId } };
  if (m.fertig !== undefined) return { code: 'MANGEL_IN_ARBEIT', params: { fertig: m.fertig } };
  if (s.konten.giroCent < m.kostenCent)
    return { code: 'GELD_FEHLT', params: { kostenCent: m.kostenCent, kontoCent: s.konten.giroCent } };
  return null;
}

/** Monat, in dem eine jetzt beauftragte Sanierung fertig ist. */
export function sanierungFertig(monat: MonthIndex): MonthIndex {
  return plusMonate(monat, pw('mangel.feuchte.dauer'));
}

export function wendeMangelBefehlAn(s: Spielstand, b: MangelBefehl): Spielstand {
  const m = feuchte(s, b.objektId);
  const o = s.objekte[b.objektId];
  if (!m || !o) return s;
  const gebucht = bucheSofort(s, {
    art: 'INSTANDHALTUNG',
    betragCent: cents(-m.kostenCent),
    objektId: b.objektId,
    ursache: { typ: 'BEFEHL', id: b.id },
  });
  const maengel = o.maengel?.map((x) => (x === m ? { ...x, fertig: sanierungFertig(s.uhr.monat) } : x));
  return { ...gebucht, objekte: { ...gebucht.objekte, [o.id]: { ...o, ...(maengel ? { maengel } : {}) } } };
}
