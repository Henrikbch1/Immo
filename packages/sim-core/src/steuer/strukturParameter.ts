/**
 * Parameter für den Rechtsform-Vergleich und die Neubau-AfA (Z22, P7). Gesetzeswerte sind am Gesetzestext geprüft
 * (docs/research/26-primaer-rechtsform-neubau-afa.md, abgerufen 2026-12-21); die Begriffe stehen im IC-Vault
 * (`30-Wissen/Rechtsformen/*`). Strukturkosten der GmbH und der Holding sind GESCHÄTZT (LR-88), der vorbelegte
 * Hebesatz ist DESIGN. Beträge in Cent, Sätze in Basispunkten.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const R26 = 'docs/research/26-primaer-rechtsform-neubau-afa.md';
const PRIMAER = '2026-12-21';
const STAND = '2026-12-21';

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  quelle: string,
  extra: { hinweis?: string; luecke?: string } = {},
): Parameter {
  return {
    id,
    titel,
    wert,
    einheit,
    status,
    quelle,
    stand: status === 'BELEGT' ? PRIMAER : STAND,
    ...extra,
  };
}

const KST = `§ 23 Abs. 1 KStG (${R26} §1)`;
const SOLZG = `§§ 3, 4 SolZG 1995 (${R26} §2)`;
const GEWSTG = `GewStG (${R26} §3)`;
const ABG = `§ 32d Abs. 1, § 20 Abs. 9 EStG (${R26} §4)`;
const KST8B = `§ 8b KStG (${R26} §5); IC-Vault [[Beteiligungsprivileg]]`;
const AFA5A = `§ 7 Abs. 5a EStG (${R26} §6); IC-Vault [[AfA]]`;
const AFA7B = `§ 7b EStG (${R26} §7)`;
const KOSTEN =
  'Annahme Z22: IC-Vault [[Vermoegensverwaltende-GmbH]] und [[Holding]] nennen keine Gründungs- und laufenden Kosten';

export const STRUKTUR_PARAMETER = {
  'tax.kst.satz.bis2027': p(
    'tax.kst.satz.bis2027',
    'Körperschaftsteuer bis 2027',
    1_500,
    'bp',
    'BELEGT',
    KST,
  ),
  'tax.kst.satz.2028': p('tax.kst.satz.2028', 'Körperschaftsteuer 2028', 1_400, 'bp', 'BELEGT', KST),
  'tax.kst.satz.2029': p('tax.kst.satz.2029', 'Körperschaftsteuer 2029', 1_300, 'bp', 'BELEGT', KST),
  'tax.kst.satz.2030': p('tax.kst.satz.2030', 'Körperschaftsteuer 2030', 1_200, 'bp', 'BELEGT', KST),
  'tax.kst.satz.2031': p('tax.kst.satz.2031', 'Körperschaftsteuer 2031', 1_100, 'bp', 'BELEGT', KST),
  'tax.kst.satz.ab2032': p('tax.kst.satz.ab2032', 'Körperschaftsteuer ab 2032', 1_000, 'bp', 'BELEGT', KST),
  'tax.soli.satz': p('tax.soli.satz', 'Solidaritätszuschlag', 550, 'bp', 'BELEGT', SOLZG),
  'tax.soli.milderung': p(
    'tax.soli.milderung',
    'Solidaritätszuschlag höchstens dieser Anteil des Betrags über der Freigrenze',
    1_190,
    'bp',
    'BELEGT',
    SOLZG,
  ),
  'tax.soli.freigrenze.einzel': p(
    'tax.soli.freigrenze.einzel',
    'Freigrenze Solidaritätszuschlag, Einzelveranlagung',
    2_035_000,
    'cent',
    'BELEGT',
    SOLZG,
    {
      hinweis:
        'Gilt nur für Einkommensteuerpflichtige, nicht für die GmbH und nicht für die Abgeltungsteuer.',
    },
  ),
  'tax.soli.freigrenze.paar': p(
    'tax.soli.freigrenze.paar',
    'Freigrenze Solidaritätszuschlag, Zusammenveranlagung',
    4_070_000,
    'cent',
    'BELEGT',
    SOLZG,
  ),
  'tax.gewst.messzahl': p('tax.gewst.messzahl', 'Steuermesszahl Gewerbesteuer', 350, 'bp', 'BELEGT', GEWSTG),
  'tax.gewst.rundung': p(
    'tax.gewst.rundung',
    'Gewerbeertrag wird auf volle Beträge dieser Höhe abgerundet',
    10_000,
    'cent',
    'BELEGT',
    GEWSTG,
  ),
  'tax.gewst.hebesatz.mindest': p(
    'tax.gewst.hebesatz.mindest',
    'Mindesthebesatz Gewerbesteuer',
    28_000,
    'bp',
    'BELEGT',
    GEWSTG,
  ),
  'tax.gewst.hebesatz.standard': p(
    'tax.gewst.hebesatz.standard',
    'Vorbelegter Gewerbesteuer-Hebesatz im Rechner',
    40_000,
    'bp',
    'DESIGN',
    'Vorgabe Z22; Landesdurchschnitte 2025 nach Destatis rund 390 bis 470 Prozent (@immo/data, hebesaetze.ts)',
    { hinweis: 'Der Hebesatz deiner Gemeinde kann abweichen.' },
  ),
  'tax.kapest.satz': p('tax.kapest.satz', 'Abgeltungsteuer auf Ausschüttungen', 2_500, 'bp', 'BELEGT', ABG),
  'tax.sparerpauschbetrag.einzel': p(
    'tax.sparerpauschbetrag.einzel',
    'Sparer-Pauschbetrag, einzeln',
    100_000,
    'cent',
    'BELEGT',
    ABG,
  ),
  'tax.sparerpauschbetrag.paar': p(
    'tax.sparerpauschbetrag.paar',
    'Sparer-Pauschbetrag, zusammen veranlagt',
    200_000,
    'cent',
    'BELEGT',
    ABG,
  ),
  'tax.kst8b.nichtAbziehbar': p(
    'tax.kst8b.nichtAbziehbar',
    'Anteil einer Ausschüttung an die Holding, der als nicht abziehbare Betriebsausgabe gilt',
    500,
    'bp',
    'BELEGT',
    KST8B,
  ),
  'tax.kst8b.mindestBeteiligung': p(
    'tax.kst8b.mindestBeteiligung',
    'Mindestbeteiligung für die Freistellung von Dividenden',
    1_000,
    'bp',
    'BELEGT',
    KST8B,
  ),
  'tax.gmbh.kosten.gruendung': p(
    'tax.gmbh.kosten.gruendung',
    'Gründungskosten einer GmbH (Notar, Handelsregister, Beratung)',
    150_000,
    'cent',
    'GESCHÄTZT',
    KOSTEN,
    { luecke: 'LR-88' },
  ),
  'tax.gmbh.kosten.laufend': p(
    'tax.gmbh.kosten.laufend',
    'Laufende Kosten einer GmbH je Jahr (Buchhaltung, Jahresabschluss, Steuererklärungen, Beiträge)',
    300_000,
    'cent',
    'GESCHÄTZT',
    KOSTEN,
    { luecke: 'LR-88' },
  ),
  'tax.holding.kosten.laufend': p(
    'tax.holding.kosten.laufend',
    'Zusätzliche laufende Kosten einer Holding je Jahr',
    150_000,
    'cent',
    'GESCHÄTZT',
    KOSTEN,
    { luecke: 'LR-88' },
  ),
  'tax.afa.degressiv.satz': p(
    'tax.afa.degressiv.satz',
    'Degressive AfA für neue Wohngebäude, vom Restwert',
    500,
    'bp',
    'BELEGT',
    AFA5A,
  ),
  'tax.afa.degressiv.beginnAb': p(
    'tax.afa.degressiv.beginnAb',
    'Degressive AfA: Baubeginn oder Kaufvertrag frühestens (Jahr × 100 + Monat)',
    202_310,
    'anzahl',
    'BELEGT',
    AFA5A,
  ),
  'tax.afa.degressiv.beginnBis': p(
    'tax.afa.degressiv.beginnBis',
    'Degressive AfA: Baubeginn oder Kaufvertrag spätestens (Jahr × 100 + Monat)',
    202_909,
    'anzahl',
    'BELEGT',
    AFA5A,
  ),
  'tax.afa.7b.satz': p(
    'tax.afa.7b.satz',
    'Sonderabschreibung Mietwohnungsneubau je Jahr',
    500,
    'bp',
    'BELEGT',
    AFA7B,
  ),
  'tax.afa.7b.jahre': p(
    'tax.afa.7b.jahre',
    'Sonderabschreibung: Jahr der Fertigstellung und Folgejahre zusammen',
    4,
    'jahre',
    'BELEGT',
    AFA7B,
  ),
  'tax.afa.7b.baukostenGrenze': p(
    'tax.afa.7b.baukostenGrenze',
    'Sonderabschreibung: Baukostenobergrenze je m² Wohnfläche',
    520_000,
    'cent',
    'BELEGT',
    AFA7B,
  ),
  'tax.afa.7b.bemessungGrenze': p(
    'tax.afa.7b.bemessungGrenze',
    'Sonderabschreibung: höchste Bemessungsgrundlage je m² Wohnfläche',
    400_000,
    'cent',
    'BELEGT',
    AFA7B,
  ),
  'tax.afa.7b.vermietungJahre': p(
    'tax.afa.7b.vermietungJahre',
    'Sonderabschreibung: Jahre der Vermietung, sonst Rückgängigmachung',
    10,
    'jahre',
    'BELEGT',
    AFA7B,
  ),
} as const satisfies Record<string, Parameter>;

export type StrukturParameterId = keyof typeof STRUKTUR_PARAMETER;
