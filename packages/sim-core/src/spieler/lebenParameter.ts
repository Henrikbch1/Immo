/** Parameter zu Gehaltsentwicklung und Lebensereignissen (Z29 T7, 02 §2.7, ADR 0009). */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-29';

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  quelle: string,
  hinweis: string,
  luecke?: string,
): [string, Parameter] {
  return [
    id,
    { id, titel, wert, einheit, status, quelle, stand: STAND, hinweis, ...(luecke ? { luecke } : {}) },
  ];
}

const Z29 = 'Annahme Z29';

export const LEBEN_PARAMETER = Object.fromEntries([
  p(
    'leben.gehalt.realJahr',
    'Zuwachs deines Gehalts je Jahr über den Preisanstieg hinaus',
    68,
    'bp',
    'ABGELEITET',
    'Destatis, Reallohnindex (GENESIS 62361): 89,1 im Jahr 2008, 100,0 im Jahr 2025, abgerufen am 29.12.2026',
    'Mittlerer jährlicher Zuwachs 2008 bis 2025. Einzelne Jahre lagen zwischen −4,1 % (2022) und über 3 %.',
  ),
  p(
    'leben.gehalt.streuung',
    'Schwankung der jährlichen Gehaltsanpassung (je Seite)',
    150,
    'bp',
    'GESCHÄTZT',
    'Annahme Z29, angelehnt an die Jahreswerte im Reallohnindex von Destatis',
    'Gleichverteilt um die Anpassung. Dein Gehalt sinkt dabei nie, es steigt schlimmstenfalls nicht.',
    'LR-56',
  ),
  p(
    'leben.gehalt.abstand',
    'Monate, die seit der letzten Anpassung vergangen sein müssen',
    6,
    'monate',
    'DESIGN',
    Z29,
    'Der erste Januar kommt schon zwei Monate nach dem Spielstart und zählt noch nicht.',
  ),
  p(
    'leben.schonzeit',
    'Monate nach dem Spielstart ohne Lebensereignisse',
    12,
    'monate',
    'DESIGN',
    Z29,
    'Im ersten Jahr geht es um den ersten Kauf.',
  ),
  p(
    'leben.stelle.plus',
    'Mehr Netto nach einem Stellenwechsel',
    800,
    'bp',
    'GESCHÄTZT',
    Z29,
    'Keine Datenreihe im Projekt. Die Spanne in Wirklichkeit ist groß.',
    'LR-56',
  ),
  p(
    'leben.stelle.monate',
    'Probezeit nach einem Stellenwechsel',
    6,
    'monate',
    'ABGELEITET',
    '§ 622 Abs. 3 BGB: verkürzte Kündigungsfrist in der Probezeit längstens sechs Monate',
    'Das Spiel nimmt die übliche Höchstdauer an. Banken, die ein unbefristetes Arbeitsverhältnis verlangen, sagen in dieser Zeit ab.',
  ),
  p(
    'leben.stelle.ap',
    'Aktionspunkte, die dich die Einarbeitung im Monat kostet',
    2,
    'anzahl',
    'DESIGN',
    Z29,
    'Spielmechanik.',
  ),
  p(
    'leben.kurzarbeit.netto',
    'Netto während der Kurzarbeit, Anteil am normalen Netto',
    8_000,
    'bp',
    'ABGELEITET',
    'Bundesagentur für Arbeit, Kurzarbeitergeld für Arbeitnehmer: 60 % des ausgefallenen Nettoentgelts (§ 105 SGB III)',
    'Angenommen ist halbe Arbeitszeit: 50 % Lohn plus 60 % vom ausgefallenen Rest. Mit steuerlich berücksichtigtem Kind wären es 67 %. Vereinfacht gerechnet, die halbe Arbeitszeit ist eine Annahme.',
    'LR-56',
  ),
  p(
    'leben.kurzarbeit.monate',
    'Dauer der Kurzarbeit',
    6,
    'monate',
    'GESCHÄTZT',
    Z29,
    'Keine Datenreihe im Projekt.',
    'LR-56',
  ),
  p(
    'leben.krankheit.netto',
    'Netto während des Krankengelds, Anteil am normalen Netto',
    7_900,
    'bp',
    'ABGELEITET',
    '§ 47 SGB V, Bundesgesundheitsministerium: höchstens 90 % des Nettoentgelts, davon gehen Sozialbeiträge ab',
    '90 % minus rund 12 % eigener Anteil an Renten-, Arbeitslosen- und Pflegeversicherung. Gilt für mittlere Einkommen mit gesetzlicher Versicherung, bei hohen Einkommen ist es weniger.',
  ),
  p(
    'leben.krankheit.monate',
    'Monate mit Krankengeld nach dem Ende der Lohnfortzahlung',
    3,
    'monate',
    'GESCHÄTZT',
    Z29,
    'Die ersten sechs Wochen zahlt der Arbeitgeber weiter. Sie spielen im Spiel keine Rolle.',
    'LR-56',
  ),
  p(
    'leben.krankheit.ap',
    'Aktionspunkte, die dir im Monat fehlen, wenn du krank alles selbst machst',
    6,
    'anzahl',
    'DESIGN',
    Z29,
    'Spielmechanik.',
  ),
  p(
    'leben.krankheit.hilfe',
    'Kosten der Hilfe im Monat, wenn du dich vertreten lässt',
    35_000,
    'cent',
    'GESCHÄTZT',
    Z29,
    'Jemand übernimmt Termine, Post und Telefon für dich.',
    'LR-56',
  ),
  p(
    'leben.auto.kosten',
    'Reparatur deines Autos',
    220_000,
    'cent',
    'GESCHÄTZT',
    Z29,
    'In Preisen vom Spielstart, steigt mit den Verbraucherpreisen.',
    'LR-56',
  ),
  p(
    'leben.auto.monate',
    'Monate ohne Auto, wenn du es nicht reparieren lässt',
    4,
    'monate',
    'DESIGN',
    Z29,
    'Spielmechanik. Danach hast du günstig Ersatz gefunden.',
  ),
  p(
    'leben.auto.ap',
    'Aktionspunkte, die dich ein Monat ohne Auto kostet',
    2,
    'anzahl',
    'DESIGN',
    Z29,
    'Spielmechanik.',
  ),
  p(
    'leben.praemie.anteil',
    'Prämie, Anteil am Monatsnetto',
    8_000,
    'bp',
    'GESCHÄTZT',
    Z29,
    'Was nach Abzügen von einer Sonderzahlung übrig bleibt.',
    'LR-56',
  ),
  p(
    'leben.praemie.monate',
    'Monate mit mehr Zeit, wenn du freie Tage nimmst',
    4,
    'monate',
    'DESIGN',
    Z29,
    'Spielmechanik.',
  ),
  p(
    'leben.praemie.ap',
    'Aktionspunkte mehr im Monat durch freie Tage',
    2,
    'anzahl',
    'DESIGN',
    Z29,
    'Spielmechanik.',
  ),
  p(
    'leben.auftrag.netto',
    'Netto mit einem großen Zusatzauftrag, Anteil am normalen Netto',
    13_000,
    'bp',
    'GESCHÄTZT',
    Z29,
    'Nur für Selbständige. Keine Datenreihe im Projekt.',
    'LR-56',
  ),
  p('leben.auftrag.monate', 'Dauer des Zusatzauftrags', 4, 'monate', 'DESIGN', Z29, 'Spielmechanik.'),
  p(
    'leben.auftrag.ap',
    'Aktionspunkte, die der Zusatzauftrag im Monat kostet',
    4,
    'anzahl',
    'DESIGN',
    Z29,
    'Spielmechanik.',
  ),
  p(
    'leben.sparen.anteil',
    'Weniger Ausgaben ohne Miete, wenn du sparst',
    2_000,
    'bp',
    'GESCHÄTZT',
    Z29,
    'Miete und Nebenkosten laufen weiter.',
    'LR-56',
  ),
  p(
    'leben.sparen.ap',
    'Aktionspunkte, die dich das Sparen im Monat kostet',
    1,
    'anzahl',
    'DESIGN',
    Z29,
    'Spielmechanik: Du machst mehr selbst.',
  ),
]) as Record<LebenParameterId, Parameter>;

export type LebenParameterId =
  | 'leben.gehalt.realJahr'
  | 'leben.gehalt.streuung'
  | 'leben.gehalt.abstand'
  | 'leben.schonzeit'
  | 'leben.stelle.plus'
  | 'leben.stelle.monate'
  | 'leben.stelle.ap'
  | 'leben.kurzarbeit.netto'
  | 'leben.kurzarbeit.monate'
  | 'leben.krankheit.netto'
  | 'leben.krankheit.monate'
  | 'leben.krankheit.ap'
  | 'leben.krankheit.hilfe'
  | 'leben.auto.kosten'
  | 'leben.auto.monate'
  | 'leben.auto.ap'
  | 'leben.praemie.anteil'
  | 'leben.praemie.monate'
  | 'leben.praemie.ap'
  | 'leben.auftrag.netto'
  | 'leben.auftrag.monate'
  | 'leben.auftrag.ap'
  | 'leben.sparen.anteil'
  | 'leben.sparen.ap';
