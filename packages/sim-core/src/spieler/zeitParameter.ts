/**
 * Parameter des Zeitbudgets (02 §2.7, ADR 0009). Aktionspunkte (AP) sind reine Spielmechanik (DESIGN, keine Aussage über
 * reale Arbeitszeit). Stunden je Tätigkeit sind eine Lücke (Recherche 12 §8.2, L-32).
 */
import type { Parameter } from '../parameter/parameter.ts';

const STAND = '2026-12-07';
const Q = '02 §2.7 Zeitbudget (DESIGN); Recherche 12 §8.2';
const HINWEIS = 'Spielmechanik: keine Aussage über reale Arbeitszeit.';

function ap(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'] = 'anzahl',
): [string, Parameter] {
  return [
    id,
    { id, titel, wert, einheit, status: 'DESIGN', quelle: Q, stand: STAND, hinweis: HINWEIS, luecke: 'L-32' },
  ];
}

/** AP je Befehl; Befehle ohne Eintrag kosten nichts. */
export const AP_KOSTEN = {
  /** Q22 (ZR): Du siehst dir alles selbst an, das kostet mehr Zeit als ein Anruf. */
  besichtigungBuchen: 3,
  /** Z27: ein Anruf mit drei Fragen. */
  verkaeuferAnrufen: 1,
  unterlagenAnfordern: 1,
  gutachterBestellen: 1,
  mangelBeheben: 1,
  dealStarten: 1,
  kreditanfrage: 1,
  bestaetigungAnfragen: 1,
  inserieren: 1,
  bewerberPruefen: 1,
  mietvertragSchliessen: 1,
  selbstEinziehen: 2,
  ausziehen: 2,
  mahnen: 1,
  abmahnen: 1,
  stunden: 1,
  kuendigenWegenVerzug: 1,
  raeumungsklage: 2,
  mieterhoehungVormerken: 1,
  nkaErstellen: 2,
  massnahmePlanen: 1,
  angeboteEinholen: 1,
  beauftragen: 1,
  steuererklaerungAbgeben: 2,
  schadenMelden: 1,
  policeAbschliessen: 1,
  delegieren: 1,
  delegationKuendigen: 1,
  gutachtenBeauftragen: 1,
  verkaufStarten: 2,
  angebotAnnehmen: 1,
  netzwerkPflegen: 2,
} as const;

export const ZEIT_PARAMETER = Object.fromEntries([
  ap('player.ap.budget.ANGESTELLT', 'Aktionspunkte je Monat (angestellt, Vollzeit)', 12),
  ap('player.ap.budget.SELBSTAENDIG', 'Aktionspunkte je Monat (selbständig)', 14),
  ap('player.ap.uebertrag.max', 'Höchster Übertrag nicht verbrauchter Aktionspunkte', 1),
  ap('player.ap.mindest', 'Mindestbudget je Monat, auch bei hohem Verwaltungsbedarf', 2),
  ap('player.ap.objekt.basis', 'Zeitbedarf je Objekt (Sockel, Aktionspunkte je Monat)', 2),
  ap('player.ap.objekt.jeEinheit', 'Zeitbedarf je Einheit (Aktionspunkte je Monat)', 1),
  ap('player.ap.aufgabe.MIETBUCHUNG', 'Anteil Mietbuchung am Zeitbedarf', 1_500, 'bp'),
  ap('player.ap.aufgabe.NKA', 'Anteil Betriebskostenabrechnung am Zeitbedarf', 3_000, 'bp'),
  ap('player.ap.aufgabe.HAUSORDNUNG', 'Anteil Hausordnung am Zeitbedarf', 1_000, 'bp'),
  ap('player.ap.aufgabe.RUECKLAGE', 'Anteil Gemeinschaftsgelder und Rücklage am Zeitbedarf', 500, 'bp'),
  ap('player.ap.aufgabe.MAHNWESEN', 'Anteil Mahnwesen am Zeitbedarf', 2_000, 'bp'),
  ...Object.entries(AP_KOSTEN).map(([typ, k]) =>
    ap(`player.ap.kosten.${typ}`, `Aktionspunkte für ${typ}`, k),
  ),
]) as Record<ZeitParameterId, Parameter>;

export type ZeitParameterId =
  | 'player.ap.budget.ANGESTELLT'
  | 'player.ap.budget.SELBSTAENDIG'
  | 'player.ap.uebertrag.max'
  | 'player.ap.mindest'
  | 'player.ap.objekt.basis'
  | 'player.ap.objekt.jeEinheit'
  | `player.ap.aufgabe.${'MIETBUCHUNG' | 'NKA' | 'HAUSORDNUNG' | 'RUECKLAGE' | 'MAHNWESEN'}`
  | `player.ap.kosten.${keyof typeof AP_KOSTEN & string}`;
