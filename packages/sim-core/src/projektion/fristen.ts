/**
 * Fristen und Termine (03 S-40 „Demnächst“, Z10): jede Frist, die ein Selektor des Kerns kennt, genau einmal. Der Kern liefert
 * Codes und Parameter, die Oberfläche formuliert (03 §3.1). Quellen: Vermietung (Sperrfrist, Staffel, Auszug), Betriebskosten
 * (Frist der Abrechnung, Vorauszahlung), WEG (Versammlung, Sonderumlage), Darlehen (Ende der Zinsbindung) und regulatorische
 * Stichtage aus den Parametern. `bekannt` unterscheidet feste Termine von solchen, die erst eintreten, wenn etwas beschlossen
 * oder entschieden wird. Rein lesend, ändert nichts (INV-08).
 */
import { stichtagMonat } from '../betriebskosten/katalog.ts';
import { abrechnungenSortiert } from '../betriebskosten/select.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { bescheideSortiert } from '../steuer/jahr.ts';
import type { Steuerjahr } from '../steuer/typen.ts';
import { staffelEnde } from '../vermietung/mietart.ts';
import { indexFruehestens, sperrfristen } from '../vermietung/mieterhoehung.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import type { Weg } from '../weg/typen.ts';
import { naechsterVersammlungsMonat } from '../weg/versammlung.ts';

export type FristArt = 'ABRECHNUNG' | 'WEG' | 'MIETE' | 'DARLEHEN' | 'STEUER' | 'REGEL';

export type FristCode =
  | 'NKA_FRIST'
  | 'VORAUSZAHLUNG_WIRKT'
  | 'WEG_VERSAMMLUNG'
  | 'WEG_SONDERUMLAGE_FAELLIG'
  | 'WEG_SONDERUMLAGE_MOEGLICH'
  | 'MIETE_ERHOEHUNG_MOEGLICH'
  | 'MIETE_STAFFEL'
  | 'MIETE_AUSZUG'
  | 'DARLEHEN_ZINSBINDUNG_ENDE'
  | 'STEUER_ERKLAERUNG'
  | 'STEUER_BESCHEID'
  | 'REGEL_FERNABLESUNG'
  | 'REGEL_CO2_5A';

export const FRIST_ART: Readonly<Record<FristCode, FristArt>> = {
  NKA_FRIST: 'ABRECHNUNG',
  VORAUSZAHLUNG_WIRKT: 'ABRECHNUNG',
  WEG_VERSAMMLUNG: 'WEG',
  WEG_SONDERUMLAGE_FAELLIG: 'WEG',
  WEG_SONDERUMLAGE_MOEGLICH: 'WEG',
  MIETE_ERHOEHUNG_MOEGLICH: 'MIETE',
  MIETE_STAFFEL: 'MIETE',
  MIETE_AUSZUG: 'MIETE',
  DARLEHEN_ZINSBINDUNG_ENDE: 'DARLEHEN',
  STEUER_ERKLAERUNG: 'STEUER',
  STEUER_BESCHEID: 'STEUER',
  REGEL_FERNABLESUNG: 'REGEL',
  REGEL_CO2_5A: 'REGEL',
};

export interface Frist {
  /** Stabile Id: Code und Bezug. Jede Frist erscheint genau einmal. */
  id: string;
  code: FristCode;
  art: FristArt;
  monat: MonthIndex;
  /** Fester Termin (`true`) oder Termin unter einer Bedingung, etwa wenn ein Antrag beschlossen wird (`false`). */
  bekannt: boolean;
  objektId?: string;
  einheitId?: string;
  /** Parameter für den Text (Jahr, Betrag, Abrechnung). */
  params: Record<string, number | string>;
}

