/**
 * Erlös-Wasserfall (02 §2.16, Z16): `Preis − Makler − Notar/Löschung − Restschuld − VFE − Steuer (§ 23) ± Kaution = Netto`. Auch als
 * Vorschau vor dem Inserat (liest nur, hash-neutral, INV-08). Die Restschuld und die Vorfälligkeitsentschädigung kommen aus
 * `bank/` (INV-05), die Steuer aus `steuer/spekulation.ts`, der Gewinn aus Hauptbuch und Aufteilung (INV-04). Die Kaution liegt
 * auf dem Treuhandkonto, geht mit dem Mietvertrag an den Käufer und war nie Liquidität (INV-24): sie wirkt mit 0 auf den Erlös.
 */

import { abloesungenFuerObjekt } from '../bank/abloesungVerkauf.ts';
import { objektArt } from '../bestand/select.ts';
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { afaBisVerkauf } from '../steuer/afa.ts';
import { afaBasisVon } from '../steuer/ergebnis.ts';
import { splittingFuer } from '../steuer/jahr.ts';
import {
  eigennutzungAusnahme,
  gewerblicherHandelHinweis,
  type SpekGewinn,
  spekGewinn,
  spekSteuerDiesesVerkaufs,
  steuerfreiAb,
} from '../steuer/spekulation.ts';
import type { Kanal, VerkaufsAbschluss, Wasserfall } from './typen.ts';

const EINS = 10_000;

export interface WasserfallErgebnis {
  wasserfall: Wasserfall;
  /** Rechenweg des Nettos; die Stufen stehen als eigene Kennzahlen darunter (jede mit Herleitung). */
  erklaerung: Kennzahl;
  stufen: Record<'makler' | 'inserat' | 'notar' | 'restschuld' | 'vfe' | 'steuer' | 'kaution', Kennzahl>;
  spekulation: Omit<SpekGewinn, 'grund'> & {
    grund: 'FRIST' | 'EIGENNUTZUNG' | 'FREIGRENZE' | null;
    /** Erster Monat der Steuerfreiheit, wenn die Frist noch läuft (sonst gesetzt, aber der Verkauf liegt danach). */
    laeuft: boolean;
    /** Zahl der Verkäufe im Warnzeitraum einschließlich dieses Verkaufs ab der Schwelle. */
    gewerblicherHandel: boolean;
    freigrenzeAngewandt: boolean;
  };
  /** Monat der Veräußerung für § 23 (Beurkundung des Verkaufs; Vorschau: Vollzug minus `sale.vollzug.monate`). */
  veraeusserungMonat: MonthIndex;
  /** Positiv: du musst bei Vollzug Geld nachschießen, damit die Bank die Grundschuld löscht (ohne das schon gezahlte Inserat). */
  unterdeckungCent: Cents;
  /** Restschuld, die nach Notverkauf oder Versteigerung bei der Bank bleibt (0 im Normalfall). */
  restBleibtCent: Cents;
}

function anteilVon(preis: number, bpSatz: number): Cents {
  return cents(roundHalfAwayFromZero((preis * bpSatz) / EINS));
}

/** Verkaufsabschlüsse des Jahres vor diesem Vollzug (für Freigrenze und Warnung). */
function abschluesseImJahr(s: Pick<Spielstand, 'verkauf'>, jahr: number): VerkaufsAbschluss[] {
  return Object.keys(s.verkauf.vollzogen)
    .sort()
    .map((id) => s.verkauf.vollzogen[id] as VerkaufsAbschluss)
    .filter((a) => jahrVon(a.monat) === jahr);
}

/**
 * Wasserfall für `objektId` zum Preis `preisCent` mit Vollzug im Monat `vollzug`. null, wenn das Objekt unbekannt ist. Der Kanal
 * bestimmt die Nebenkosten: Makler nur im Kanal MAKLER; `ZWANG` trägt die Verfahrenskosten statt Makler und Notar.
 */
