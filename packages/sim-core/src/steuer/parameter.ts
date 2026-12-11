/**
 * Parameter der Steuer-Engine (02 §2.13, ADR 0009). Der Tarif § 32a EStG 2026 ist belegt (docs/plan/09-fokuslaender.md
 * Bundeswerte, Primärprüfung vom 27.11.2026; Recherche 23 §1; im IC-Vault fehlt § 32a noch), AfA-Sätze, 15-%-Grenze und Spekulationsfrist stehen im IC-Vault (Stand
 * 2026-09-27). Zeitanteil, Kaufnebenkosten, Bescheiddauer, Abgabefrist und Grenzsteuersatz sind GESCHÄTZT (LR-21 bis LR-25,
 * LR-30), Bodenanteil, Hinweisschwelle und Schätzzuschlag DESIGN. Beträge in Cent, Sätze in Basispunkten.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

/** Stand der eigenen Annahmen (GESCHÄTZT und DESIGN); belegte Werte tragen den Stand ihrer Quelle (`standVon`). */
const STAND = '2026-12-07';
const Q_TARIF =
  'docs/plan/09-fokuslaender.md Bundeswerte „ESt-Tarif 2026“ (Primärprüfung 2026-11-27); research/23 §1';
const Q_AFA = 'IC-Vault [[AfA]] (Stand 2026-09-27); 11 §1.4';
const Q_15 = 'IC-Vault [[Anschaffungsnahe-Herstellungskosten-15-Prozent]] (Stand 2026-09-27); 11 §1.5';
const Q_GSS = 'IC-Vault [[Grenzsteuersatz]] (Stand 2021-02; Korridor 30 bis 45 %, Beispiel 42 %); 11 §1.7';

/** Stand der Quelle eines belegten Werts; ohne Stand in der Quelle gilt der Stand der Annahme. */
function standVon(quelle: string): string {
  if (quelle.startsWith(Q_TARIF)) return '2026-11-27';
  if (quelle.includes('Stand 2026-09-27')) return '2026-09-27';
  if (quelle.includes('Stand 2021-02')) return '2021-02';
  return STAND;
}

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  quelle: string,
  extra: { luecke?: string; hinweis?: string } = {},
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle,
      stand: standVon(quelle),
      ...(extra.luecke ? { luecke: extra.luecke } : {}),
      ...(extra.hinweis ? { hinweis: extra.hinweis } : {}),
    },
  ];
}