function frist(
  code: FristCode,
  bezug: string,
  monat: MonthIndex,
  bekannt: boolean,
  rest: Pick<Frist, 'objektId' | 'einheitId'> & { params?: Frist['params'] } = {},
): Frist {
  return {
    id: `${code}:${bezug}`,
    code,
    art: FRIST_ART[code],
    monat,
    bekannt,
    ...(rest.objektId ? { objektId: rest.objektId } : {}),
    ...(rest.einheitId ? { einheitId: rest.einheitId } : {}),
    params: rest.params ?? {},
  };
}

function abrechnungsFristen(s: Spielstand): Frist[] {
  const aus: Frist[] = [];
  for (const a of abrechnungenSortiert(s)) {
    const nochNichtDa = a.status === 'OFFEN' || (a.status === 'ERSTELLT' && a.versandMonat === undefined);
    if (nochNichtDa && a.frist >= s.uhr.monat) {
      aus.push(
        frist('NKA_FRIST', a.id, a.frist, true, {
          objektId: a.objektId,
          einheitId: a.einheitId,
          params: { abrechnungId: a.id, jahr: a.jahr },
        }),
      );
    }
  }
  for (const id of Object.keys(s.mietvertraege).sort()) {
    const mv = s.mietvertraege[id] as Mietvertrag;
    const e = s.einheiten[mv.einheitId];
    if (mv.bkAnpassung && mv.bkAnpassung.wirksamAb >= s.uhr.monat) {
      aus.push(
        frist('VORAUSZAHLUNG_WIRKT', mv.id, mv.bkAnpassung.wirksamAb, true, {
          ...(e ? { objektId: e.objektId } : {}),
          einheitId: mv.einheitId,
          params: { mvId: mv.id, betragCent: mv.bkAnpassung.betragCent },
        }),
      );
    }
  }
  return aus;
}

function wegFristen(s: Spielstand): Frist[] {
  const aus: Frist[] = [];
  for (const id of Object.keys(s.weg).sort()) {
    const weg = s.weg[id] as Weg;
    const objektId = weg.objektId;
    const versammlung = naechsterVersammlungsMonat(weg, s.uhr.monat);
    aus.push(frist('WEG_VERSAMMLUNG', weg.id, versammlung, true, { objektId, params: { wegId: weg.id } }));
    for (const b of weg.beschluesse) {
      if (b.ergebnis === 'ANGENOMMEN' && !b.gebucht && b.faelligMonat >= s.uhr.monat) {
        aus.push(
          frist('WEG_SONDERUMLAGE_FAELLIG', `${weg.id}:${b.id}`, b.faelligMonat, true, {
            objektId,
            params: { wegId: weg.id, beschlussId: b.id, betragGesamtCent: b.betragGesamtCent },
          }),
        );
      }
      if (b.ergebnis === undefined && b.versammlung >= s.uhr.monat) {
        aus.push(
          frist('WEG_SONDERUMLAGE_MOEGLICH', `${weg.id}:${b.id}`, b.faelligMonat, false, {
            objektId,
            params: { wegId: weg.id, beschlussId: b.id, betragGesamtCent: b.betragGesamtCent },
          }),
        );
      }
    }
  }
  return aus;
}

