/**
 * Finanzierungsbestätigung vor dem Kauf und Bankgespräch (Z24, 03 S-29). Die Bank prüft Haushalt, Eigenkapital und Bestand, kein
 * Objekt: Sie nennt das höchste Darlehen und den Kaufpreis, den du damit bezahlen kannst. Das ist keine Zusage.
 *
 * Eine Rechnung für alles (AK-S29-1): Das Darlehen liegt nie über dem freien Kreditrahmen (`kreditrahmen`), und den Kaufpreis findet
 * die Suche über `pruefe`, dieselbe Funktion wie beim echten Antrag. Angenommen ist ein Objekt zum Marktwert ohne Miete, mit den
 * Kaufnebenkosten deiner Heimatregion und einem Makler. Deshalb gilt (Property-Test): Bleiben Preis, Darlehen und Eigenkapital in der
 * Bestätigung, sagt dieselbe Bank im selben Monat nicht wegen Haushalt oder Liquidität ab.
 */
import { BUNDESLAND, knkFuer } from '../akquise/kaufprozess.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import {
  type AntragEingabe,
  OBJEKT_UNTERLAGEN,
  PERSOENLICHE_UNTERLAGEN,
} from '../kalkulation/bankkennzahlen.ts';
import { grestParameter, kaufnebenkosten } from '../kalkulation/kalkulation.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { bp, type Cents, cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { kleinsterBetrag } from './hebel.ts';
import { type Pruefergebnis, pruefe } from './pruefe.ts';
import { antragOhneObjekt, kreditrahmen } from './rahmen.ts';
import type { Bank, Bestaetigung, BestaetigungErgebnis, Grund } from './typen.ts';

export type GespraechBefehl = Extract<Befehl, { typ: 'bestaetigungAnfragen' | 'rahmenKuendigen' }>;

/** Preise in der Bestätigung stehen auf volle 1.000 €. */
const PREIS_SCHRITT = 100_000;

/** Eigenkapital, das die Bank höchstens einrechnet: Kontostand minus Mindest-Liquidität minus Spielraum, volle 1.000 €. */
export function ekHoechstens(s: Pick<Spielstand, 'konten'>, bank: Bank): Cents {
  const frei = s.konten.giroCent - bank.werte.minPufferCent - pw('bank.bestaetigung.spielraumCent');
  return cents(Math.max(0, Math.floor(frei / PREIS_SCHRITT) * PREIS_SCHRITT));
}

/** Antrag für ein gedachtes Objekt zum Marktwert in deiner Heimatregion, ohne Miete, mit allen Unterlagen. */
function gedachterAntrag(
  s: Spielstand,
  welt: Welt | null,
  kaufpreisCent: number,
  ekCent: number,
): AntragEingabe {
  const basis = antragOhneObjekt(s, welt);
  const region = welt?.regionen.find((r) => r.id === s.spieler.regionId);
  const bundesland = region ? BUNDESLAND[region.land] : basis.objekt.bundesland;
  const historisch = grestParameter(bundesland, s.uhr.monat) !== grestParameter(bundesland);
  const objekt: AntragEingabe['objekt'] = {
    ...basis.objekt,
    kaufpreisCent: cents(kaufpreisCent),
    marktwertCent: cents(kaufpreisCent),
    bundesland,
    maklerSatzBp: bp(pw('knk.makler.kaeuferSatz')),
    ...(historisch ? { grestMonat: s.uhr.monat } : {}),
  };
  const knk = nebenkosten(objekt);
  const darlehen = Math.max(0, kaufpreisCent + knk - ekCent);
  return {
    ...basis,
    objekt,
    darlehenWunschCent: cents(darlehen),
    ekEinsatzCent: cents(kaufpreisCent + knk - darlehen),
    unterlagen: [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN],
  };
}

function nebenkosten(o: AntragEingabe['objekt']): Cents {
  return cents(
    kaufnebenkosten({
      kaufpreis: o.kaufpreisCent,
      bundesland: o.bundesland,
      maklerSatz: o.maklerSatzBp,
      ...(o.grestMonat !== undefined ? { monat: o.grestMonat } : {}),
    }).summe.wert,
  );
}

export interface BestaetigungRechnung {
  ekEinsatzCent: Cents;
  ergebnis: BestaetigungErgebnis;
  /** Kaufpreis = Darlehen + Eigenkapital − Kaufnebenkosten; null bei einer Ablehnung. */
  explain: Kennzahl | null;
}

