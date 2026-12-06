/**
 * Mahnwesen und Eskalation (02 §2.8, Z9): Mahnung, Abmahnung, Stundung, Kündigung wegen Verzug, Räumungsklage. Es gibt
 * keinen Befehl für Eigenmacht (Schlösser tauschen, Sachen räumen): jeder Weg führt über Kündigung und Klage. Alle
 * Kosten sind Verwaltungskosten (nicht umlagefähig) und laufen über das Hauptbuch. Die Wirkung der Stufen auf den
 * Mieter (zahlt nach, zieht aus, bleibt) steht in `engine.ts` (A02, A06).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { anteil, bp, type Cents, cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { einheitOrNull } from './select.ts';
import type { Einheit, EskalationsStufe, Mietvertrag } from './typen.ts';
import { sollCent, stundungsPlan } from './zahlung.ts';

export type EskalationsBefehl = Extract<
  Befehl,
  { typ: 'mahnen' | 'abmahnen' | 'stunden' | 'kuendigenWegenVerzug' | 'raeumungsklage' }
>;

export const ESKALATIONS_BEFEHLE: readonly EskalationsBefehl['typ'][] = [
  'mahnen',
  'abmahnen',
  'stunden',
  'kuendigenWegenVerzug',
  'raeumungsklage',
];

/** Option der Entscheidungsnachricht (E-01, E-02) zu jedem Befehl. */
export const OPTION_ZU_BEFEHL: Readonly<Record<EskalationsBefehl['typ'], string>> = {
  mahnen: 'mahnen',
  abmahnen: 'abmahnen',
  stunden: 'stunden',
  kuendigenWegenVerzug: 'kuendigen',
  raeumungsklage: 'raeumungsklage',
};

export function mietvertragOrNull(s: Pick<Spielstand, 'mietvertraege'>, id: string): Mietvertrag | undefined {
  return Object.hasOwn(s.mietvertraege, id) ? s.mietvertraege[id] : undefined;
}

export function stufeVon(mv: Pick<Mietvertrag, 'stufe'>): EskalationsStufe {
  return mv.stufe ?? 'KEINE';
}

/** Kosten des Schritts in Cent (nicht umlagefähig). */
export function eskalationsKosten(typ: EskalationsBefehl['typ']): Cents {
  switch (typ) {
    case 'mahnen':
      return cents(pw('lease.eskalation.kosten.mahnung'));
    case 'abmahnen':
      return cents(pw('lease.eskalation.kosten.abmahnung'));
    case 'kuendigenWegenVerzug':
      return cents(pw('lease.eskalation.kosten.kuendigung'));
    case 'raeumungsklage':
      return cents(pw('lease.eskalation.kosten.klage'));
    case 'stunden':
      return cents(0);
  }
}

/** Rückstand in Cent, ab dem die Kündigung wegen Verzug möglich ist. */
export function kuendigungsSchwelleCent(
  mv: Pick<Mietvertrag, 'kaltmieteCent' | 'bkVorauszahlungCent' | 'minderungBp'>,
): Cents {
  return anteil(sollCent(mv), bp(pw('lease.eskalation.schwelle.kuendigung') * 100));
}

function einheitZu(s: Spielstand, mv: Mietvertrag): Einheit | undefined {
  const e = einheitOrNull(s, mv.einheitId);
  return e?.mvId === mv.id ? e : undefined;
}