function vermietungsFristen(s: Spielstand): Frist[] {
  const aus: Frist[] = [];
  for (const id of Object.keys(s.mietvertraege).sort()) {
    const mv = s.mietvertraege[id] as Mietvertrag;
    if (mv.ende !== undefined) continue;
    const e = s.einheiten[mv.einheitId];
    const ort = { ...(e ? { objektId: e.objektId } : {}), einheitId: mv.einheitId };
    const sp = sperrfristen(mv);
    const moeglich = (
      mv.art === 'INDEX'
        ? indexFruehestens(mv)
        : Math.max(sp.unveraendert15ErfuelltAb, sp.seitLetzter12ErfuelltAb, staffelEnde(mv) ?? 0)
    ) as MonthIndex;
    if (moeglich > s.uhr.monat && mv.vormerkung === undefined) {
      aus.push(frist('MIETE_ERHOEHUNG_MOEGLICH', mv.id, moeglich, true, { ...ort, params: { mvId: mv.id } }));
    }
    const naechsteStaffel = (mv.staffel ?? []).find((x) => x.ab > s.uhr.monat);
    if (naechsteStaffel) {
      aus.push(
        frist('MIETE_STAFFEL', mv.id, naechsteStaffel.ab, true, {
          ...ort,
          params: { mvId: mv.id, kaltmieteCent: naechsteStaffel.kaltmieteCent },
        }),
      );
    }
    if (mv.kuendigung && mv.kuendigung.auszug >= s.uhr.monat) {
      aus.push(
        frist('MIETE_AUSZUG', mv.id, mv.kuendigung.auszug, true, {
          ...ort,
          params: { mvId: mv.id, durch: mv.kuendigung.durch },
        }),
      );
    }
  }
  return aus;
}

function darlehensFristen(s: Spielstand): Frist[] {
  return Object.keys(s.darlehen)
    .sort()
    .map((id) => s.darlehen[id])
    .flatMap((d) =>
      d && d.status === 'AUSGEZAHLT' && d.bindungEnde >= s.uhr.monat
        ? [
            frist('DARLEHEN_ZINSBINDUNG_ENDE', d.id, d.bindungEnde, true, {
              objektId: d.objektId,
              params: { darlehenId: d.id, restschuldCent: d.restschuldCent },
            }),
          ]
        : [],
    );
}

/**
 * Steuer (Z12): letzter Abgabemonat jeder offenen Erklärung (fester Termin) und der Monat, in dem ein terminierter Bescheid
 * ankommt. Den Bescheidmonat kennt nur das Finanzamt: Der Termin gilt als noch nicht sicher (Wurf je Jahr, `tax.bescheid.dauer`).
 */
function steuerFristen(s: Spielstand): Frist[] {
  const aus: Frist[] = [];
  for (const k of Object.keys(s.steuer.jahre).sort()) {
    const j = s.steuer.jahre[k] as Steuerjahr;
    if (j.status === 'ERKLAERUNG_OFFEN' && j.frist >= s.uhr.monat) {
      aus.push(frist('STEUER_ERKLAERUNG', String(j.jahr), j.frist, true, { params: { jahr: j.jahr } }));
    }
  }
  for (const b of bescheideSortiert(s)) {
    if (!b.gebucht && b.monat >= s.uhr.monat) {
      aus.push(
        frist('STEUER_BESCHEID', b.id, b.monat, false, {
          params: { jahr: b.jahr, art: b.art, bescheidId: b.id },
        }),
      );
    }
  }
  return aus;
}

/** Regulatorische Stichtage, die noch kommen (Parameter `opex.stichtag.*`), und zwar nur, wenn der Spieler vermietet. */
function regelFristen(s: Spielstand): Frist[] {
  if (Object.keys(s.mietvertraege).length === 0) return [];
  const aus: Frist[] = [];
  const fern = stichtagMonat('opex.stichtag.fernablesung');
  if (fern >= s.uhr.monat) aus.push(frist('REGEL_FERNABLESUNG', 'fernablesung', fern, true));
  const co2 = stichtagMonat('opex.stichtag.co2Paragraf5a');
  if (co2 >= s.uhr.monat) aus.push(frist('REGEL_CO2_5A', 'co2', co2, true));
  return aus;
}

/** Alle anstehenden Fristen ab dem aktuellen Monat, nach Monat, Art und Id sortiert. */
export function fristen(s: Spielstand): Frist[] {
  return [
    ...abrechnungsFristen(s),
    ...wegFristen(s),
    ...vermietungsFristen(s),
    ...darlehensFristen(s),
    ...steuerFristen(s),
    ...regelFristen(s),
  ].sort((a, b) => a.monat - b.monat || a.art.localeCompare(b.art) || a.id.localeCompare(b.id));
}
