/**
 * Parameter der Aufdeckung (02 §2.4 „Kosten/Dauer“ und Tabelle „Parameter“; ADR 0009). Dauer und Kosten GESCHÄTZT
 * (LR-13, LR-10), Genauigkeit und Erkennungsrate Spielmechanik (DESIGN).
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const QUELLE =
  '02 §2.4 (Kosten/Dauer: Besichtigung 1 Monat, Unterlagen 1 bis 2 Monate); Zahlenwert Annahme Z6';
const STAND = '2026-12-04';

export type AkquiseParameterId =
  | 'acq.dauer.besichtigung'
  | 'acq.dauer.unterlagen.min'
  | 'acq.dauer.unterlagen.max'
  | 'acq.kosten.besichtigung'
  | 'acq.kosten.unterlagen'
  | 'acq.genauigkeit.besichtigung'
  | 'acq.genauigkeit.besichtigung.flaeche'
  | 'acq.genauigkeit.geprueft'
  | 'acq.besichtigung.verdacht.feuchte';

function p(
  id: AkquiseParameterId,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  o: { luecke?: string; hinweis?: string; quelle?: string } = {},
): [AkquiseParameterId, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: o.quelle ?? QUELLE,
      stand: STAND,
      ...(o.hinweis ? { hinweis: o.hinweis } : {}),
      ...(o.luecke ? { luecke: o.luecke } : {}),
    },
  ];
}

const MATRIX = '02 §2.4 Aufdeckungsmatrix und Parameter acq.genauigkeit.*';

export const AKQUISE_PARAMETER = Object.fromEntries([
  p('acq.dauer.besichtigung', 'Dauer Besichtigung inklusive Terminierung', 1, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
  }),
  p('acq.dauer.unterlagen.min', 'Dauer Unterlagen, mindestens', 1, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
  }),
  p('acq.dauer.unterlagen.max', 'Dauer Unterlagen, höchstens', 2, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
    hinweis:
      'Behördenauskünfte und Vorkaufsrecht verzögern; die Dauer wird je Auftrag gleichverteilt gezogen.',
  }),
  p('acq.kosten.besichtigung', 'Kosten einer Besichtigung (Fahrt, Zeit)', 5_000, 'cent', 'GESCHÄTZT', {
    luecke: 'LR-13',
    hinweis: 'Annahme Z6.',
  }),
  p(
    'acq.kosten.unterlagen',
    'Kosten der Unterlagen (Grundbuchauszug, Baulastenauskunft, Behördenauskünfte)',
    15_000,
    'cent',
    'GESCHÄTZT',
    {
      luecke: 'LR-13',
      hinweis: 'Annahme Z6, Grundbuchauszug real etwa 10 bis 20 €, Baulastenauskunft etwa 30 bis 100 €.',
    },
  ),
  p(
    'acq.genauigkeit.besichtigung',
    'Schätzspanne der Besichtigung für Kosten sichtbarer Mängel, ±',
    2_000,
    'bp',
    'DESIGN',
    { quelle: MATRIX, hinweis: '02 §2.4 nennt für die Besichtigung ±20 %.' },
  ),
  p(
    'acq.genauigkeit.besichtigung.flaeche',
    'Schätzspanne der Besichtigung für die Wohnfläche (grob abgeschritten), ±',
    500,
    'bp',
    'DESIGN',
    { quelle: MATRIX, hinweis: 'Annahme Z6.' },
  ),
  p(
    'acq.genauigkeit.geprueft',
    'Genauigkeit geprüfter Werte (Unterlage, Mikrolage vor Ort), ±',
    0,
    'bp',
    'DESIGN',
    {
      quelle: MATRIX,
      hinweis:
        'Unterlagen nennen den Wert selbst (Mietvertrag, Aufmaß nach WoFlV); 0 heißt exakt laut Unterlage.',
    },
  ),
  p(
    'acq.besichtigung.verdacht.feuchte',
    'Wahrscheinlichkeit, dass eine Besichtigung vorhandene Feuchte bemerkt (Verdacht)',
    7_000,
    'bp',
    'DESIGN',
    {
      quelle: MATRIX,
      hinweis: 'Annahme Z6. Die Ursache klärt erst ein Gutachter (Matrix: Besichtigung „Verdacht“).',
    },
  ),
]) as Record<AkquiseParameterId, Parameter>;

export interface AkquiseParameter {
  dauerBesichtigung: number;
  dauerUnterlagenMin: number;
  dauerUnterlagenMax: number;
  kostenBesichtigungCent: number;
  kostenUnterlagenCent: number;
  genauigkeitBesichtigungBp: number;
  genauigkeitFlaecheBp: number;
  genauigkeitGeprueftBp: number;
  verdachtFeuchteBp: number;
}

function wert(id: AkquiseParameterId): number {
  return AKQUISE_PARAMETER[id].wert;
}

export function akquiseParameter(): AkquiseParameter {
  return {
    dauerBesichtigung: wert('acq.dauer.besichtigung'),
    dauerUnterlagenMin: wert('acq.dauer.unterlagen.min'),
    dauerUnterlagenMax: wert('acq.dauer.unterlagen.max'),
    kostenBesichtigungCent: wert('acq.kosten.besichtigung'),
    kostenUnterlagenCent: wert('acq.kosten.unterlagen'),
    genauigkeitBesichtigungBp: wert('acq.genauigkeit.besichtigung'),
    genauigkeitFlaecheBp: wert('acq.genauigkeit.besichtigung.flaeche'),
    genauigkeitGeprueftBp: wert('acq.genauigkeit.geprueft'),
    verdachtFeuchteBp: wert('acq.besichtigung.verdacht.feuchte'),
  };
}