/** Was die Bank dir heute bestätigen würde. Rein und zufallsfrei. */
export function bestaetigungRechnen(
  s: Spielstand,
  bank: Bank,
  ekEinsatzCent: Cents,
  welt: Welt | null,
): BestaetigungRechnung {
  const ek = cents(Math.min(ekEinsatzCent, ekHoechstens(s, bank)));
  const markt = { bauzins10Bp: aktuellerBauzins(s) };
  const frei = kreditrahmen(s, bank, welt).freiCent;
  const antwort = (preis: number): { a: AntragEingabe; r: Pruefergebnis } => {
    const a = gedachterAntrag(s, welt, preis, ek);
    return { a, r: pruefe(a, bank, markt, s.uhr.monat) };
  };
  const geht = (preis: number): boolean => {
    const { a, r } = antwort(preis);
    return a.darlehenWunschCent <= frei && r.entscheidung.typ === 'ZUSAGE';
  };
  // Der Preis ist höchstens Darlehen plus Eigenkapital, die Machbarkeit fällt mit dem Preis (Property-Test): halbieren.
  let tief = 0;
  let hoch = Math.floor((frei + ek) / PREIS_SCHRITT) + 1;
  while (hoch - tief > 1) {
    const mitte = Math.floor((tief + hoch) / 2);
    if (geht(mitte * PREIS_SCHRITT)) tief = mitte;
    else hoch = mitte;
  }
  const preis = tief * PREIS_SCHRITT;
  const naechster = antwort(preis + PREIS_SCHRITT);
  const a = gedachterAntrag(s, welt, preis, ek);
  if (preis === 0 || a.darlehenWunschCent === 0) {
    const e = naechster.r.entscheidung;
    return {
      ekEinsatzCent: ek,
      ergebnis: { typ: 'ABGELEHNT', gruende: 'gruende' in e ? e.gruende : [] },
      explain: null,
    };
  }
  const ergebnis: BestaetigungErgebnis = {
    typ: 'BESTAETIGT',
    hoechstDarlehenCent: a.darlehenWunschCent,
    kaufpreisBisCent: cents(preis),
    grenze: naechster.a.darlehenWunschCent > frei ? 'HAUSHALT' : 'EIGENKAPITAL',
  };
  return { ekEinsatzCent: ek, ergebnis, explain: bestaetigungErklaerung(ek, ergebnis) };
}

/** Der bestätigte Kaufpreis als Rechnung: Darlehen plus Eigenkapital minus Kaufnebenkosten. */
export function bestaetigungErklaerung(
  ekEinsatzCent: Cents,
  e: Extract<BestaetigungErgebnis, { typ: 'BESTAETIGT' }>,
): Kennzahl {
  const knk = e.hoechstDarlehenCent + ekEinsatzCent - e.kaufpreisBisCent;
  return abgeleitet({
    schluessel: 'bank.bestaetigung.kaufpreis',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [
      eingabe('darlehen', e.hoechstDarlehenCent, 'EUR'),
      eingabe('ekEinsatz', ekEinsatzCent, 'EUR'),
      eingabe('kaufnebenkosten', knk, 'EUR', '−'),
    ],
    vereinfachungen: ['bestaetigungOhneObjekt'],
  });
}

export type BestaetigungStand =
  | { typ: 'GILT' }
  | { typ: 'ABGELAUFEN' }
  /** Was sich geändert hat: ein neues Darlehen oder Objekt, dein Haushalt, dein Geld auf dem Konto. */
  | { typ: 'UEBERHOLT'; grund: 'KAUF' | 'HAUSHALT' | 'EIGENKAPITAL' };

/** Gilt die Bestätigung heute noch? Eine Ablehnung gilt nie; sie steht nur bis zur nächsten Anfrage da. */
export function bestaetigungStand(s: Spielstand, b: Bestaetigung, welt: Welt | null): BestaetigungStand {
  if (s.uhr.monat > b.gueltigBis) return { typ: 'ABGELAUFEN' };
  const neuesDarlehen = Object.values(s.darlehen).some(
    (d) => d.status !== 'ABGELOEST' && !b.basis.darlehen.includes(d.id),
  );
  if (neuesDarlehen || Object.keys(s.objekte).some((id) => !b.basis.objekte.includes(id)))
    return { typ: 'UEBERHOLT', grund: 'KAUF' };
  const bank = s.bank.banken[b.bankId] as Bank;
  if (s.konten.giroCent < b.ekEinsatzCent + bank.werte.minPufferCent)
    return { typ: 'UEBERHOLT', grund: 'EIGENKAPITAL' };
  if (
    b.ergebnis.typ === 'BESTAETIGT' &&
    kreditrahmen(s, bank, welt).freiCent < b.ergebnis.hoechstDarlehenCent
  )
    return { typ: 'UEBERHOLT', grund: 'HAUSHALT' };
  return { typ: 'GILT' };
}

