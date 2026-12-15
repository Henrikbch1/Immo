/**
 * Parameter der Wertung (02 §2.18, Z21): Schwellen der Meilensteine, Fenster der Cashflow-Messung, Auszeichnungen und
 * Prognose der Ziele. Meilenstein-Schwellen sind DESIGN (02 §2.18 Parameter); die Benchmarks M5 und M15 stammen aus den
 * Fallstudien (Recherche 14 §4.3, Sicherheit C).
 */
import type { Parameter } from '../parameter/parameter.ts';

const PLAN = '02 §2.18 Meilensteine, Recherche 14 §4.3';
const STAND = '2026-12-15';

export const WERTUNG_PARAMETER = {
  'wertung.fenster.monate': {
    id: 'wertung.fenster.monate',
    titel: 'Fenster für Cashflow-Meilensteine und Ziele (gleitende Monate)',
    wert: 12,
    einheit: 'monate',
    status: 'DESIGN',
    quelle: `${PLAN}: „über 12 Monate“ (M15), „ganzes Jahr“ (M9)`,
    stand: STAND,
  } satisfies Parameter,
  'wertung.m4.einheiten': {
    id: 'wertung.m4.einheiten',
    titel: 'Erstes MFH: Mindestzahl der Wohneinheiten in einem Gebäude',
    wert: 3,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: `${PLAN} (M4 „≥ 3 WE in einem Gebäude“)`,
    stand: STAND,
  } satisfies Parameter,
  'wertung.m5.cashflowMonat': {
    id: 'wertung.m5.cashflowMonat',
    titel: 'Portfolio-Cashflow vor Steuern je Monat für Meilenstein M5',
    wert: 100_000,
    einheit: 'cent',
    status: 'BELEGT',
    quelle: 'Recherche 14 §4.3 M5: Größenordnung der Fallstudien Adele und Dominik, 1.000 bis 1.200 EUR',
    stand: STAND,
    hinweis: 'Sicherheit C (Fallstudien, keine Statistik); Benchmark, kein Ziel',
  } satisfies Parameter,
  'wertung.m6.einheiten': {
    id: 'wertung.m6.einheiten',
    titel: 'Skalierungsschwelle: Zahl der Wohneinheiten für Meilenstein M6',
    wert: 10,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: `${PLAN} (M6 „10 Einheiten“, Annahme [A])`,
    stand: STAND,
  } satisfies Parameter,
  'wertung.m7.beleihung': {
    id: 'wertung.m7.beleihung',
    titel: 'Portfoliobetrachtung: Bestand unter dieser Beleihung (Restschuld zu Marktwert)',
    wert: 8_000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: `${PLAN} (M7 „Bestand < 80 % beliehen“), [[Portfoliobetrachtung-der-Bank]]`,
    stand: STAND,
    hinweis: 'Vereinfacht: Zusage eines weiteren Darlehens, während der Bestand unter der Grenze liegt',
  } satisfies Parameter,
  'wertung.m8.bestand': {
    id: 'wertung.m8.bestand',
    titel: 'Summe der Marktwerte für Meilenstein M8',
    wert: 100_000_000,
    einheit: 'cent',
    status: 'DESIGN',
    quelle: `${PLAN} (M8 „1 Mio. EUR Bestand“)`,
    stand: STAND,
  } satisfies Parameter,
  'wertung.m14.nettovermoegen': {
    id: 'wertung.m14.nettovermoegen',
    titel: 'Nettovermögen (nominal, Modellwert) für Meilenstein M14',
    wert: 100_000_000,
    einheit: 'cent',
    status: 'DESIGN',
    quelle: `${PLAN} (M14, Ziel aus [[Fallstudie-Daniel-Bad-Freienwalde]])`,
    stand: STAND,
  } satisfies Parameter,
  'wertung.auszeichnung.kaeufe': {
    id: 'wertung.auszeichnung.kaeufe',
    titel: 'Auszeichnung Sorgfalt: Zahl der Käufe mit vollständiger Prüfung',
    wert: 3,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: '02 §2.18 Anti-Manipulation (Beispiel „5 Käufe mit bestandenem Zinsstresstest“), 01 §9',
    stand: STAND,
  } satisfies Parameter,
  'ziele.prognose.pfade': {
    id: 'ziele.prognose.pfade',
    titel: 'Zahl der Marktpfade für das Prognose-Band eines Ziels',
    wert: 5,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: '01 §9 „Fortschritt mit Prognose-Bandbreite“; Rechenzeit im Browser',
    stand: STAND,
  } satisfies Parameter,
  'ziele.prognose.monateMax': {
    id: 'ziele.prognose.monateMax',
    titel: 'Längster Horizont der Ziel-Prognose',
    wert: 36,
    einheit: 'monate',
    status: 'DESIGN',
    quelle: '01 §9; Spielwelt ab Nov. 2026 simuliert, längere Prognosen sagen wenig',
    stand: STAND,
  } satisfies Parameter,
  'ziele.max': {
    id: 'ziele.max',
    titel: 'Höchstzahl gleichzeitig aktiver Ziele',
    wert: 5,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: '03 S-37 (wenige, selbst gewählte Ziele); Übersicht der Seite',
    stand: STAND,
  } satisfies Parameter,
} as const;

export type WertungParameterId = keyof typeof WERTUNG_PARAMETER;
