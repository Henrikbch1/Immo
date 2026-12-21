/**
 * Rechtsform-Vergleich (Z22, P7, 02 §2.13 „vvGmbH/Holding“): derselbe Jahresüberschuss aus Vermietung privat, in einer
 * vermögensverwaltenden GmbH und in einer GmbH unter einer Holding. Gesetzessätze aus research/26 (Primärprüfung
 * 21.12.2026), Begriffe aus dem IC-Vault (`30-Wissen/Rechtsformen`). Reine Jahresrechnung ohne Verlustvortrag, ohne
 * Kirchensteuer, ohne Teileinkünfteverfahren und ohne Grunderwerbsteuer beim Einbringen; der ganze Überschuss gilt als
 * Ertrag aus eigenem Grundbesitz (Vereinfachungen in `vereinfachungen`). Keine Steuerberatung.
 */
import { abgeleitet, aus, ausParameter, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type ParameterId, pw } from '../parameter/parameter.ts';
import { est } from './tarif.ts';
import { TARIF_JAHRGANG } from './typen.ts';

export type Rechtsform = 'PRIVAT' | 'GMBH' | 'HOLDING';

export interface RechtsformEingabe {
  /** Veranlagungsjahr (Körperschaftsteuersatz nach § 23 KStG). */
  jahr: number;
  /** Überschuss aus Vermietung vor Steuern: Miete minus Kosten, Zinsen und AfA. */
  ueberschussCent: Cents;
  /** Übriges zu versteuerndes Einkommen (für die private Variante). */
  zveUebrigCent: Cents;
  splitting: boolean;
  hebesatzBp: Bp;
  /** Erweiterte Kürzung nach § 9 Nr. 1 Satz 2 GewStG beantragt und Voraussetzungen erfüllt. */
  kuerzung: boolean;
  /** Anteil des Gewinns nach Steuern, den die GmbH ausschüttet (an dich bzw. an die Holding). */
  ausschuettungBp: Bp;
  /** Eigene Annahme für die laufenden Kosten; ohne Angabe gelten die Parameter (GESCHÄTZT, LR-88). */
  kostenGmbhCent?: Cents;
  kostenHoldingCent?: Cents;
}

export interface RechtsformErgebnis {
  form: Rechtsform;
  /** Alle Steuern der Form im Jahr (bei PRIVAT die Mehrsteuer, bei Verlust negativ). */
  steuerCent: Cents;
  /** Laufende Strukturkosten im Jahr. */
  kostenCent: Cents;
  /** Überschuss minus Kosten minus Steuern. */
  nachSteuerCent: Cents;
  /** Davon bei dir privat angekommen. */
  davonPrivatCent: Cents;
  /** Davon in der Gesellschaft (GmbH oder Holding) geblieben. */
  inGesellschaftCent: Cents;
  /** (Steuern + Kosten) ÷ Überschuss; 0 bei Überschuss ≤ 0. */
  belastungBp: Bp;
  kennzahlen: Record<string, Kennzahl>;
}

const BP_EINS = 10_000;
const CENT_JE_EURO = 100;

const teil = (betragCent: number, satzBp: number) => roundHalfAwayFromZero((betragCent * satzBp) / BP_EINS);

/** Parameter des Körperschaftsteuersatzes im Jahr `jahr` (§ 23 Abs. 1 KStG). */
export function kstSatzParameter(jahr: number): ParameterId {
  if (jahr <= 2027) return 'tax.kst.satz.bis2027';
  if (jahr >= 2032) return 'tax.kst.satz.ab2032';
  return `tax.kst.satz.${jahr}` as ParameterId;
}

/** Solidaritätszuschlag auf eine Einkommensteuer mit Freigrenze und Milderungszone (§ 3 Abs. 3, § 4 SolZG). */
export function soliAufEst(estCent: number, splitting: boolean): Cents {
  const freigrenze = pw(splitting ? 'tax.soli.freigrenze.paar' : 'tax.soli.freigrenze.einzel');
  if (estCent <= freigrenze) return cents(0);
  return cents(
    Math.min(teil(estCent, pw('tax.soli.satz')), teil(estCent - freigrenze, pw('tax.soli.milderung'))),
  );
}

function belastung(steuer: number, kosten: number, ueberschuss: number): Bp {
  if (ueberschuss <= 0) return bp(0);
  return bp(Math.round(((steuer + kosten) * BP_EINS) / ueberschuss));
}

