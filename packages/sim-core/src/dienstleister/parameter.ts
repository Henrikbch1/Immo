/**
 * Parameter der Dienstleister (02 §2.7 und §2.10, ADR 0009). Honorare sind ohne Beleg (LR-42, Recherche 12 §8.3 „LÜCKE“) und
 * deshalb GESCHÄTZT; die Qualität je Rolle ist eine Annahme. Die Wirkung auf Zeit (AP) steht in `player.ap.*`.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import type { Rolle } from '../spieler/delegation.ts';

const STAND = '2026-12-07';
const Q =
  '02 §2.7, §2.10; Recherche 12 §8.3; IC-Vault [[Verwaltungskosten]], [[Hausverwalter]] (Vault-Stand 2026-09-30; belegt nur: Honorar nie umlagefähig, § 1 Abs. 2 Nr. 1 BetrKV; Höhe und Qualität: keine Quelle, LR-42)';

export type WaehlbareRolle = Exclude<Rolle, 'WEG_VERWALTER'>;
const ROLLEN: readonly WaehlbareRolle[] = ['HAUSVERWALTUNG', 'MIETVERWALTUNG', 'SEV'];

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  luecke?: string,
  hinweis?: string,
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: Q,
      stand: STAND,
      ...(luecke ? { luecke } : {}),
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

const HONORAR: Record<WaehlbareRolle, number> = { HAUSVERWALTUNG: 3_500, MIETVERWALTUNG: 3_000, SEV: 2_500 };
const QUALITAET: Record<WaehlbareRolle, number> = {
  HAUSVERWALTUNG: 8_000,
  MIETVERWALTUNG: 7_500,
  SEV: 7_000,
};

export const DIENSTLEISTER_PARAMETER = Object.fromEntries([
  ...ROLLEN.map((r) =>
    p(
      `weg.verwaltung.kosten.${r}`,
      `Honorar ${r} je Einheit und Monat`,
      HONORAR[r],
      'cent',
      'GESCHÄTZT',
      'LR-42',
      'Annahme ohne Beleg; nie umlagefähig ([[Verwaltungskosten]]).',
    ),
  ),
  ...ROLLEN.map((r) =>
    p(
      `dienstleister.qualitaet.${r}`,
      `Qualität ${r}`,
      QUALITAET[r],
      'bp',
      'GESCHÄTZT',
      'LR-42',
      'Annahme: höhere Qualität senkt die Fehlerrate der übernommenen Aufgaben.',
    ),
  ),
  p(
    'dienstleister.fehler.minderungMax',
    'Höchste Minderung der Fehlerrate durch Dienstleister-Qualität',
    9_000,
    'bp',
    'DESIGN',
  ),
  p('dienstleister.laufzeit.min', 'Mindestlaufzeit des Verwaltervertrags', 6, 'monate', 'DESIGN'),
]) as Record<DienstleisterParameterId, Parameter>;

export type DienstleisterParameterId =
  | `weg.verwaltung.kosten.${WaehlbareRolle}`
  | `dienstleister.qualitaet.${WaehlbareRolle}`
  | 'dienstleister.fehler.minderungMax'
  | 'dienstleister.laufzeit.min';