export function eskalationFehler(s: Spielstand, b: EskalationsBefehl): Fehler | null {
  const mv = mietvertragOrNull(s, b.mvId);
  const e = mv ? einheitZu(s, mv) : undefined;
  if (!mv || !e) return { code: 'MIETVERTRAG_UNBEKANNT', params: { mvId: b.mvId } };
  const stufe = stufeVon(mv);
  const falsch = (erwartet: string): Fehler => ({
    code: 'ESKALATION_STUFE',
    params: { mvId: mv.id, stufe, status: e.status, erwartet },
  });
  switch (b.typ) {
    case 'mahnen':
      if (e.status !== 'AKTIV' || stufe !== 'KEINE') return falsch('AKTIV, Stufe KEINE');
      if (mv.rueckstandCent <= 0) return { code: 'KEIN_RUECKSTAND', params: { mvId: mv.id } };
      break;
    case 'abmahnen':
      if (e.status !== 'AKTIV' || stufe !== 'MAHNUNG') return falsch('AKTIV, Stufe MAHNUNG');
      if (s.uhr.monat < plusMonate(mv.stufeSeit ?? s.uhr.monat, pw('lease.eskalation.mahnfrist'))) {
        return {
          code: 'FRIST_NICHT_ERREICHT',
          params: {
            mvId: mv.id,
            fruehestens: plusMonate(mv.stufeSeit ?? s.uhr.monat, pw('lease.eskalation.mahnfrist')),
          },
        };
      }
      break;
    case 'stunden': {
      if (e.status !== 'AKTIV' || (stufe !== 'KEINE' && stufe !== 'MAHNUNG' && stufe !== 'ABMAHNUNG'))
        return falsch('AKTIV, Stufe unter KUENDIGUNG');
      if (mv.rueckstandCent <= 0) return { code: 'KEIN_RUECKSTAND', params: { mvId: mv.id } };
      if (mv.stundung) return falsch('ohne laufende Stundung');
      const max = pw('lease.stundung.monateMax');
      if (!Number.isInteger(b.monate) || b.monate < 1 || b.monate > max)
        return { code: 'MONATE_UNGUELTIG', params: { monate: b.monate, max } };
      return null;
    }
    case 'kuendigenWegenVerzug': {
      if (e.status !== 'AKTIV' || stufe === 'KUENDIGUNG' || stufe === 'RAEUMUNG') return falsch('AKTIV');
      const schwelle = kuendigungsSchwelleCent(mv);
      if (mv.rueckstandCent < schwelle)
        return {
          code: 'RUECKSTAND_ZU_GERING',
          params: { mvId: mv.id, rueckstandCent: mv.rueckstandCent, schwelleCent: schwelle },
        };
      break;
    }
    case 'raeumungsklage':
      if (e.status !== 'KUENDIGUNG' || mv.kuendigung?.durch !== 'EIGENTUEMER')
        return falsch('KUENDIGUNG durch den Eigentümer');
      break;
  }
  const kosten = eskalationsKosten(b.typ);
  if (s.konten.giroCent < kosten)
    return { code: 'GELD_FEHLT', params: { mvId: mv.id, kostenCent: kosten, kontoCent: s.konten.giroCent } };
  return null;
}

/** Offene Entscheidungsnachrichten zu diesem Vertrag gelten mit dem Befehl als entschieden. */
function nachrichtenEntscheiden(s: Spielstand, mvId: string, option: string): Spielstand['posteingang'] {
  const neu: Record<string, Nachricht> = { ...s.posteingang };
  for (const [id, n] of Object.entries(s.posteingang)) {
    if (
      n.status === 'OFFEN' &&
      (n.code === 'MIETER_VERZUG' || n.code === 'MIETER_AUSFALL') &&
      n.params.mvId === mvId
    ) {
      neu[id] = { ...n, gelesen: true, gewaehlt: option, status: 'ENTSCHIEDEN', stoppt: false };
    }
  }
  return neu;
}

export function wendeEskalationBefehlAn(s: Spielstand, b: EskalationsBefehl): Spielstand {
  const mv = s.mietvertraege[b.mvId] as Mietvertrag;
  const e = s.einheiten[mv.einheitId] as Einheit;
  const monat = s.uhr.monat;
  const kosten = eskalationsKosten(b.typ);
  const gebucht =
    kosten > 0
      ? bucheSofort(s, {
          art: 'RECHTSKOSTEN_MIETER',
          betragCent: -kosten,
          objektId: e.objektId,
          einheitId: e.id,
        })
      : s;
  let vertrag: Mietvertrag = mv;
  let einheit: Einheit = e;
  switch (b.typ) {
    case 'mahnen':
      vertrag = { ...mv, stufe: 'MAHNUNG', stufeSeit: monat };
      break;
    case 'abmahnen':
      vertrag = { ...mv, stufe: 'ABMAHNUNG', stufeSeit: monat };
      break;
    case 'stunden': {
      const { zusatzrateCent } = stundungsPlan(mv.rueckstandCent, b.monate);
      vertrag = {
        ...mv,
        unter: 'STUNDUNG',
        stufe: 'KEINE',
        stundung: { zusatzrateCent, bis: plusMonate(monat, b.monate) },
      };
      break;
    }
    case 'kuendigenWegenVerzug':
      vertrag = {
        ...mv,
        stufe: 'KUENDIGUNG',
        stufeSeit: monat,
        kuendigung: { durch: 'EIGENTUEMER', auszug: plusMonate(monat, pw('lease.eskalation.geduld')) },
      };
      einheit = { ...e, status: 'KUENDIGUNG', seit: monat };
      break;
    case 'raeumungsklage':
      vertrag = { ...mv, stufe: 'RAEUMUNG', stufeSeit: monat };
      einheit = { ...e, status: 'RAEUMUNG', seit: monat };
      break;
  }
  return {
    ...gebucht,
    mietvertraege: { ...gebucht.mietvertraege, [mv.id]: vertrag },
    einheiten: { ...gebucht.einheiten, [e.id]: einheit },
    posteingang: nachrichtenEntscheiden(gebucht, mv.id, OPTION_ZU_BEFEHL[b.typ]),
  };
}