export type GueltigeBestaetigung = Bestaetigung & {
  ergebnis: Extract<BestaetigungErgebnis, { typ: 'BESTAETIGT' }>;
};

/** Bestätigungen, die heute gelten, höchster Kaufpreis zuerst. */
export function gueltigeBestaetigungen(s: Spielstand, welt: Welt | null): GueltigeBestaetigung[] {
  return Object.values(s.bank.bestaetigungen ?? {})
    .filter(
      (b): b is GueltigeBestaetigung =>
        b.ergebnis.typ === 'BESTAETIGT' && bestaetigungStand(s, b, welt).typ === 'GILT',
    )
    .sort(
      (a, b) => b.ergebnis.kaufpreisBisCent - a.ergebnis.kaufpreisBisCent || (a.bankId < b.bankId ? -1 : 1),
    );
}

export interface BestaetigungAbstand {
  bankId: string;
  passt: boolean;
  /** Bestätigter Kaufpreis minus Preis: negativ, wenn der Preis darüber liegt. */
  abstandCent: Cents;
  /** Darlehen, das dieser Preis mit dem Eigenkapital aus der Bestätigung braucht (mit den Nebenkosten dieses Objekts). */
  darlehenCent: Cents;
  /** So viel fehlt über dem bestätigten Darlehen, sonst 0. */
  darlehenFehltCent: Cents;
}

/** Ein Preis zu einem Angebot gegen deine beste gültige Bestätigung; null ohne gültige Bestätigung oder ohne Welt. */
export function abstandZurBestaetigung(
  gueltige: readonly GueltigeBestaetigung[],
  a: Angebot,
  preisCent: Cents,
  welt: Welt | null,
  monat: Spielstand['uhr']['monat'],
): BestaetigungAbstand | null {
  const knk = knkFuer(a, preisCent, welt, monat);
  if (!knk) return null;
  const alle = gueltige.map((b) => {
    const darlehen = cents(Math.max(0, preisCent + knk.summe.wert - b.ekEinsatzCent));
    const fehlt = cents(Math.max(0, darlehen - b.ergebnis.hoechstDarlehenCent));
    return {
      bankId: b.bankId,
      passt: preisCent <= b.ergebnis.kaufpreisBisCent && fehlt === 0,
      abstandCent: cents(b.ergebnis.kaufpreisBisCent - preisCent),
      darlehenCent: darlehen,
      darlehenFehltCent: fehlt,
    };
  });
  return alle.find((x) => x.passt) ?? alle[0] ?? null;
}

export interface ZielPruefung {
  kaufpreisCent: Cents;
  knkCent: Cents;
  ekEinsatzCent: Cents;
  darlehenCent: Cents;
  /** `BESTAND`: Dein Haushalt trägt es nicht, dein Bestand schon. Das entscheidet die Bank erst am Objekt. */
  ergebnis: 'GEHT' | 'OHNE_DARLEHEN' | 'BESTAND' | 'GEHT_NICHT';
  gruende: Grund[];
  /** So viel mehr müsstest du ansparen und einsetzen, damit es geht; null, wenn es geht oder Sparen nicht hilft. */
  sparenCent: Cents | null;
  /** Dasselbe mit gekündigtem Dispo und Kartenrahmen; null, wenn das nichts ändert. */
  sparenOhneRahmenCent: Cents | null;
}

/** Dein Haushalt ohne Dispo und Kartenrahmen. */
export function ohneRahmen(s: Spielstand): Spielstand {
  const finanzen = {
    ...s.spieler.finanzen,
    dispoRahmenCent: 0,
    kartenRahmenCent: 0,
    rahmenGekuendigt: s.uhr.monat,
  };
  return { ...s, spieler: { ...s.spieler, finanzen } };
}

