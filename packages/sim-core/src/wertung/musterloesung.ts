/**
 * Musterlösung (01 §11, Z18 T3 und T7): ein Befehlsskript aus wenigen Aktionen, die der Kern gegen den Spielstand auflöst
 * (welches Angebot, welche Miete, welche Bank). Die Zahlen für die Erklärschritte stammen aus dem Kern, nicht aus Text.
 * Das Skript läuft durch dieselben Befehle wie ein Spieler (`validieren`, `anwenden`, `monatsSchritt`); ein Replay-Test
 * beweist, dass es die Lernziele des Kapitels erreicht. Es ist keine Empfehlung, sondern ein Beispiel „unter diesen Annahmen“.
 */
import { aktiveAngebotIds } from '../angebote/select.ts';
import { anschlussUebersicht } from '../bank/anschluss.ts';
import { eigeneBanken } from '../bank/profile.ts';
import { anwenden, type Befehl, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { OBJEKT_UNTERLAGEN, PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { type ParameterId, pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { pruefeErhoehung } from '../vermietung/mieterhoehung.ts';
import { mietgrenze } from '../vermietung/select.ts';
import type { Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';

export type WarteZiel =
  | 'KREDITANTWORT'
  | 'NOTARTERMIN'
  | 'UEBERGABE'
  | 'BEWERBER'
  | 'PRUEFUNG'
  | 'MIETBEGINN'
  | 'NKA_FAELLIG'
  | 'NKA_ZUGANG'
  | 'STEUERBESCHEID'
  | 'ERHOEHUNG_ANTWORT'
  | 'ERHOEHUNG_WIRKSAM'
  /** Z21: das Anschlussfenster eines Darlehens ist offen (Anschluss wählbar). */
  | 'ANSCHLUSS_FENSTER'
  /** Z21: der Anschluss wirkt (Bindungsende erreicht, neue Kondition gebucht). */
  | 'ANSCHLUSS_WIRKT'
  /** Z21: ein beauftragtes Gutachten liegt vor. */
  | 'GUTACHTEN'
  /** Z21: die Frist der laufenden Challenge ist vorbei. */
  | 'CHALLENGE_ENDE';

export type MusterAktion =
  | { aktion: 'HAUSHALT_BESTAETIGEN' }
  | { aktion: 'ANGEBOT_WAEHLEN' }
  | { aktion: 'BESICHTIGEN' }
  | { aktion: 'UNTERLAGEN_ANFORDERN' }
  | { aktion: 'KAUFANGEBOT' }
  | { aktion: 'KREDIT_ANFRAGEN'; beleihungBp: number; zinsbindungJahre: 5 | 10 | 15 | 20; tilgungBp: number }
  | { aktion: 'KREDIT_ANNEHMEN' }
  | { aktion: 'BEURKUNDEN' }
  | { aktion: 'INSERIEREN' }
  | { aktion: 'BEWERBER_PRUEFEN' }
  | { aktion: 'MIETVERTRAG_SCHLIESSEN' }
  | { aktion: 'NKA_ERSTELLEN' }
  | { aktion: 'NKA_VERSENDEN' }
  | { aktion: 'STEUER_ABGEBEN' }
  | { aktion: 'MIETERHOEHUNG_VERLANGEN' }
  /** Z21: Anschluss für das erste laufende Darlehen wählen (die robusteste verfügbare Option der Übersicht). */
  | { aktion: 'ANSCHLUSS_WAEHLEN' }
  /** Z21: das Gegenangebot einer Bank annehmen (kleineres Darlehen, mehr Eigenkapital; das mit dem geringsten Mehrbedarf). */
  | { aktion: 'GEGENANGEBOT_ANNEHMEN' }
  /** Z21: Verkehrswertgutachten für das erste Objekt beauftragen. */
  | { aktion: 'GUTACHTEN_BEAUFTRAGEN' }
  /** Z21: Lebenshaltung auf `faktorBp` des Startprofils setzen (Vorlauf einer Challenge oder Haushaltsplan prüfen). */
  | { aktion: 'LEBENSHALTUNG_AENDERN'; faktorBp: number }
  | { aktion: 'WARTEN'; bis: WarteZiel; hoechstensMonate: number };

export class MusterFehler extends Error {
  readonly aktion: MusterAktion['aktion'];
  constructor(aktion: MusterAktion['aktion'], text: string) {
    super(`Musterlösung, Aktion ${aktion}: ${text}`);
    this.name = 'MusterFehler';
    this.aktion = aktion;
  }
}

/** Zahlen des Schritts als Codes mit Cent, Basispunkten oder Monaten (die Oberfläche beschriftet und öffnet die Erklär-Karte). */
export type MusterZahlen = Readonly<Record<string, number>>;

export interface MusterErgebnis {
  stand: Spielstand;
  befehle: readonly Befehl[];
  zahlen: MusterZahlen;
}

function letzterDeal(s: Spielstand): { id: string; angebotId: string } | undefined {
  const ids = Object.keys(s.deals).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const id = ids.at(-1);
  const d = id ? s.deals[id] : undefined;
  return id && d ? { id, angebotId: d.angebotId } : undefined;
}

function deal(s: Spielstand, a: MusterAktion['aktion']) {
  const d = letzterDeal(s);
  if (!d) throw new MusterFehler(a, 'es läuft kein Kauf');
  return d;
}

function preisVon(s: Spielstand, angebotId: string): number {
  const a = s.angebote[angebotId];
  if (!a) throw new RangeError(`Angebot ${angebotId} unbekannt`);
  return a.preisCent;
}

function einheitLeer(s: Spielstand) {
  return Object.values(s.einheiten)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .find((e) => e.status === 'LEER_HERRICHTUNG' || e.status === 'INSERIERT' || e.status === 'AUSWAHL');
}

/** Wartebedingung erfüllt? */
function erreicht(s: Spielstand, ziel: WarteZiel, welt: Welt | null): boolean {
  switch (ziel) {
    case 'KREDITANTWORT':
      return (
        Object.keys(s.bank.antraege).length > 0 &&
        Object.values(s.bank.antraege).every((k) => k.status !== 'LAEUFT')
      );
    case 'NOTARTERMIN': {
      const d = letzterDeal(s);
      return d !== undefined && s.deals[d.id]?.unter === 'TERMIN';
    }
    case 'UEBERGABE':
      return Object.keys(s.objekte).length > 0;
    case 'BEWERBER':
      return Object.keys(s.bewerber).length > 0;
    case 'PRUEFUNG': {
      const b = Object.values(s.bewerber).sort((x, y) => (x.id < y.id ? -1 : 1))[0];
      return b !== undefined && b.laufend.length === 0 && Object.keys(b.wissen).length >= 3;
    }
    case 'MIETBEGINN':
      return Object.values(s.mietvertraege).some((m) => m.ende === undefined && m.beginn <= s.uhr.monat);
    case 'NKA_FAELLIG':
      return offeneAbrechnung(s) !== undefined;
    case 'NKA_ZUGANG':
      return Object.values(s.abrechnungen).some((a) => a.status === 'ZUGEGANGEN');
    case 'STEUERBESCHEID':
      return Object.values(s.steuer.bescheide).some((b) => b.art === 'ERST' && b.gebucht);
    case 'ERHOEHUNG_ANTWORT':
      return (
        laufendeVertraege(s).some((m) => m.vormerkung !== undefined && m.vormerkung.stand !== 'VORGEMERKT') ||
        erreicht(s, 'ERHOEHUNG_WIRKSAM', welt)
      );
    case 'ANSCHLUSS_FENSTER': {
      const d = erstesDarlehen(s);
      return d !== undefined && anschlussUebersicht(s, d.id, welt)?.imFenster === true;
    }
    case 'ANSCHLUSS_WIRKT':
      return Object.values(s.posteingang).some((n) => n.code === 'ANSCHLUSS_WIRKT');
    case 'GUTACHTEN':
      return Object.values(s.verkauf.gutachten).some((g) => g.fertig <= s.uhr.monat);
    case 'CHALLENGE_ENDE':
      return s.meta.challenge !== undefined && s.uhr.monat > s.meta.challenge.ende;
    case 'ERHOEHUNG_WIRKSAM': {
      // Erst eine Erhöhung nach deinem Verlangen zählt, nicht die letzte Erhöhung des Verkäufers.
      const x = s.befehlslog.findLast(
        (b) => b.typ === 'mieterhoehungVormerken' && b.grundlage === 'VERGLEICHSMIETE_558',
      );
      const mv = x && x.typ === 'mieterhoehungVormerken' ? s.mietvertraege[x.mvId] : undefined;
      return x !== undefined && mv?.letzteErhoehung !== undefined && mv.letzteErhoehung > x.monat;
    }
  }
}

function erstesDarlehen(s: Spielstand) {
  return Object.values(s.darlehen)
    .filter((d) => d.status === 'AUSGEZAHLT')
    .sort((a, b) => (a.id < b.id ? -1 : 1))[0];
}

function laufendeVertraege(s: Spielstand) {
  return Object.values(s.mietvertraege)
    .filter((m) => m.ende === undefined)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Älteste Abrechnung, die noch zu erstellen oder zu versenden ist. */
function offeneAbrechnung(s: Spielstand) {
  return Object.values(s.abrechnungen)
    .filter((a) => a.status === 'OFFEN' || a.status === 'ERSTELLT')
    .sort((a, b) => a.jahr - b.jahr || (a.id < b.id ? -1 : 1))[0];
}

function einBefehl(
  s: Spielstand,
  welt: Welt | null,
  a: MusterAktion['aktion'],
  daten: BefehlDaten,
): { stand: Spielstand; b: Befehl } {
  const b = befehl(s, daten);
  const fehler = validieren(s, b, welt);
  if (fehler) throw new MusterFehler(a, `Befehl ${b.typ} abgelehnt (${fehler.code})`);
  return { stand: anwenden(s, b, welt), b };
}

/** Führt eine Aktion aus. Wirft `MusterFehler` mit Aktionsname, wenn der Kern den Schritt ablehnt. */
export function fuehreMusterAktionAus(s: Spielstand, welt: Welt | null, m: MusterAktion): MusterErgebnis {
  const a = m.aktion;
  switch (m.aktion) {
    case 'HAUSHALT_BESTAETIGEN': {
      const r = einBefehl(s, welt, a, {
        typ: 'lebenshaltungAnpassen',
        neuCent: s.spieler.lebenshaltungMonatCent,
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: { nettoCent: s.spieler.nettoMonatCent, lebenshaltungCent: s.spieler.lebenshaltungMonatCent },
      };
    }
    case 'ANGEBOT_WAEHLEN': {
      const kandidaten = aktiveAngebotIds(s, s.spieler.regionId)
        .map((id) => s.angebote[id])
        .filter((x) => x !== undefined && x.objektart === 'ETW')
        .sort(
          (x, y) => (x?.preisCent ?? 0) - (y?.preisCent ?? 0) || ((x?.id ?? '') < (y?.id ?? '') ? -1 : 1),
        );
      const ziel = kandidaten[0];
      if (!ziel) throw new MusterFehler(a, 'kein Angebot einer Eigentumswohnung am Markt');
      const r = einBefehl(s, welt, a, { typ: 'dealStarten', angebotId: ziel.id });
      return { stand: r.stand, befehle: [r.b], zahlen: { kaufpreisCent: ziel.preisCent } };
    }
    case 'BESICHTIGEN': {
      const d = deal(s, a);
      const r = einBefehl(s, welt, a, { typ: 'besichtigungBuchen', angebotId: d.angebotId });
      return { stand: r.stand, befehle: [r.b], zahlen: { kaufpreisCent: preisVon(s, d.angebotId) } };
    }
    case 'UNTERLAGEN_ANFORDERN': {
      const d = deal(s, a);
      const r = einBefehl(s, welt, a, { typ: 'unterlagenAnfordern', angebotId: d.angebotId });
      return { stand: r.stand, befehle: [r.b], zahlen: { kaufpreisCent: preisVon(s, d.angebotId) } };
    }
    case 'KAUFANGEBOT': {
      const d = deal(s, a);
      const preis = preisVon(s, d.angebotId);
      const r = einBefehl(s, welt, a, { typ: 'kaufangebot', dealId: d.id, preisCent: preis });
      return { stand: r.stand, befehle: [r.b], zahlen: { kaufpreisCent: preis } };
    }
    case 'KREDIT_ANFRAGEN': {
      const d = deal(s, a);
      const preis = preisVon(s, d.angebotId);
      const darlehen = cents(Math.round((preis * m.beleihungBp) / 10_000));
      const r = einBefehl(s, welt, a, {
        typ: 'kreditanfrage',
        dealId: d.id,
        bankIds: eigeneBanken(s).map((b) => b.id),
        wunsch: {
          darlehenCent: darlehen,
          zinsbindungJahre: m.zinsbindungJahre,
          anfTilgungBp: bp(m.tilgungBp),
        },
        unterlagen: [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN],
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          kaufpreisCent: preis,
          darlehenCent: darlehen,
          beleihungBp: m.beleihungBp,
          tilgungBp: m.tilgungBp,
        },
      };
    }
    case 'KREDIT_ANNEHMEN': {
      const zusagen = Object.values(s.bank.antraege)
        .filter((k) => k.status === 'BEANTWORTET' && k.entscheidung?.typ === 'ZUSAGE')
        .sort(
          (x, y) =>
            (x.entscheidung?.typ === 'ZUSAGE' ? x.entscheidung.sollzinsBp : 0) -
              (y.entscheidung?.typ === 'ZUSAGE' ? y.entscheidung.sollzinsBp : 0) || (x.id < y.id ? -1 : 1),
        );
      const k = zusagen[0];
      const ent = k?.entscheidung;
      if (k === undefined || ent === undefined || ent.typ !== 'ZUSAGE')
        throw new MusterFehler(a, 'keine Zusage einer Bank');
      const r = einBefehl(s, welt, a, { typ: 'kreditangebotAnnehmen', antragId: k.id });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          darlehenCent: ent.darlehenCent,
          sollzinsBp: ent.sollzinsBp,
          rateCent: ent.rateCent,
          zinsbindungJahre: ent.zinsbindungJahre,
        },
      };
    }
    case 'BEURKUNDEN': {
      const d = deal(s, a);
      const r = einBefehl(s, welt, a, { typ: 'beurkunden', dealId: d.id });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: { kaufpreisCent: s.deals[d.id]?.einigungCent ?? preisVon(s, d.angebotId) },
      };
    }
    case 'INSERIEREN': {
      const e = einheitLeer(s);
      if (!e || !welt) throw new MusterFehler(a, 'keine freie Einheit');
      const g = mietgrenze(s, welt, e.id);
      const miete = g.grenzeCent ?? g.vergleichsmieteCent;
      const r = einBefehl(s, welt, a, {
        typ: 'inserieren',
        einheitId: e.id,
        kaltmieteCent: miete,
        kanal: 'SELBST',
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          vergleichsmieteCent: g.vergleichsmieteCent,
          mietgrenzeCent: g.grenzeCent ?? 0,
          kaltmieteCent: miete,
        },
      };
    }
    case 'BEWERBER_PRUEFEN': {
      const b = Object.values(s.bewerber).sort((x, y) => (x.id < y.id ? -1 : 1))[0];
      if (!b) throw new MusterFehler(a, 'kein Bewerber');
      const r = einBefehl(s, welt, a, {
        typ: 'bewerberPruefen',
        bewerberId: b.id,
        pruefungen: ['GEHALT', 'SCHUFA', 'VORVERMIETER'],
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: { angabenEinkommenCent: b.sichtbar.angabenEinkommenCent },
      };
    }
    case 'MIETVERTRAG_SCHLIESSEN': {
      const e = einheitLeer(s);
      const b = Object.values(s.bewerber)
        .filter((x) => x.einheitId === e?.id)
        .sort((x, y) => (x.id < y.id ? -1 : 1))[0];
      if (!e || !b || !welt) throw new MusterFehler(a, 'kein Bewerber für die Einheit');
      const g = mietgrenze(s, welt, e.id);
      const miete = g.grenzeCent ?? g.vergleichsmieteCent;
      const objekt = s.objekte[e.objektId];
      const angebot = objekt ? s.angebote[objekt.angebotId] : undefined;
      const bk = angebot ? Math.round((angebot.wahr.hausgeldCent * pw('weg.umlagequote')) / 10_000) : 0;
      const kaution = Math.round((miete * pw('lease.kaution.max')) / 100);
      const beginn = Math.max(b.sichtbar.einzug, plusMonate(s.uhr.monat, 1)) as MonthIndex;
      const r = einBefehl(s, welt, a, {
        typ: 'mietvertragSchliessen',
        einheitId: e.id,
        bewerberId: b.id,
        kaltmieteCent: miete,
        bkVorauszahlungCent: bk,
        kautionCent: kaution,
        beginn,
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: { kaltmieteCent: miete, bkCent: bk, kautionCent: kaution, mietgrenzeCent: g.grenzeCent ?? 0 },
      };
    }
    case 'NKA_ERSTELLEN': {
      const abr = offeneAbrechnung(s);
      if (abr?.status !== 'OFFEN') throw new MusterFehler(a, 'keine offene Abrechnung');
      const r = einBefehl(s, welt, a, { typ: 'nkaErstellen', abrechnungId: abr.id, modus: 'PRUEFEN' });
      const neu = r.stand.abrechnungen[abr.id] ?? abr;
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          kostenCent: neu.kostenCent,
          umlageCent: neu.gefordertCent,
          vorauszahlungCent: neu.vorauszahlungCent,
          saldoCent: neu.gefordertCent - neu.vorauszahlungCent,
        },
      };
    }
    case 'NKA_VERSENDEN': {
      const abr = offeneAbrechnung(s);
      if (abr?.status !== 'ERSTELLT') throw new MusterFehler(a, 'keine erstellte Abrechnung');
      const r = einBefehl(s, welt, a, { typ: 'nkaVersenden', abrechnungId: abr.id });
      return { stand: r.stand, befehle: [r.b], zahlen: { fristMonate: abr.frist - s.uhr.monat } };
    }
    case 'STEUER_ABGEBEN': {
      const jahr = Object.values(s.steuer.jahre)
        .filter((j) => j.status === 'ERKLAERUNG_OFFEN')
        .sort((x, y) => x.jahr - y.jahr)[0];
      if (!jahr) throw new MusterFehler(a, 'keine offene Steuererklärung');
      const r = einBefehl(s, welt, a, { typ: 'steuererklaerungAbgeben', jahr: jahr.jahr });
      const neu = r.stand.steuer.jahre[String(jahr.jahr)] ?? jahr;
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: { summeVvCent: neu.summeVvCent, wirkungCent: neu.wirkungCent },
      };
    }
    case 'MIETERHOEHUNG_VERLANGEN': {
      const mv = laufendeVertraege(s)[0];
      if (!mv || !welt) throw new MusterFehler(a, 'kein laufender Mietvertrag');
      const p = pruefeErhoehung(s, welt, mv.id, s.uhr.monat);
      if (!p.grenzen || p.fruehesterVersand > s.uhr.monat)
        throw new MusterFehler(a, 'Erhöhung nach § 558 jetzt nicht möglich');
      const r = einBefehl(s, welt, a, {
        typ: 'mieterhoehungVormerken',
        mvId: mv.id,
        betragCent: p.grenzen.maximumCent,
        grundlage: 'VERGLEICHSMIETE_558',
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          aktuellCent: p.aktuelleMieteCent,
          vergleichsmieteCent: p.grenzen.vergleichsmieteCent,
          kappungCent: p.grenzen.kappungCent,
          neuCent: p.grenzen.maximumCent,
        },
      };
    }
    case 'GEGENANGEBOT_ANNEHMEN': {
      const kandidaten = Object.values(s.bank.antraege)
        .filter((k) => k.status === 'BEANTWORTET' && k.entscheidung?.typ === 'GEGENANGEBOT')
        .map((k) => ({ k, e: k.entscheidung as Extract<typeof k.entscheidung, { typ: 'GEGENANGEBOT' }> }))
        .sort(
          (x, y) =>
            x.e.zusaetzlichesEkCent - y.e.zusaetzlichesEkCent ||
            x.e.sollzinsBp - y.e.sollzinsBp ||
            (x.k.id < y.k.id ? -1 : 1),
        );
      const g = kandidaten[0];
      if (!g) throw new MusterFehler(a, 'kein Gegenangebot einer Bank');
      const r = einBefehl(s, welt, a, { typ: 'kreditangebotAnnehmen', antragId: g.k.id });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          darlehenCent: g.e.maxDarlehenCent,
          zusaetzlichesEkCent: g.e.zusaetzlichesEkCent,
          sollzinsBp: g.e.sollzinsBp,
          rateCent: g.e.rateCent,
        },
      };
    }
    case 'ANSCHLUSS_WAEHLEN': {
      const d = erstesDarlehen(s);
      if (!d) throw new MusterFehler(a, 'kein laufendes Darlehen');
      const u = anschlussUebersicht(s, d.id, welt);
      const v = u?.optionen.find((o) => o.option === u.robusteste);
      if (!u?.imFenster || !v) throw new MusterFehler(a, 'kein Anschluss verfügbar');
      const r = einBefehl(s, welt, a, {
        typ: 'anschlussWaehlen',
        darlehenId: d.id,
        option: v.option as 'PROLONGATION' | 'UMSCHULDUNG' | 'FORWARD',
        bindungJahre: v.bindungJahre,
      });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          rateAltCent: d.rateCent,
          rateNeuCent: v.rateNeuCent,
          zinsAltBp: d.sollzinsBp,
          zinsNeuBp: v.zinsBp,
          bindungJahre: v.bindungJahre,
        },
      };
    }
    case 'GUTACHTEN_BEAUFTRAGEN': {
      const o = Object.keys(s.objekte).sort()[0];
      if (!o) throw new MusterFehler(a, 'kein Objekt');
      const giro = s.konten.giroCent;
      const r = einBefehl(s, welt, a, { typ: 'gutachtenBeauftragen', objektId: o });
      return { stand: r.stand, befehle: [r.b], zahlen: { honorarCent: giro - r.stand.konten.giroCent } };
    }
    case 'LEBENSHALTUNG_AENDERN': {
      const basis = pw(`spieler.${s.spieler.profilId}.lebenshaltung` as ParameterId);
      const neu = cents(Math.round((basis * m.faktorBp) / 10_000));
      const r = einBefehl(s, welt, a, { typ: 'lebenshaltungAnpassen', neuCent: neu });
      return {
        stand: r.stand,
        befehle: [r.b],
        zahlen: {
          vorherCent: s.spieler.lebenshaltungMonatCent,
          lebenshaltungCent: neu,
          nettoCent: s.spieler.nettoMonatCent,
        },
      };
    }
    case 'WARTEN': {
      let x = s;
      let n = 0;
      while (!erreicht(x, m.bis, welt) && n < m.hoechstensMonate) {
        x = monatsSchritt(x, welt);
        n += 1;
      }
      if (!erreicht(x, m.bis, welt))
        throw new MusterFehler(a, `${m.bis} nach ${m.hoechstensMonate} Monaten nicht erreicht`);
      return { stand: x, befehle: [], zahlen: { monate: n } };
    }
  }
}

/**
 * Startzustand „Wohnung übernommen und leer“ (K3): der Vormieter ist ausgezogen, die Kaution ist zurückgegeben, die Einheit
 * wartet auf einen neuen Mieter. Der Vertrag bleibt als Miethistorie erhalten (`ende`).
 */
export function einheitenLeeren(s: Spielstand): Spielstand {
  const einheiten = { ...s.einheiten };
  const vertraege = { ...s.mietvertraege };
  const treuhand = { ...s.konten.treuhand };
  for (const e of Object.values(s.einheiten)) {
    if (!e.mvId) continue;
    const { mvId, ...rest } = e;
    einheiten[e.id] = { ...rest, status: 'LEER_HERRICHTUNG', seit: s.uhr.monat };
    const mv = vertraege[mvId];
    if (mv) vertraege[mvId] = { ...mv, ende: s.uhr.monat };
    delete treuhand[mvId];
  }
  return { ...s, einheiten, mietvertraege: vertraege, konten: { ...s.konten, treuhand } };
}