function privat(e: RechtsformEingabe): RechtsformErgebnis {
  const ohne = est(e.zveUebrigCent, TARIF_JAHRGANG, 'TARIF', undefined, e.splitting);
  const mit = est(
    cents(e.zveUebrigCent + e.ueberschussCent),
    TARIF_JAHRGANG,
    'TARIF',
    undefined,
    e.splitting,
  );
  const soliOhne = soliAufEst(ohne.steuerCent, e.splitting);
  const soliMit = soliAufEst(mit.steuerCent, e.splitting);
  const steuer = abgeleitet({
    schluessel: 'rechtsform.privat.steuer',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [
      eingabe('estMitUeberschuss', mit.steuerCent, 'EUR'),
      eingabe('estOhneUeberschuss', ohne.steuerCent, 'EUR', '−'),
      eingabe('soliMitUeberschuss', soliMit, 'EUR'),
      eingabe('soliOhneUeberschuss', soliOhne, 'EUR', '−'),
    ],
    aus: [mit.erklaerung, ohne.erklaerung],
    vereinfachungen: ['rechtsform.ohneKirchensteuer'],
  });
  const nach = abgeleitet({
    schluessel: 'rechtsform.privat.nachSteuer',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [eingabe('ueberschuss', e.ueberschussCent, 'EUR'), aus(steuer, '−')],
    aus: [steuer],
  });
  return {
    form: 'PRIVAT',
    steuerCent: cents(steuer.wert),
    kostenCent: cents(0),
    nachSteuerCent: cents(nach.wert),
    davonPrivatCent: cents(nach.wert),
    inGesellschaftCent: cents(0),
    belastungBp: belastung(steuer.wert, 0, e.ueberschussCent),
    kennzahlen: { [steuer.schluessel]: steuer, [nach.schluessel]: nach },
  };
}

/** Steuern einer Kapitalgesellschaft auf den Gewinn (KSt, Soli, GewSt). Ohne Kürzung: GewSt auf den abgerundeten Ertrag. */
function gesellschaftsteuer(
  praefix: string,
  /** Gewinn der Gesellschaft; als Kennzahl, damit der Schätz-Hinweis der Kosten erhalten bleibt. */
  gewinn: Kennzahl,
  jahr: number,
  hebesatzBp: number,
  kuerzung: boolean,
): { summe: Kennzahl; teile: Kennzahl[] } {
  const basisCent = gewinn.wert;
  const zvEuro = Math.floor(Math.max(0, basisCent) / CENT_JE_EURO) * CENT_JE_EURO;
  const kst = abgeleitet({
    schluessel: `${praefix}.kst`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [eingabe('zvEGesellschaft', zvEuro, 'EUR'), ausParameter(kstSatzParameter(jahr))],
    aus: [gewinn],
    vereinfachungen: ['rechtsform.ohneVerlustvortrag'],
  });
  const soli = abgeleitet({
    schluessel: `${praefix}.soli`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [aus(kst), ausParameter('tax.soli.satz')],
    aus: [kst],
  });
  const ertrag = kuerzung
    ? 0
    : Math.floor(Math.max(0, basisCent) / pw('tax.gewst.rundung')) * pw('tax.gewst.rundung');
  const hebesatz = Math.max(hebesatzBp, pw('tax.gewst.hebesatz.mindest'));
  const gewst = abgeleitet({
    schluessel: `${praefix}.gewst`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      eingabe(kuerzung ? 'gewerbeertragNachKuerzung' : 'gewerbeertrag', ertrag, 'EUR'),
      ausParameter('tax.gewst.messzahl'),
      eingabe('hebesatz', hebesatz, 'BP', '×'),
    ],
    aus: [gewinn],
    vereinfachungen: kuerzung ? ['rechtsform.kuerzungGanz'] : ['rechtsform.ohneEinfacheKuerzung'],
  });
  const summe = abgeleitet({
    schluessel: `${praefix}.steuer`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [aus(kst), aus(soli), aus(gewst)],
    aus: [kst, soli, gewst],
  });
  return { summe, teile: [kst, soli, gewst] };
}

function sammle(...k: Kennzahl[]): Record<string, Kennzahl> {
  return Object.fromEntries(k.map((x) => [x.schluessel, x]));
}

function gmbhStufe(e: RechtsformEingabe, praefix: string) {
  const kostenCent = e.kostenGmbhCent ?? cents(pw('tax.gmbh.kosten.laufend'));
  const gewinn = abgeleitet({
    schluessel: `${praefix}.gewinn`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [
      eingabe('ueberschuss', e.ueberschussCent, 'EUR'),
      e.kostenGmbhCent === undefined
        ? ausParameter('tax.gmbh.kosten.laufend', '−')
        : eingabe('kostenGmbh', kostenCent, 'EUR', '−'),
    ],
  });
  const st = gesellschaftsteuer(praefix, gewinn, e.jahr, e.hebesatzBp, e.kuerzung);
  const nachSteuer = abgeleitet({
    schluessel: `${praefix}.nachSteuer`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [aus(gewinn), aus(st.summe, '−')],
    aus: [gewinn, st.summe],
  });
  const ausschuettung = abgeleitet({
    schluessel: `${praefix}.ausschuettung`,
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      eingabe('gewinnNachSteuer', Math.max(0, nachSteuer.wert), 'EUR'),
      eingabe('ausschuettungsquote', e.ausschuettungBp, 'BP', '×'),
    ],
    aus: [nachSteuer],
  });
  return { kostenCent, gewinn, st, nachSteuer, ausschuettung };
}