/** Bankgespräch „Was müsste sich ändern?“: ein Wunschpreis mit deinem ganzen einsetzbaren Eigenkapital, ohne Objekt. */
export function zielPruefen(
  s: Spielstand,
  bank: Bank,
  kaufpreisCent: Cents,
  welt: Welt | null,
): ZielPruefung {
  const markt = { bauzins10Bp: aktuellerBauzins(s) };
  const mit = (x: Spielstand) => {
    const frei = kreditrahmen(x, bank, welt).freiCent;
    const basis = gedachterAntrag(x, welt, kaufpreisCent, ekHoechstens(x, bank));
    const entscheidung = pruefe(basis, bank, markt, x.uhr.monat).entscheidung;
    // Mehr Erspartes senkt das Darlehen um denselben Betrag, die Reserve auf dem Konto bleibt gleich.
    const geht = (mehr: number): boolean => {
      const a: AntragEingabe = {
        ...basis,
        liquideCent: cents(basis.liquideCent + mehr),
        darlehenWunschCent: cents(basis.darlehenWunschCent - mehr),
        ekEinsatzCent: cents(basis.ekEinsatzCent + mehr),
      };
      return (
        a.darlehenWunschCent <= frei && pruefe(a, bank, markt, x.uhr.monat).entscheidung.typ === 'ZUSAGE'
      );
    };
    return { basis, entscheidung, geht };
  };
  const heute = mit(s);
  const darlehen = heute.basis.darlehenWunschCent;
  const zusage = heute.entscheidung.typ === 'ZUSAGE';
  const ergebnis =
    darlehen === 0 ? 'OHNE_DARLEHEN' : heute.geht(0) ? 'GEHT' : zusage ? 'BESTAND' : 'GEHT_NICHT';
  const offen = ergebnis === 'BESTAND' || ergebnis === 'GEHT_NICHT';
  const sparen = offen ? kleinsterBetrag(darlehen, heute.geht) : null;
  const f = s.spieler.finanzen;
  let ohne: number | null = null;
  if (offen && f.dispoRahmenCent + f.kartenRahmenCent > 0) {
    const x = mit(ohneRahmen(s));
    ohne = x.geht(0) ? 0 : kleinsterBetrag(darlehen, x.geht);
    if (ohne !== null && sparen !== null && ohne >= sparen) ohne = null;
  }
  return {
    kaufpreisCent,
    knkCent: nebenkosten(heute.basis.objekt),
    ekEinsatzCent: heute.basis.ekEinsatzCent,
    darlehenCent: darlehen,
    ergebnis,
    gruende: offen && 'gruende' in heute.entscheidung ? heute.entscheidung.gruende : [],
    sparenCent: sparen === null ? null : cents(sparen),
    sparenOhneRahmenCent: ohne === null ? null : cents(ohne),
  };
}

export function gespraechFehler(s: Spielstand, b: GespraechBefehl): Fehler | null {
  if (b.typ === 'rahmenKuendigen') {
    const f = s.spieler.finanzen;
    if (f.dispoRahmenCent + f.kartenRahmenCent <= 0) return { code: 'RAHMEN_GEKUENDIGT', params: {} };
    if (s.konten.giroCent < 0) return { code: 'DISPO_GENUTZT', params: { giroCent: s.konten.giroCent } };
    return null;
  }
  const bank = Object.hasOwn(s.bank.banken, b.bankId) ? s.bank.banken[b.bankId] : undefined;
  if (!bank || bank.ueber === 'VERMITTLER') return { code: 'BANK_UNBEKANNT', params: { bankId: b.bankId } };
  if (!Number.isSafeInteger(b.ekEinsatzCent) || b.ekEinsatzCent <= 0)
    return { code: 'BETRAG_UNGUELTIG', params: { betragCent: b.ekEinsatzCent } };
  if (b.ekEinsatzCent > s.konten.giroCent)
    return { code: 'GELD_FEHLT', params: { kostenCent: b.ekEinsatzCent, giroCent: s.konten.giroCent } };
  if (!s.makro) return { code: 'WELT_FEHLT', params: {} };
  return null;
}

export function wendeGespraechBefehlAn(s: Spielstand, b: GespraechBefehl, welt: Welt | null): Spielstand {
  if (b.typ === 'rahmenKuendigen') return ohneRahmen(s);
  const bank = s.bank.banken[b.bankId] as Bank;
  const r = bestaetigungRechnen(s, bank, cents(b.ekEinsatzCent), welt);
  const neu: Bestaetigung = {
    bankId: bank.id,
    monat: s.uhr.monat,
    gueltigBis: plusMonate(s.uhr.monat, pw('bank.bestaetigung.gueltigMonate')),
    ekEinsatzCent: r.ekEinsatzCent,
    ergebnis: r.ergebnis,
    basis: {
      darlehen: Object.keys(s.darlehen).sort(),
      objekte: Object.keys(s.objekte).sort(),
    },
  };
  return {
    ...s,
    bank: { ...s.bank, bestaetigungen: { ...s.bank.bestaetigungen, [bank.id]: neu } },
  };
}