const EINZEL = Object.fromEntries([
  // Tarif § 32a EStG, Jahrgang DE-2026 (Koeffizienten mit 100 multipliziert, Konstanten in Cent).
  p('tax.est.tarif.DE-2026.gfb', 'Grundfreibetrag 2026', 1_234_800, 'cent', 'BELEGT', Q_TARIF),
  p(
    'tax.est.tarif.DE-2026.zone3Beginn',
    'Beginn der zweiten Progressionszone (zvE ab)',
    1_780_000,
    'cent',
    'BELEGT',
    Q_TARIF,
    { hinweis: 'Zone 2 reicht von 12.349 bis 17.799 Euro.' },
  ),
  p(
    'tax.est.tarif.DE-2026.zone4Beginn',
    'Beginn der oberen Proportionalzone (zvE ab)',
    6_987_900,
    'cent',
    'BELEGT',
    Q_TARIF,
    { hinweis: 'Die Zone reicht bis 277.825 Euro, ab 277.826 Euro gilt der Satz von 45 Prozent.' },
  ),
  p(
    'tax.est.tarif.DE-2026.zone5Beginn',
    'Beginn der Reichensteuerzone (zvE ab)',
    27_782_600,
    'cent',
    'BELEGT',
    Q_TARIF,
  ),
  p(
    'tax.est.tarif.DE-2026.zone2.k1',
    'Zone 2, Koeffizient 914,51 (mal 100)',
    91_451,
    'faktor_x100',
    'BELEGT',
    Q_TARIF,
  ),
  p(
    'tax.est.tarif.DE-2026.zone2.k2',
    'Zone 2, Konstante 1.400 (mal 100)',
    140_000,
    'faktor_x100',
    'BELEGT',
    Q_TARIF,
  ),
  p(
    'tax.est.tarif.DE-2026.zone3.k1',
    'Zone 3, Koeffizient 173,10 (mal 100)',
    17_310,
    'faktor_x100',
    'BELEGT',
    Q_TARIF,
  ),
  p(
    'tax.est.tarif.DE-2026.zone3.k2',
    'Zone 3, Konstante 2.397 (mal 100)',
    239_700,
    'faktor_x100',
    'BELEGT',
    Q_TARIF,
  ),
  p('tax.est.tarif.DE-2026.zone3.c', 'Zone 3, Summand 1.034,87 Euro', 103_487, 'cent', 'BELEGT', Q_TARIF),
  p('tax.est.tarif.DE-2026.zone4.satz', 'Zone 4, Satz', 4_200, 'bp', 'BELEGT', Q_TARIF),
  p('tax.est.tarif.DE-2026.zone4.c', 'Zone 4, Abzug 11.135,63 Euro', 1_113_563, 'cent', 'BELEGT', Q_TARIF),
  p('tax.est.tarif.DE-2026.zone5.satz', 'Zone 5, Satz', 4_500, 'bp', 'BELEGT', Q_TARIF),
  p('tax.est.tarif.DE-2026.zone5.c', 'Zone 5, Abzug 19.470,38 Euro', 1_947_038, 'cent', 'BELEGT', Q_TARIF),
  p(
    'tax.est.rundung',
    'Rundung von zvE und Steuer (auf volle Euro abgerundet)',
    100,
    'cent',
    'BELEGT',
    Q_TARIF,
    { luecke: 'LR-21' },
  ),
  p(
    'tax.est.grenzsteuersatz.standard',
    'Grenzsteuersatz der Variante A (Voreinstellung)',
    4_200,
    'bp',
    'GESCHÄTZT',
    Q_GSS,
    { luecke: 'LR-23', hinweis: 'Vault-Beispiel; der echte Satz hängt von deinem Einkommen ab.' },
  ),
  p('tax.est.grenzsteuersatz.min', 'Grenzsteuersatz, unterer Rand der Auswahl', 3_000, 'bp', 'BELEGT', Q_GSS),
  p('tax.est.grenzsteuersatz.max', 'Grenzsteuersatz, oberer Rand der Auswahl', 4_500, 'bp', 'BELEGT', Q_GSS),
  // AfA (§ 7 Abs. 4 EStG).
  p('tax.afa.satz.vorAlt', 'AfA-Satz, Fertigstellung vor 1925', 250, 'bp', 'BELEGT', Q_AFA),
  p('tax.afa.satz.mittel', 'AfA-Satz, Fertigstellung 1925 bis 2022', 200, 'bp', 'BELEGT', Q_AFA),
  p('tax.afa.satz.neu', 'AfA-Satz, Fertigstellung ab 2023', 300, 'bp', 'BELEGT', Q_AFA),
  p(
    'tax.afa.jahr.mittelAb',
    'Erstes Fertigstellungsjahr des mittleren Satzes',
    1_925,
    'jahr',
    'BELEGT',
    Q_AFA,
  ),
  p('tax.afa.jahr.neuAb', 'Erstes Fertigstellungsjahr des neuen Satzes', 2_023, 'jahr', 'BELEGT', Q_AFA),
  p(
    'tax.afa.zeitanteil',
    'AfA im Erwerbsjahr: Monate ab dem Nutzen-Lasten-Wechsel (Wechselmonat zählt voll)',
    1,
    'anteil',
    'GESCHÄTZT',
    `${Q_AFA}; 02 §2.13`,
    { luecke: 'LR-25' },
  ),
  p(
    'tax.afa.nebenkosten',
    'Anteil der Kaufnebenkosten, der zu den Anschaffungskosten des Gebäudes zählt',
    10_000,
    'bp',
    'GESCHÄTZT',
    '11 §1.3 (Annahme Design); 02 §2.13',
    {
      luecke: 'LR-24',
      hinweis: 'Der Gebäudeanteil der Kaufnebenkosten zählt zur AfA-Basis, der Bodenanteil nicht.',
    },
  ),
  p(
    'tax.aufteilung.bodenanteil',
    'Referenz-Bodenanteil am Kaufpreis',
    2_000,
    'bp',
    'DESIGN',
    '11 §1.4.1 (Annahme Design); 02 §2.13',
    {
      luecke: 'LR-25',
      hinweis: 'Bodenrichtwerte liegen im Spiel nicht vor; der Referenzwert ist eine feste Annahme.',
    },
  ),
  p(
    'tax.aufteilung.abweichungHinweis',
    'Abstand zum Referenz-Bodenanteil, ab dem das Spiel auf die Abweichung hinweist',
    1_000,
    'bp',
    'DESIGN',
    '11 §1.4.1; 02 §2.13 (Prüfrisiko ist nicht Teil von Z12)',
  ),
  p('tax.aufteilung.bodenanteil.min', 'Kleinster wählbarer Bodenanteil', 500, 'bp', 'DESIGN', '11 §1.4.1'),
  p('tax.aufteilung.bodenanteil.max', 'Größter wählbarer Bodenanteil', 8_000, 'bp', 'DESIGN', '11 §1.4.1'),
  // 15-%-Grenze (§ 6 Abs. 1 Nr. 1a EStG).
  p(
    'tax.fenster15.schwelle',
    'Schwelle der 15-%-Grenze (Anteil der Gebäude-AK)',
    1_500,
    'bp',
    'BELEGT',
    Q_15,
  ),
  p('tax.fenster15.monate', 'Länge des Fensters ab Anschaffung', 36, 'monate', 'BELEGT', Q_15, {
    luecke: 'LR-30',
    hinweis: 'Als Anschaffung gilt im Spiel der Nutzen-Lasten-Wechsel (Stichtag im Vault offen).',
  }),
  // Steuerjahr, Erklärung, Bescheid.
  p(
    'tax.erklaerung.fristMonat',
    'Abgabefrist der Steuererklärung (Kalendermonat des Folgejahres)',
    7,
    'monate',
    'GESCHÄTZT',
    '11 §1.7; 02 §2.13',
    { luecke: 'LR-23', hinweis: 'Die Frist im Spiel ist Juli; die Aufgabe liegt ab Januar im Posteingang.' },
  ),
  p(
    'tax.bescheid.dauer.min',
    'Bearbeitungsdauer des Bescheids, kürzeste (Monate nach der Abgabe)',
    2,
    'monate',
    'GESCHÄTZT',
    '02 §2.13; 11 §1.7',
    { luecke: 'LR-23' },
  ),
  p(
    'tax.bescheid.dauer.max',
    'Bearbeitungsdauer des Bescheids, längste (Monate nach der Abgabe)',
    6,
    'monate',
    'GESCHÄTZT',
    '02 §2.13; 11 §1.7',
    { luecke: 'LR-23' },
  ),
  p(
    'tax.schaetzung.zuschlag',
    'Zuschlag auf das Ergebnis bei einer Schätzung wegen nicht abgegebener Erklärung',
    2_000,
    'bp',
    'DESIGN',
    'Spielregel Z12 (docs/plan/sprints/Z12.md, T0-Ergebnis 4); im Vault keine Aussage',
    { hinweis: 'Ein Verlust wird bei der Schätzung nicht anerkannt.' },
  ),
  // Spekulationsfrist (Z16: § 23 EStG, `spekulation.ts`).
  p(
    'tax.spek.jahre',
    'Spekulationsfrist',
    10,
    'jahre',
    'BELEGT',
    'IC-Vault [[Spekulationsfrist]] (Stand 2026-09-27, Status Entwurf, Primärquelle offen); 11 §1.9',
  ),
  p(
    'tax.spek.freigrenzeCent',
    'Freigrenze privater Veräußerungsgewinne je Jahr (alles oder nichts)',
    100_000,
    'cent',
    'BELEGT',
    'IC-Vault [[Spekulationsfrist]] (Stand 2026-09-27): Gesamtgewinn unter 1.000 EUR; 02 §2.13',
    { hinweis: 'Freigrenze, kein Freibetrag: ab 1.000 EUR ist der ganze Gewinn steuerpflichtig.' },
  ),
  p(
    'tax.spek.eigennutzung.vorjahre',
    'Eigennutzungsausnahme: volle Kalenderjahre vor dem Veräußerungsjahr',
    2,
    'jahre',
    'BELEGT',
    'IC-Vault [[Spekulationsfrist]] (Stand 2026-09-27): Veräußerungsjahr und die zwei Vorjahre (§ 23 Abs. 1 Satz 1 Nr. 1 Satz 3 EStG); angewendet über `Objekt.eigennutzung`',
  ),
  p(
    'tax.spek.warnung.anzahl',
    'Hinweis auf gewerblichen Grundstückshandel ab so vielen Verkäufen im Zeitraum',
    3,
    'anzahl',
    'DESIGN',
    'Spielregel Z16 (docs/plan/sprints/Z16.md T4); im Vault keine Schwelle',
    {
      hinweis:
        'Spielregel, keine Rechtsgrenze: ob ein gewerblicher Grundstückshandel vorliegt, hängt vom Einzelfall ab.',
    },
  ),
  p(
    'tax.spek.warnung.jahre',
    'Zeitraum für den Hinweis auf gewerblichen Grundstückshandel',
    5,
    'jahre',
    'DESIGN',
    'Spielregel Z16 (docs/plan/sprints/Z16.md T4); im Vault keine Schwelle',
  ),
]) as Record<string, Parameter>;

