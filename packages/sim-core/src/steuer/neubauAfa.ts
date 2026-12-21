/**
 * Neubau-AfA (Z22, P7, LR-26): linear nach § 7 Abs. 4, degressiv nach § 7 Abs. 5a (5 % vom Restwert) mit optionalem
 * Wechsel zur linearen AfA, Sonderabschreibung nach § 7b (vier Jahre je 5 % der gedeckelten Bemessungsgrundlage) und
 * Restwert-AfA nach dem Begünstigungszeitraum (§ 7a Abs. 9). Belege: research/26 §6 bis §8. Voraussetzungen
 * (Baubeginn, Effizienzhaus 40 mit QNG, zehn Jahre Vermietung) prüft der Kern nicht, die UI nennt sie. Jahr 1 ist das
 * Jahr der Fertigstellung, zeitanteilig ab `startMonat` (§ 7 Abs. 1 Satz 4); die Sonder-AfA ist nicht zeitanteilig.
 */
import { abgeleitet, aus, ausParameter, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';

export interface NeubauEingabe {
  gebaeudeAkCent: Cents;
  wohnflaecheM2: number;
  /** Monat der Fertigstellung oder Anschaffung, 1 bis 12. */
  startMonat: number;
  /** Länge des Plans in Jahren. */
  jahre: number;
  degressiv: boolean;
  sonderAfa: boolean;
  /** Bei degressiver AfA zur linearen wechseln, sobald sie höher ist (§ 7 Abs. 5a Satz 7 und 8). */
  wechselLinear: boolean;
}

export type AfaMethodeJahr = 'LINEAR' | 'DEGRESSIV' | 'RESTWERT_LINEAR';

export interface NeubauJahr {
  /** 1 = Jahr der Fertigstellung. */
  jahr: number;
  afaCent: Cents;
  sonderCent: Cents;
  restwertCent: Cents;
  methode: AfaMethodeJahr;
}

export interface NeubauPlan {
  jahre: NeubauJahr[];
  /** Bemessungsgrundlage der Sonder-AfA (0 ohne Sonder-AfA oder über der Baukostenobergrenze). */
  sonderBasisCent: Cents;
  /** Baukosten je m² über der Obergrenze von § 7b Abs. 2: keine Sonder-AfA. */
  ueberBaukostenGrenze: boolean;
  /** Erstes Jahr mit Wechsel zur linearen AfA, sonst null. */
  wechselJahr: number | null;
  kennzahlen: Record<string, Kennzahl>;
}

const BP_EINS = 10_000;
const MONATE = 12;

/** Nutzungsdauer in Monaten aus dem linearen Satz (3 % → 400 Monate). */
function nutzungsdauerMonate(linearBp: number): number {
  return Math.round((MONATE * BP_EINS) / linearBp);
}

export function neubauAfaPlan(e: NeubauEingabe): NeubauPlan {
  const linearBp = pw('tax.afa.satz.neu');
  const degressivBp = pw('tax.afa.degressiv.satz');
  const monate1 = MONATE - Math.min(MONATE, Math.max(1, e.startMonat)) + 1;
  const flaeche = Math.max(0, e.wohnflaecheM2);
  const ueberGrenze = e.gebaeudeAkCent > flaeche * pw('tax.afa.7b.baukostenGrenze');
  const deckel = flaeche * pw('tax.afa.7b.bemessungGrenze');
  const sonderMoeglich = e.sonderAfa && !ueberGrenze && flaeche > 0;
  const sonderJahre = pw('tax.afa.7b.jahre');

  const zeitanteil = eingabe('zeitanteilJahr1', (monate1 * BP_EINS) / MONATE, 'BP', '×');
  const jahr1 = abgeleitet({
    schluessel: 'neubau.afa.jahr1',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      eingabe('gebaeudeAk', e.gebaeudeAkCent, 'EUR'),
      ausParameter(e.degressiv ? 'tax.afa.degressiv.satz' : 'tax.afa.satz.neu'),
      zeitanteil,
    ],
  });
  const sonderBasis = abgeleitet({
    schluessel: 'neubau.sonder.basis',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: e.gebaeudeAkCent > deckel ? 'produkt' : 'summe',
    rundung: 'cent',
    herleitung: !sonderMoeglich
      ? [eingabe('keineSonderAfa', 0, 'EUR')]
      : e.gebaeudeAkCent > deckel
        ? [eingabe('wohnflaeche', flaeche, 'M2'), ausParameter('tax.afa.7b.bemessungGrenze')]
        : [eingabe('gebaeudeAk', e.gebaeudeAkCent, 'EUR')],
  });
  const sonderJahr = abgeleitet({
    schluessel: 'neubau.sonder.jahr',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [aus(sonderBasis), ausParameter('tax.afa.7b.satz')],
    aus: [sonderBasis],
  });

  const nd = nutzungsdauerMonate(linearBp);
  const jahre: NeubauJahr[] = [];
  let rest: number = e.gebaeudeAkCent;
  let abgelaufen = 0;
  let methode: AfaMethodeJahr = e.degressiv ? 'DEGRESSIV' : 'LINEAR';
  let wechselJahr: number | null = null;
  let restLinearJahr = 0;

  for (let j = 1; j <= e.jahre; j++) {
    const monate = j === 1 ? monate1 : MONATE;
    const nachZeitraum = sonderMoeglich && j === sonderJahre + 1;
    if (nachZeitraum && methode === 'LINEAR') {
      methode = 'RESTWERT_LINEAR';
      restLinearJahr = restwertLinear(rest, nd - abgelaufen);
    }
    if (methode === 'DEGRESSIV' && e.wechselLinear && j > 1) {
      const linear = restwertLinear(rest, nd - abgelaufen);
      if (linear > roundHalfAwayFromZero((rest * degressivBp) / BP_EINS)) {
        methode = 'RESTWERT_LINEAR';
        restLinearJahr = linear;
        wechselJahr = j;
      }
    }
    let afa: number;
    if (j === 1) afa = jahr1.wert;
    else if (methode === 'DEGRESSIV') afa = roundHalfAwayFromZero((rest * degressivBp) / BP_EINS);
    else if (methode === 'LINEAR') afa = roundHalfAwayFromZero((e.gebaeudeAkCent * linearBp) / BP_EINS);
    else afa = restLinearJahr;
    afa = Math.min(afa, rest);
    rest -= afa;
    const sonder = sonderMoeglich && j <= sonderJahre ? Math.min(sonderJahr.wert, rest) : 0;
    rest -= sonder;
    abgelaufen += monate;
    jahre.push({
      jahr: j,
      afaCent: cents(afa),
      sonderCent: cents(sonder),
      restwertCent: cents(rest),
      methode: j === 1 ? (e.degressiv ? 'DEGRESSIV' : 'LINEAR') : methode,
    });
  }

  const summe = (bis: number) =>
    abgeleitet({
      schluessel: `neubau.summe.jahre${bis}`,
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: jahre
        .slice(0, bis)
        .map((x) => eingabe(`abschreibungJahr${x.jahr}`, x.afaCent + x.sonderCent, 'EUR')),
    });
  const kennzahlen: Record<string, Kennzahl> = {
    [jahr1.schluessel]: jahr1,
    [sonderBasis.schluessel]: sonderBasis,
    [sonderJahr.schluessel]: sonderJahr,
  };
  for (const bis of [sonderJahre, 10]) {
    if (e.jahre >= bis) {
      const k = summe(bis);
      kennzahlen[k.schluessel] = k;
    }
  }
  const summe10 = kennzahlen['neubau.summe.jahre10'];
  if (summe10 && (e.degressiv || e.sonderAfa)) {
    const linear = neubauAfaPlan({
      ...e,
      degressiv: false,
      sonderAfa: false,
      wechselLinear: false,
      jahre: 10,
    });
    const lin10 = linear.jahre.reduce((x, j) => x + j.afaCent, 0);
    const mehr = abgeleitet({
      schluessel: 'neubau.mehrAlsLinear10',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: [aus(summe10), eingabe('linearZehnJahre', lin10, 'EUR', '−')],
      aus: [summe10],
    });
    kennzahlen[mehr.schluessel] = mehr;
  }
  return {
    jahre,
    sonderBasisCent: cents(sonderBasis.wert),
    ueberBaukostenGrenze: ueberGrenze,
    wechselJahr,
    kennzahlen,
  };
}

/** Lineare AfA vom Restwert über die Restnutzungsdauer (§ 7a Abs. 9, § 7 Abs. 5a Satz 8), je volles Jahr. */
function restwertLinear(restCent: number, restMonate: number): number {
  if (restMonate <= MONATE) return restCent;
  return roundHalfAwayFromZero((restCent * MONATE) / restMonate);
}