export function erloesWasserfall(
  s: Spielstand,
  objektId: string,
  preisCent: Cents,
  vollzug: MonthIndex,
  kanal: Kanal = 'MAKLER',
  opt: {
    teilweise?: boolean;
    /** Inseratskosten des Privatverkaufs (beim Inserat gebucht); ohne Angabe der Parameter `sale.kosten.inserat`. */
    inseratCent?: number;
    /** Beurkundung des Verkaufs, Stichtag der Veräußerung für § 23. */
    beurkundung?: MonthIndex;
  } = {},
): WasserfallErgebnis | null {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  if (!o) return null;
  const art = objektArt(o);
  const makler =
    kanal === 'MAKLER' ? anteilVon(preisCent, pw(`sale.kosten.makler_verkaeufer.${art}`)) : cents(0);
  const notar =
    kanal === 'ZWANG'
      ? anteilVon(preisCent, pw('sale.zwang.kosten'))
      : anteilVon(preisCent, pw('sale.kosten.notar_loeschung'));
  // Inserat des Privatverkaufs: beim Start gezahlt, gehört aber zum Ergebnis des Verkaufs und zu den Veräußerungskosten.
  const inserat = kanal === 'PRIVAT' ? cents(opt.inseratCent ?? pw('sale.kosten.inserat')) : cents(0);
  const bankVoll = abloesungenFuerObjekt(s, objektId, vollzug);
  // § 23: Anschaffung und Veräußerung jeweils am Tag des Vertrags (Beurkundung), nicht am Tag der Übergabe.
  const veraeusserung = opt.beurkundung ?? plusMonate(vollzug, -pw('sale.vollzug.monate'));

  // § 23: Anschaffung am Tag der Beurkundung des Kaufs (Monat), Basis und AfA aus Hauptbuch und Aufteilung (INV-04).
  const deal = Object.hasOwn(s.deals, o.dealId) ? s.deals[o.dealId] : undefined;
  // Geerbt: der Kauf des Erblassers zählt als deine Anschaffung (§ 23 Abs. 1 EStG, unentgeltlicher Erwerb).
  const anschaffung = (o.erbe?.anschaffung ?? deal?.termine.beurkundet ?? o.nlw) as MonthIndex;
  const basis = afaBasisVon(s, objektId, vollzug);
  const herstellung = basis ? basis.tranchen.reduce((a, t) => a + t.betragCent, 0) : 0;
  const afaAbgezogen = basis ? afaBisVerkauf({ ...basis, ende: vollzug }) : cents(0);
  const g = spekGewinn({
    anschaffungMonat: anschaffung,
    verkaufMonat: veraeusserung,
    erloesCent: preisCent,
    anschaffungskostenCent: cents(o.kaufpreisCent + o.knkCent),
    herstellungCent: cents(herstellung),
    afaAbgezogenCent: afaAbgezogen,
    veraeusserungskostenCent: cents(makler + notar + inserat),
    eigengenutzt: eigennutzungAusnahme(o.eigennutzung ?? [], o.nlw, veraeusserung) !== null,
  });
  const jahr = jahrVon(vollzug);
  const vorher = abschluesseImJahr(s, jahr);
  const vorherGewinn = vorher.reduce(
    (a, x) => a + (x.spekulation.steuerfrei ? 0 : x.spekulation.gewinnCent),
    0,
  );
  const st = g.steuerbar
    ? spekSteuerDiesesVerkaufs(vorherGewinn, g.gewinnCent, {
        zveUebrigCent: cents(s.spieler.steuer.zveUebrigJahrCent),
        variante: s.spieler.steuer.variante,
        grenzsteuersatzBp: bp(s.spieler.steuer.grenzsteuersatzBp),
        splitting: splittingFuer(s),
      })
    : null;
  const steuer = st?.steuerCent ?? cents(0);
  // Notverkauf und Versteigerung: der Erlös zahlt die Restschuld nur, soweit er reicht; die Bank nimmt dann keine Entschädigung.
  const verfuegbar = preisCent - makler - notar - steuer;
  const gezahlt = opt.teilweise
    ? Math.max(0, Math.min(bankVoll.restschuldCent, verfuegbar))
    : bankVoll.restschuldCent;
  let offen = gezahlt;
  const posten = bankVoll.posten.map((p) => {
    const z = opt.teilweise ? Math.min(p.restschuldCent, offen) : p.restschuldCent;
    if (opt.teilweise) offen -= z;
    return { darlehenId: p.darlehenId, restschuldCent: cents(z), vfe: p.vfe };
  });
  const bank = {
    restschuldCent: cents(gezahlt),
    vfeCent: opt.teilweise ? cents(0) : bankVoll.vfeCent,
  };
  const restBleibt = cents(bankVoll.restschuldCent - bank.restschuldCent);

  const kaution = cents(
    Object.keys(s.mietvertraege)
      .sort()
      .map((id) => s.mietvertraege[id])
      .filter(
        (mv) =>
          mv && Object.values(s.einheiten).some((e) => e.id === mv.einheitId && e.objektId === objektId),
      )
      .reduce((a, mv) => a + (s.konten.treuhand[mv?.id ?? ''] ?? 0), 0),
  );
  const netto = cents(preisCent - makler - inserat - notar - bank.restschuldCent - bank.vfeCent - steuer);
  const wasserfall: Wasserfall = {
    preisCent,
    maklerCent: makler,
    inseratCent: inserat,
    notarLoeschungCent: notar,
    restschuldCent: bank.restschuldCent,
    vfeCent: bank.vfeCent,
    steuerCent: steuer,
    kautionUndAbgrenzungCent: cents(0),
    nettoCent: netto,
  };
  const stufen = {
    makler: abgeleitet({
      schluessel: 'verkauf.makler',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'produkt',
      rundung: 'cent',
      herleitung: [
        eingabe('preis', preisCent, 'EUR'),
        {
          schluessel: 'eingabe.maklersatz',
          op: '×',
          wert: kanal === 'MAKLER' ? pw(`sale.kosten.makler_verkaeufer.${art}`) : 0,
          einheit: 'BP',
          parameter: `sale.kosten.makler_verkaeufer.${art}`,
        },
      ],
    }),
    inserat: abgeleitet({
      schluessel: 'verkauf.inserat',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: [
        {
          schluessel: 'eingabe.inseratKosten',
          op: '+',
          wert: inserat,
          einheit: 'EUR',
          parameter: 'sale.kosten.inserat',
        },
      ],
      vereinfachungen: ['verkauf.inseratBeimStart'],
    }),
    notar: abgeleitet({
      schluessel: 'verkauf.notarLoeschung',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'produkt',
      rundung: 'cent',
      herleitung: [
        eingabe('preis', preisCent, 'EUR'),
        {
          schluessel: 'eingabe.notarsatz',
          op: '×',
          wert: kanal === 'ZWANG' ? pw('sale.zwang.kosten') : pw('sale.kosten.notar_loeschung'),
          einheit: 'BP',
          parameter: kanal === 'ZWANG' ? 'sale.zwang.kosten' : 'sale.kosten.notar_loeschung',
        },
      ],
    }),
    restschuld: abgeleitet({
      schluessel: 'verkauf.restschuld',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: posten.map((p) => eingabe(`restschuld.${p.darlehenId}`, p.restschuldCent, 'EUR')),
    }),
    vfe: abgeleitet({
      schluessel: 'verkauf.vfe',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: posten.map((p) =>
        eingabe(`vfe.${p.darlehenId}`, opt.teilweise ? 0 : p.vfe.betragCent, 'EUR'),
      ),
      ...(opt.teilweise ? {} : { aus: posten.map((p) => p.vfe.explain) }),
      vereinfachungen: opt.teilweise ? ['verkauf.ohneVfeNotlage'] : ['vfeNaeherung'],
    }),
    steuer:
      st?.erklaerung ??
      abgeleitet({
        schluessel: 'verkauf.steuer',
        einheit: 'EUR',
        zeitbezug: 'EINMALIG',
        rechenart: 'summe',
        herleitung: [eingabe('steuerfrei', 0, 'EUR')],
        aus: [g.erklaerung],
        vereinfachungen: ['spek.stichtagBeurkundung', 'spek.monatsgenau'],
      }),
    kaution: abgeleitet({
      schluessel: 'verkauf.kaution',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: [eingabe('kautionTreuhandKeinErloes', 0, 'EUR')],
      vereinfachungen: ['verkauf.kautionGehtAnKaeufer', `treuhand.${kaution}`],
    }),
  };
  const erklaerung = abgeleitet({
    schluessel: 'verkauf.netto',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    rundung: 'cent',
    herleitung: [
      eingabe('preis', preisCent, 'EUR'),
      aus(stufen.makler, '−'),
      aus(stufen.inserat, '−'),
      aus(stufen.notar, '−'),
      aus(stufen.restschuld, '−'),
      aus(stufen.vfe, '−'),
      aus(stufen.steuer, '−'),
    ],
    aus: [stufen.makler, stufen.inserat, stufen.notar, stufen.restschuld, stufen.vfe, stufen.steuer],
    vereinfachungen: ['verkauf.ohneAbgrenzungBk'],
  });
  const frei = steuerfreiAb(anschaffung);
  const alle = Object.keys(s.verkauf.vollzogen).map(
    (id) => (s.verkauf.vollzogen[id] as VerkaufsAbschluss).monat,
  );
  return {
    wasserfall,
    erklaerung,
    stufen,
    spekulation: {
      ...g,
      steuerfreiAb: frei,
      grund: st?.freigrenzeAngewandt && g.steuerbar ? 'FREIGRENZE' : g.grund,
      laeuft: veraeusserung < frei,
      gewerblicherHandel: gewerblicherHandelHinweis(alle, veraeusserung),
      freigrenzeAngewandt: st?.freigrenzeAngewandt ?? false,
    },
    veraeusserungMonat: veraeusserung,
    unterdeckungCent: cents(Math.max(0, -(netto + inserat)) + restBleibt),
    restBleibtCent: restBleibt,
  };
}
