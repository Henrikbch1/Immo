/**
 * Umlagefähigkeits-Prüfkette (02 §2.9, 12 §2.1 bis §2.4): fünf Stufen, die Position bleibt beim Eigentümer, sobald eine
 * scheitert. Reine Funktion mit Ergebniscode und Regelverweis. Die Heizkosten-Sonderregeln (Stufe 4) kürzen die Position,
 * sie scheitert dabei nicht; formelle Fehler (Stufe 5) betreffen die Nachforderung.
 */
import { type ParameterId, pw } from '../parameter/parameter.ts';
import { BETRKV_KATALOG, KATALOG_REGEL, stichtagMonat } from './katalog.ts';
import type {
  BetriebskostenVereinbarung,
  KostenPosition,
  KuerzungGrund,
  PruefKontext,
  UmlageErgebnis,
} from './typen.ts';

/** Vertrag ohne Angabe: alle Nummern 1 bis 16, keine Nr. 17. */
export const STANDARD_VEREINBARUNG: BetriebskostenVereinbarung = { vereinbart: 'ALLE', sonstigeBenannt: [] };

const VERBRAUCHSARTEN = new Set(['WASSER', 'ENTWAESSERUNG', 'HEIZUNG', 'WARMWASSER']);
const HEIZARTEN = new Set(['HEIZUNG', 'WARMWASSER']);

function scheitert(
  stufe: 1 | 2 | 3,
  code: UmlageErgebnis['code'],
  regelRef: UmlageErgebnis['regelRef'] = KATALOG_REGEL,
): UmlageErgebnis {
  return { umlagefaehig: false, stufe, code, regelRef };
}

/** Stufe 3: ist der Schlüssel der Position zulässig? */
function schluesselZulaessig(
  pos: KostenPosition,
  vertrag: BetriebskostenVereinbarung,
  k: PruefKontext,
): boolean {
  const art = BETRKV_KATALOG[pos.art];
  const wechsel = k.schluesselWechsel;
  // Wechsel nur zum Verbrauch und nur vor Beginn der Periode (12 §2.3).
  if (wechsel && (wechsel.nach !== 'VERBRAUCH' || wechsel.ab > k.periodeBeginn)) return false;
  if (VERBRAUCHSARTEN.has(pos.art) && k.verbrauchErfasst) return pos.schluessel === 'VERBRAUCH';
  if (pos.schluessel === 'VERBRAUCH') return k.verbrauchErfasst;
  // Ein vereinbarter Schlüssel geht vor (§ 556a Abs. 1 S. 1 BGB, „soweit nichts anderes vereinbart“).
  if (vertrag.schluessel !== undefined) return pos.schluessel === vertrag.schluessel;
  // Ohne Vereinbarung: Wohnfläche; bei einer vermieteten Eigentumswohnung auch der Schlüssel der WEG (MEA oder der
  // nach § 16 Abs. 2 WEG beschlossene Schlüssel der Position, § 556a Abs. 3 BGB).
  if (pos.schluessel === 'FLAECHE') return true;
  return k.wegWohnung === true && (pos.schluessel === 'MEA' || pos.schluessel === art.schluessel);
}

/** Regel je Kürzungsgrund (Parameter mit Kürzung in bp). */
export const KUERZUNG_REGEL: Readonly<Record<KuerzungGrund, ParameterId>> = {
  VERBRAUCH: 'opex.kuerzung.hkv',
  WARMWASSER: 'opex.kuerzung.hkv',
  FERNABLESUNG: 'opex.kuerzung.fernablesung',
  CO2: 'opex.kuerzung.co2',
};

/** Gründe der Kürzung nach HeizkostenV und CO2KostAufG (Stufe 4), kumulierbar. */
function heizKuerzungGruende(pos: KostenPosition, k: PruefKontext): KuerzungGrund[] {
  if (!HEIZARTEN.has(pos.art)) return [];
  const gruende: KuerzungGrund[] = [];
  if (!k.verbrauchErfasst || pos.schluessel !== 'VERBRAUCH') gruende.push('VERBRAUCH');
  if (pos.art === 'WARMWASSER' && !k.warmwasserGetrennt) gruende.push('WARMWASSER');
  if (!k.fernablesbar && k.periodeEnde >= stichtagMonat('opex.stichtag.fernablesung'))
    gruende.push('FERNABLESUNG');
  if (pos.art === 'HEIZUNG' && !k.co2Ausgewiesen) gruende.push('CO2');
  return gruende;
}

/**
 * Prüft eine Position in fünf Stufen: 1 in § 2 BetrKV genannt, 2 im Vertrag vereinbart (Nr. 17 einzeln benannt),
 * 3 zulässiger Schlüssel, 4 Heizkosten-Sonderregeln, 5 formell und fristgerecht.
 */
export function pruefePosition(
  pos: KostenPosition,
  vertrag: BetriebskostenVereinbarung,
  k: PruefKontext,
): UmlageErgebnis {
  // 1: genannt in § 2 BetrKV. Die Kabel-Grundgebühr (Nr. 15) fiel zum Stichtag heraus; davor galt sie als Nr. 15.
  const vorStichtag =
    pos.art === 'KABEL_GRUNDGEBUEHR' &&
    (pos.monat ?? k.periodeBeginn) < stichtagMonat('opex.stichtag.kabelGrundgebuehr');
  const eintrag = vorStichtag ? { ...BETRKV_KATALOG.ANTENNE, art: pos.art } : BETRKV_KATALOG[pos.art];
  if (!eintrag.umlagefaehig || eintrag.nr === null) return scheitert(1, 'NICHT_IN_BETRKV');
  // 2: vereinbart. Nr. 17 nur, wenn die Kosten einzeln benannt sind; „sonstige Betriebskosten“ pauschal genügt nicht.
  if (eintrag.nr === 17) {
    if (pos.nr17Name === undefined || !vertrag.sonstigeBenannt.includes(pos.nr17Name)) {
      return scheitert(2, 'NICHT_VEREINBART');
    }
  } else if (vertrag.vereinbart !== 'ALLE' && !vertrag.vereinbart.includes(eintrag.nr)) {
    return scheitert(2, 'NICHT_VEREINBART');
  }
  // 3: Schlüssel.
  if (!schluesselZulaessig(pos, vertrag, k)) return scheitert(3, 'SCHLUESSEL_UNZULAESSIG');
  // 5: formell (vor der Kürzung geprüft, weil der Ergebniscode FORMELL die Nachforderung insgesamt betrifft).
  const f = k.formell;
  if (f.fristVerpasst || f.zeitraumMonate > pw('opex.fristen.zeitraumMax') || !f.mindestangaben) {
    return {
      umlagefaehig: false,
      stufe: 5,
      code: 'FORMELL',
      regelRef: f.fristVerpasst ? 'opex.fristen.abrechnung' : 'opex.fristen.zeitraumMax',
    };
  }
  // 4: Heizkosten, CO₂ (Kürzung statt Scheitern).
  const gruende = heizKuerzungGruende(pos, k);
  const kuerzungBp = Math.min(
    gruende.reduce((summe, g) => summe + pw(KUERZUNG_REGEL[g]), 0),
    10_000,
  );
  if (kuerzungBp > 0) {
    return {
      umlagefaehig: true,
      stufe: 4,
      code: 'HEIZKOSTEN_REGEL',
      regelRef: KUERZUNG_REGEL[gruende[0] as KuerzungGrund],
      kuerzungBp,
      kuerzungGruende: gruende,
    };
  }
  return { umlagefaehig: true, stufe: 5, code: 'OK', regelRef: KATALOG_REGEL };
}