function gmbh(e: RechtsformEingabe): RechtsformErgebnis {
  const g = gmbhStufe(e, 'rechtsform.gmbh');
  const pausch = pw(e.splitting ? 'tax.sparerpauschbetrag.paar' : 'tax.sparerpauschbetrag.einzel');
  const kapest = abgeleitet({
    schluessel: 'rechtsform.gmbh.kapest',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      eingabe('ausschuettungUeberPauschbetrag', Math.max(0, g.ausschuettung.wert - pausch), 'EUR'),
      ausParameter('tax.kapest.satz'),
    ],
    aus: [g.ausschuettung],
    vereinfachungen: ['rechtsform.ohneKirchensteuer', 'rechtsform.pauschbetragGanz'],
  });
  const kapSoli = abgeleitet({
    schluessel: 'rechtsform.gmbh.kapestSoli',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [aus(kapest), ausParameter('tax.soli.satz')],
    aus: [kapest],
  });
  const steuer = abgeleitet({
    schluessel: 'rechtsform.gmbh.steuerGesamt',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [aus(g.st.summe), aus(kapest), aus(kapSoli)],
    aus: [g.st.summe, kapest, kapSoli],
  });
  const privatAn = g.ausschuettung.wert - kapest.wert - kapSoli.wert;
  const nach = e.ueberschussCent - g.kostenCent - steuer.wert;
  return {
    form: 'GMBH',
    steuerCent: cents(steuer.wert),
    kostenCent: g.kostenCent,
    nachSteuerCent: cents(nach),
    davonPrivatCent: cents(privatAn),
    inGesellschaftCent: cents(nach - privatAn),
    belastungBp: belastung(steuer.wert, g.kostenCent, e.ueberschussCent),
    kennzahlen: sammle(
      g.gewinn,
      ...g.st.teile,
      g.st.summe,
      g.nachSteuer,
      g.ausschuettung,
      kapest,
      kapSoli,
      steuer,
    ),
  };
}

/**
 * Holding: Die vvGmbH schüttet an die Holding aus. Dort bleiben 95 % steuerfrei (§ 8b Abs. 1, 5 KStG); die 5 % abzüglich der
 * Holdingkosten tragen KSt, Soli und GewSt ohne Kürzung (Schachtelprivileg § 9 Nr. 2a GewStG greift für sie nicht). Das Geld
 * bleibt in der Holding; der Weg zu dir wäre wie bei der GmbH.
 */
function holding(e: RechtsformEingabe): RechtsformErgebnis {
  const g = gmbhStufe(e, 'rechtsform.holding.tochter');
  const kostenH = e.kostenHoldingCent ?? cents(pw('tax.holding.kosten.laufend'));
  const pflichtig = abgeleitet({
    schluessel: 'rechtsform.holding.pflichtig',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [aus(g.ausschuettung), ausParameter('tax.kst8b.nichtAbziehbar')],
    aus: [g.ausschuettung],
  });
  const basis = abgeleitet({
    schluessel: 'rechtsform.holding.basis',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [
      aus(pflichtig),
      e.kostenHoldingCent === undefined
        ? ausParameter('tax.holding.kosten.laufend', '−')
        : eingabe('kostenHolding', kostenH, 'EUR', '−'),
    ],
    aus: [pflichtig],
  });
  const h = gesellschaftsteuer('rechtsform.holding', basis, e.jahr, e.hebesatzBp, false);
  const steuer = abgeleitet({
    schluessel: 'rechtsform.holding.steuerGesamt',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: [aus(g.st.summe), aus(h.summe)],
    aus: [g.st.summe, h.summe],
  });
  const kosten = g.kostenCent + kostenH;
  const nach = e.ueberschussCent - kosten - steuer.wert;
  return {
    form: 'HOLDING',
    steuerCent: cents(steuer.wert),
    kostenCent: cents(kosten),
    nachSteuerCent: cents(nach),
    davonPrivatCent: cents(0),
    inGesellschaftCent: cents(nach),
    belastungBp: belastung(steuer.wert, kosten, e.ueberschussCent),
    kennzahlen: sammle(
      g.gewinn,
      ...g.st.teile,
      g.st.summe,
      g.nachSteuer,
      g.ausschuettung,
      pflichtig,
      basis,
      ...h.teile,
      h.summe,
      steuer,
    ),
  };
}

/** Vergleich in der Reihenfolge PRIVAT, GMBH, HOLDING. */
export function vergleicheRechtsformen(e: RechtsformEingabe): RechtsformErgebnis[] {
  return [privat(e), gmbh(e), holding(e)];
}
