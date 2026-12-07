/**
 * Befehle der Versicherungen (02 §2.12, Z11): Police abschließen und kündigen, Leerstand melden, Schaden melden oder selbst
 * tragen. Die Befehle ändern nur Zustand; Prämien, Schadenwürfe und Regulierung laufen im Monatswechsel (`engine.ts`).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bp, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { bearbeitungsdauer } from './schaden.ts';
import {
  deckungsVorschau,
  neuwertCent,
  objektSkalaBp,
  policenVonObjekt,
  policeOrNull,
  schadenOrNull,
} from './select.ts';
import { POLICE_WAEHLBAR, type Police, type Schadenfall } from './typen.ts';

export type VersicherungsBefehl = Extract<
  Befehl,
  {
    typ:
      | 'policeAbschliessen'
      | 'policeKuendigen'
      | 'leerstandMelden'
      | 'schadenMelden'
      | 'schadenSelbstTragen';
  }
>;

const EINS = 10_000;
/** Policen, deren Prämie im Hausgeld oder als Nr. 13 umlagefähig ist (Mietausfall und Rechtsschutz nie). */
const UMLAGEFAEHIG: readonly Police['art'][] = ['GEBAEUDE', 'ELEMENTAR', 'HAFTPFLICHT', 'GEWAESSER', 'GLAS'];

export function policeId(objektId: string, art: Police['art'], nr = 1): string {
  return `P-${objektId}-${art}${nr > 1 ? `-${nr}` : ''}`;
}

/** Nächste freie Police-Id (nach einer Kündigung mit Nummer). */
function freieId(s: Spielstand, objektId: string, art: Police['art']): string {
  let nr = 1;
  while (policeOrNull(s, policeId(objektId, art, nr))) nr++;
  return policeId(objektId, art, nr);
}

function aktiveDerArt(s: Spielstand, objektId: string, art: Police['art']): Police | undefined {
  return policenVonObjekt(s, objektId).find(
    (p) => p.art === art && (p.gekuendigtZum === undefined || p.gekuendigtZum >= s.uhr.monat),
  );
}

export function versicherungsFehler(s: Spielstand, b: VersicherungsBefehl): Fehler | null {
  switch (b.typ) {
    case 'policeAbschliessen': {
      if (!Object.hasOwn(s.objekte, b.objektId))
        return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
      if (!POLICE_WAEHLBAR.includes(b.art))
        return { code: 'POLICE_ART_UNGUELTIG', params: { art: String(b.art) } };
      if (aktiveDerArt(s, b.objektId, b.art)) return { code: 'POLICE_EXISTIERT', params: { art: b.art } };
      if (
        !Number.isSafeInteger(b.summeAnteilBp) ||
        b.summeAnteilBp < pw('insurance.summe.min') ||
        b.summeAnteilBp > EINS
      )
        return { code: 'BETRAG_UNGUELTIG', params: { summeAnteilBp: b.summeAnteilBp } };
      return null;
    }
    case 'policeKuendigen': {
      const p = policeOrNull(s, b.policeId);
      if (!p) return { code: 'POLICE_UNBEKANNT', params: { policeId: b.policeId } };
      if (p.ueberWeg) return { code: 'POLICE_WEG', params: { policeId: p.id } };
      if (p.gekuendigtZum !== undefined) return { code: 'POLICE_GEKUENDIGT', params: { policeId: p.id } };
      return null;
    }
    case 'leerstandMelden': {
      if (!Object.hasOwn(s.objekte, b.objektId))
        return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
      if (Object.hasOwn(s.versicherung.leerstandGemeldet, b.objektId))
        return { code: 'LEERSTAND_GEMELDET', params: { objektId: b.objektId } };
      return null;
    }
    case 'schadenMelden':
    case 'schadenSelbstTragen': {
      const x = schadenOrNull(s, b.schadenId);
      if (!x) return { code: 'SCHADEN_UNBEKANNT', params: { schadenId: b.schadenId } };
      if (x.status !== 'ENTSTANDEN') return { code: 'SCHADEN_STATUS', params: { status: x.status } };
      return null;
    }
  }
}

function mitVersicherung(s: Spielstand, v: Partial<Spielstand['versicherung']>): Spielstand {
  return { ...s, versicherung: { ...s.versicherung, ...v } };
}

export function wendeVersicherungsBefehlAn(s: Spielstand, b: VersicherungsBefehl): Spielstand {
  switch (b.typ) {
    case 'policeAbschliessen': {
      const neuwert = neuwertCent(s, b.objektId);
      const p: Police = {
        id: freieId(s, b.objektId, b.art),
        objektId: b.objektId,
        art: b.art,
        abgeschlossenMonat: s.uhr.monat,
        praemieJahrCent: cents(
          roundHalfAwayFromZero(
            (((pw(`insurance.praemie.${b.art}`) * b.summeAnteilBp) / EINS) * objektSkalaBp(s, b.objektId)) /
              EINS,
          ),
        ),
        selbstbehaltCent: cents(pw(`insurance.selbstbehalt.${b.art}`)),
        summeCent: cents(roundHalfAwayFromZero((neuwert * b.summeAnteilBp) / EINS)),
        umlagefaehig: UMLAGEFAEHIG.includes(b.art),
      };
      return mitVersicherung(s, { policen: { ...s.versicherung.policen, [p.id]: p } });
    }
    case 'policeKuendigen': {
      const p = s.versicherung.policen[b.policeId] as Police;
      return mitVersicherung(s, {
        policen: { ...s.versicherung.policen, [p.id]: { ...p, gekuendigtZum: s.uhr.monat } },
      });
    }
    case 'leerstandMelden':
      return mitVersicherung(s, {
        leerstandGemeldet: { ...s.versicherung.leerstandGemeldet, [b.objektId]: s.uhr.monat },
      });
    case 'schadenMelden': {
      const x = s.versicherung.schaeden[b.schadenId] as Schadenfall;
      const d = deckungsVorschau(s, x, s.uhr.monat);
      const dauer = bearbeitungsdauer(strom(s.meta.seed, 'INSURANCE', x.id, 'dauer'));
      const neu: Schadenfall = {
        ...x,
        status: d.leistungCent > 0 ? 'GEMELDET' : 'REGULIERT',
        deckung: d,
        regulierungMonat: plusMonate(s.uhr.monat, d.leistungCent > 0 ? dauer : 0),
      };
      // Ein gemeldeter, gedeckter Schaden verteuert die Police (Aufschlag).
      const police = d.policeId && d.leistungCent > 0 ? policeOrNull(s, d.policeId) : undefined;
      const policen = police
        ? {
            ...s.versicherung.policen,
            [police.id]: {
              ...police,
              aufschlagBp: bp((police.aufschlagBp ?? 0) + pw('insurance.aufschlag.schaden')),
            },
          }
        : s.versicherung.policen;
      return mitVersicherung(s, { schaeden: { ...s.versicherung.schaeden, [x.id]: neu }, policen });
    }
    case 'schadenSelbstTragen': {
      const x = s.versicherung.schaeden[b.schadenId] as Schadenfall;
      return mitVersicherung(s, {
        schaeden: { ...s.versicherung.schaeden, [x.id]: { ...x, status: 'SELBST_GETRAGEN' } },
      });
    }
  }
}
