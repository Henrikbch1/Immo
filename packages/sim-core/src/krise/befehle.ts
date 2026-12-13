/**
 * Befehle der Krise (02 §2.17, 03 O-08): Zahlungspriorität setzen, Option wählen oder ablehnen, Darlehen stunden,
 * Freihandverkauf. Jede Wirkung steht vorab in `krisenOptionen` (INV-08). Der Fortgang der Bank liegt in `engine.ts`.
 */
import { produce } from 'immer';
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { notverkaufRezept } from '../verkauf/notverkauf.ts';
import { aktiverVorgang } from '../verkauf/select.ts';
import type { Welt } from '../welt/typen.ts';
import { krisenZustand } from './eskalation.ts';
import {
  type Glaeubiger,
  type KrisenZustand,
  OPTION_IDS,
  type OptionId,
  STANDARD_PRIORITAET,
} from './typen.ts';

export type KrisenBefehl = Extract<
  Befehl,
  { typ: 'prioritaetSetzen' | 'optionWaehlen' | 'stundungBeantragen' | 'freihandverkauf' }
>;

function mitKrise(s: Spielstand, k: KrisenZustand): Spielstand {
  return { ...s, krise: k };
}

function markiere(k: KrisenZustand, id: OptionId, st: 'GEWAEHLT' | 'ABGELEHNT'): KrisenZustand {
  return { ...k, optionen: { ...k.optionen, [id]: st } };
}

function inKette(s: Spielstand): boolean {
  const k = krisenZustand(s);
  return k.stufe !== 'GRUEN' || Object.keys(k.optionen).length > 0;
}

export function krisenFehler(s: Spielstand, b: KrisenBefehl, welt: Welt | null): Fehler | null {
  const k = krisenZustand(s);
  if (k.lauflende) return { code: 'KRISE_VORBEI', params: {} };
  switch (b.typ) {
    case 'prioritaetSetzen': {
      const r = b.reihenfolge;
      const ok = r.length === STANDARD_PRIORITAET.length && STANDARD_PRIORITAET.every((g) => r.includes(g));
      return ok ? null : { code: 'PRIORITAET_UNGUELTIG', params: {} };
    }
    case 'optionWaehlen': {
      if (!inKette(s)) return { code: 'KRISE_NICHT_AKTIV', params: {} };
      if (b.optionId === 'NICHTS') return null;
      if (!OPTION_IDS.includes(b.optionId))
        return { code: 'OPTION_UNBEKANNT', params: { optionId: String(b.optionId) } };
      if ((k.optionen[b.optionId] ?? 'VERFUEGBAR') !== 'VERFUEGBAR')
        return { code: 'OPTION_ENTSCHIEDEN', params: { optionId: b.optionId } };
      if (b.annehmen && (b.optionId === 'STUNDUNG' || b.optionId === 'VERKAUF'))
        return { code: 'OPTION_BRAUCHT_ZIEL', params: { optionId: b.optionId } };
      return null;
    }
    case 'stundungBeantragen': {
      if (!inKette(s)) return { code: 'KRISE_NICHT_AKTIV', params: {} };
      const d = Object.hasOwn(s.darlehen, b.darlehenId) ? s.darlehen[b.darlehenId] : undefined;
      if (d?.status !== 'AUSGEZAHLT')
        return { code: 'DARLEHEN_UNBEKANNT', params: { darlehenId: b.darlehenId } };
      if (d.stundungBis !== undefined && d.stundungBis >= s.uhr.monat)
        return { code: 'STUNDUNG_LAEUFT', params: { darlehenId: d.id } };
      // Eine Stundung je Krise: nach Ablauf oder Ablehnung erst wieder in einer neuen Krise (Optionen gelten je Kette).
      if ((k.optionen.STUNDUNG ?? 'VERFUEGBAR') !== 'VERFUEGBAR')
        return { code: 'OPTION_ENTSCHIEDEN', params: { optionId: 'STUNDUNG' } };
      return null;
    }
    case 'freihandverkauf': {
      if (!inKette(s)) return { code: 'KRISE_NICHT_AKTIV', params: {} };
      if (!welt) return { code: 'WELT_FEHLT', params: {} };
      if (!Object.hasOwn(s.objekte, b.objektId))
        return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
      const aktiv = aktiverVorgang(s, b.objektId);
      if (aktiv?.notlage)
        return { code: 'VERKAUF_LAEUFT', params: { objektId: b.objektId, vorgangId: aktiv.id } };
      return null;
    }
  }
}

export function wendeKrisenBefehlAn(s: Spielstand, b: KrisenBefehl, welt: Welt | null): Spielstand {
  const k = krisenZustand(s);
  const monat = s.uhr.monat;
  switch (b.typ) {
    case 'prioritaetSetzen':
      return mitKrise(s, { ...k, prioritaet: [...b.reihenfolge] as Glaeubiger[] });
    case 'optionWaehlen': {
      if (b.optionId === 'NICHTS') {
        // „Nichts tun“: jede offene Option gilt als abgelehnt, die Standardfolge der Bank bleibt.
        const optionen = { ...k.optionen };
        for (const id of OPTION_IDS)
          if ((optionen[id] ?? 'VERFUEGBAR') === 'VERFUEGBAR') optionen[id] = 'ABGELEHNT';
        return mitKrise(s, { ...k, optionen });
      }
      if (!b.annehmen) return mitKrise(s, markiere(k, b.optionId, 'ABGELEHNT'));
      if (b.optionId === 'NEBENJOB')
        return mitKrise(s, {
          ...markiere(k, 'NEBENJOB', 'GEWAEHLT'),
          nebenjobBis: plusMonate(monat, pw('crisis.nebenjob.monate') - 1),
        });
      const betrag = pw('crisis.familie.betragCent');
      const x = bucheSofort(s, { art: 'FAMILIENDARLEHEN', betragCent: betrag });
      return mitKrise(x, {
        ...markiere(k, 'FAMILIENDARLEHEN', 'GEWAEHLT'),
        familienRateCent: Math.floor(betrag / pw('crisis.familie.monate')),
        familienBis: plusMonate(monat, pw('crisis.familie.monate') - 1),
      });
    }
    case 'stundungBeantragen': {
      // Die Bank stundet alle laufenden Raten zusammen (eine Entscheidung, wie die Folgenvorschau sie zeigt, INV-08).
      // `darlehenId` nennt das Darlehen, mit dem der Antrag gestellt wird.
      if (!s.darlehen[b.darlehenId]) return s;
      const bis = plusMonate(monat, pw('crisis.stundung.monate') - 1);
      const darlehen = { ...s.darlehen };
      for (const d of Object.values(s.darlehen))
        if (d.status === 'AUSGEZAHLT' && (d.stundungBis === undefined || d.stundungBis < monat))
          darlehen[d.id] = { ...d, stundungBis: bis };
      return mitKrise({ ...s, darlehen }, markiere(k, 'STUNDUNG', 'GEWAEHLT'));
    }
    case 'freihandverkauf': {
      if (!welt) return s;
      const z = strom(s.meta.seed, 'SALE', 'freihand', b.objektId, monat);
      const rezept = notverkaufRezept(s, welt, b.objektId, 'NOTVERKAUF', monat, z);
      if (!rezept) return s;
      return mitKrise(produce(s, rezept), markiere(k, 'VERKAUF', 'GEWAEHLT'));
    }
  }
}