export const STEUER_PARAMETER = EINZEL as Record<SteuerParameterId, Parameter>;

export type SteuerParameterId =
  | 'tax.est.tarif.DE-2026.gfb'
  | 'tax.est.tarif.DE-2026.zone3Beginn'
  | 'tax.est.tarif.DE-2026.zone4Beginn'
  | 'tax.est.tarif.DE-2026.zone5Beginn'
  | 'tax.est.tarif.DE-2026.zone2.k1'
  | 'tax.est.tarif.DE-2026.zone2.k2'
  | 'tax.est.tarif.DE-2026.zone3.k1'
  | 'tax.est.tarif.DE-2026.zone3.k2'
  | 'tax.est.tarif.DE-2026.zone3.c'
  | 'tax.est.tarif.DE-2026.zone4.satz'
  | 'tax.est.tarif.DE-2026.zone4.c'
  | 'tax.est.tarif.DE-2026.zone5.satz'
  | 'tax.est.tarif.DE-2026.zone5.c'
  | 'tax.est.rundung'
  | 'tax.est.grenzsteuersatz.standard'
  | 'tax.est.grenzsteuersatz.min'
  | 'tax.est.grenzsteuersatz.max'
  | 'tax.afa.satz.vorAlt'
  | 'tax.afa.satz.mittel'
  | 'tax.afa.satz.neu'
  | 'tax.afa.jahr.mittelAb'
  | 'tax.afa.jahr.neuAb'
  | 'tax.afa.zeitanteil'
  | 'tax.afa.nebenkosten'
  | 'tax.aufteilung.bodenanteil'
  | 'tax.aufteilung.abweichungHinweis'
  | 'tax.aufteilung.bodenanteil.min'
  | 'tax.aufteilung.bodenanteil.max'
  | 'tax.fenster15.schwelle'
  | 'tax.fenster15.monate'
  | 'tax.erklaerung.fristMonat'
  | 'tax.bescheid.dauer.min'
  | 'tax.bescheid.dauer.max'
  | 'tax.schaetzung.zuschlag'
  | 'tax.spek.jahre'
  | 'tax.spek.freigrenzeCent'
  | 'tax.spek.eigennutzung.vorjahre'
  | 'tax.spek.warnung.anzahl'
  | 'tax.spek.warnung.jahre';
