/**
 * Musterlösung (01 §11, Z18 T3 und T7): ein Befehlsskript aus wenigen Aktionen, die der Kern gegen den Spielstand auflöst
 * (welches Angebot, welche Miete, welche Bank). Die Zahlen für die Erklärschritte stammen aus dem Kern, nicht aus Text.
 * Das Skript läuft durch dieselben Befehle wie ein Spieler (`validieren`, `anwenden`, `monatsSchritt`); ein Replay-Test
 * beweist, dass es die Lernziele des Kapitels erreicht. Es ist keine Empfehlung, sondern ein Beispiel „unter diesen Annahmen“.
 */
import { aktiveAngebotIds } from '../angebote/select.ts';
import { anwenden, type Befehl, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { OBJEKT_UNTERLAGEN, PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { mietgrenze } from '../vermietung/select.ts';
import type { Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';

export type WarteZiel =
  | 'KREDITANTWORT'
  | 'NOTARTERMIN'
  | 'UEBERGABE'
  | 'BEWERBER'
  | 'PRUEFUNG'
  | 'MIETBEGINN';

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
function erreicht(s: Spielstand, ziel: WarteZiel): boolean {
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
  }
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
        bankIds: Object.keys(s.bank.banken).sort(),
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
    case 'WARTEN': {
      let x = s;
      let n = 0;
      while (!erreicht(x, m.bis) && n < m.hoechstensMonate) {
        x = monatsSchritt(x, welt);
        n += 1;
      }
      if (!erreicht(x, m.bis))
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
