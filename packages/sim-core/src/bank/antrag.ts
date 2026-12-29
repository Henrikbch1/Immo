/**
 * Befehle der Bank (02 §1.4, Z7 T5): Kreditanfrage an mehrere Banken, Unterlagen nachreichen, Angebot annehmen oder
 * ablehnen. Hier stehen Validierung, Anwendung, der Antragsbau (`antragEingabe`) und die Sicht auf ein Darlehen. Die
 * Entscheidung trifft `pruefe.ts` im Pipeline-Schritt A07 (`engine.ts`).
 */

import { dealSchritt, istEnde, naechsterStatus } from '../akquise/deal.ts';
import { BUNDESLAND, knkFuer } from '../akquise/kaufprozess.ts';
import type { Deal } from '../akquise/typen.ts';
import { maklerSatzKaeufer } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import { OBJEKT_UNTERLAGEN, PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { berechneDarlehen } from '../kalkulation/darlehen.ts';
import { grestParameter } from '../kalkulation/kalkulation.ts';
import { bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { wahrheitBelegt } from '../maengel/select.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { gueltigeBestaetigungen } from './bestaetigung.ts';
import { bestandAusHauptbuch, personVon, zugesagtOffen } from './bestand.ts';
import { basiszins } from './konditionen.ts';
import { vermittlerBanken } from './profile.ts';
import type { AntragEingabe, Darlehen, Entscheidung, Kreditantrag, UnterlagenId, Wunsch } from './typen.ts';

export const BANK_BEFEHLE = [
  'kreditanfrage',
  'unterlagenNachreichen',
  'kreditangebotAnnehmen',
  'kreditangebotAblehnen',
] as const;
export type BankBefehlTyp = (typeof BANK_BEFEHLE)[number];
export type BankBefehl = Extract<Befehl, { typ: BankBefehlTyp }>;

const ALLE_UNTERLAGEN: readonly string[] = [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN];
const BINDUNGEN = [5, 10, 15, 20];
const EINS = 10_000;

export function antragNachrichtId(antragId: string, n: number): string {
  return `BANK_ANTWORT-${antragId}-${n}`;
}

function antragZu(s: Pick<Spielstand, 'bank'>, id: string): Kreditantrag | undefined {
  return Object.hasOwn(s.bank.antraege, id) ? s.bank.antraege[id] : undefined;
}

/** Der Preis, über den die Bank rechnet: vereinbarter Preis, sonst dein letztes Gebot, sonst der Angebotspreis. */
export function kaufpreisFuerBank(d: Deal, a: Angebot): Cents {
  return d.einigungCent ?? d.gebote.at(-1)?.preisCent ?? a.preisCent;
}

/**
 * Antrag aus dem Spielstand (02 §2.6): Objektwerte stammen aus dem wahren Wertkern (INV-17) und der wahren Ist-Miete
 * laut Nachweis, Personenwerte aus dem Spieler. Null ohne Welt (kein Wertkern, kein Bundesland).
 */
export function antragEingabe(
  s: Spielstand,
  dealId: string,
  wunsch: Wunsch,
  unterlagen: readonly UnterlagenId[],
  welt: Welt | null,
  /**
   * Objektwerte, die du kennst: ohne Angabe rechnet die Bank mit der Wahrheit (INV-17). Die Anfrage-Seite zeigt
   * vor der Bankantwort nur, was du weißt, und gibt hier Marktwert (Annahme), bekannte Miete und Hausgeld mit.
   */
  bekannt?: Partial<AntragEingabe['objekt']>,
): AntragEingabe | null {
  const d = s.deals[dealId] as Deal;
  const a = s.angebote[d.angebotId] as Angebot;
  const statisch = welt?.regionen.find((r) => r.id === a.regionId);
  const region = s.regionen[a.regionId];
  if (!statisch || !region) return null;
  const preis = kaufpreisFuerBank(d, a);
  const knk = knkFuer(a, preis, welt, s.uhr.monat);
  if (!knk) return null;
  const land = BUNDESLAND[statisch.land];
  // Historischer Satz nur, wo er vom aktuellen abweicht: die Bank rechnet dann dieselben Nebenkosten wie der Kauf.
  const historischerSatz = grestParameter(land, s.uhr.monat) !== grestParameter(land);
  return {
    objekt: {
      kaufpreisCent: preis,
      // Die Bank besichtigt nicht: Sie zieht nur ab, was belegt ist (ZF).
      marktwertCent: wertKern(
        statisch,
        region,
        wahrheitBelegt(a.wahr, s.wissen[a.id]?.befunde),
        bewertungParameter(),
      ),
      bundesland: land,
      ...(historischerSatz ? { grestMonat: s.uhr.monat } : {}),
      nkmIstMonatCent: a.wahr.istMieteCent,
      kalteBkMonatCent: cents(roundHalfAwayFromZero((a.wahr.hausgeldCent * pw('weg.umlagequote')) / EINS)),
      mietvertragVorhanden: unterlagen.includes('MIETVERTRAG'),
      maklerSatzBp: maklerSatzKaeufer(a),
      ...bekannt,
    },
    darlehenWunschCent: wunsch.darlehenCent,
    zinsbindungJahre: wunsch.zinsbindungJahre,
    anfTilgungBp: wunsch.anfTilgungBp,
    ekEinsatzCent: cents(Math.max(0, preis + knk.summe.wert - wunsch.darlehenCent)),
    person: personVon(s),
    liquideCent: cents(s.konten.giroCent),
    bestand: bestandAusHauptbuch(s, welt),
    zugesagtCent: zugesagtOffen(s, dealId),
    unterlagen: [...unterlagen],
  };
}

/** Offener Antrag zu diesem Kauf bei dieser Bank: Eine zweite Anfrage geht erst, wenn er entschieden ist. */
export function offenerAntrag(
  s: Pick<Spielstand, 'bank'>,
  dealId: string,
  bankId: string,
): Kreditantrag | undefined {
  return Object.values(s.bank.antraege).find(
    (x) =>
      x.dealId === dealId && x.bankId === bankId && (x.status === 'LAEUFT' || x.status === 'BEANTWORTET'),
  );
}

function unbekannteUnterlagen(u: readonly string[]): string[] {
  return u.filter((x) => !ALLE_UNTERLAGEN.includes(x));
}

export function bankFehler(s: Spielstand, b: BankBefehl, welt: Welt | null): Fehler | null {
  if (b.typ === 'kreditanfrage') {
    const d = Object.hasOwn(s.deals, b.dealId) ? s.deals[b.dealId] : undefined;
    if (!d) return { code: 'DEAL_UNBEKANNT', params: { dealId: b.dealId } };
    if (istEnde(d.status)) return { code: 'DEAL_BEENDET', params: { dealId: d.id, status: d.status } };
    if (d.unter === 'BEZAHLT') return { code: 'BEREITS_BEURKUNDET', params: { dealId: d.id } };
    if ((b.bankIds.length === 0 && !b.viaVermittler) || new Set(b.bankIds).size !== b.bankIds.length)
      return { code: 'BANK_UNBEKANNT', params: { bankIds: b.bankIds.join(',') } };
    for (const id of b.bankIds) {
      if (!Object.hasOwn(s.bank.banken, id) || s.bank.banken[id]?.ueber === 'VERMITTLER')
        return { code: 'BANK_UNBEKANNT', params: { bankId: id } };
      const offen = offenerAntrag(s, d.id, id);
      if (offen) return { code: 'ANTRAG_EXISTIERT', params: { antragId: offen.id, bankId: id } };
    }
    if (b.viaVermittler) {
      const ids = Object.keys(vermittlerBanken(s.meta.seed, s.einstellungen.bankProfil));
      const offen = ids.map((id) => offenerAntrag(s, d.id, id)).find((x) => x !== undefined);
      if (offen) return { code: 'ANTRAG_EXISTIERT', params: { antragId: offen.id, bankId: offen.bankId } };
    }
    const w = b.wunsch;
    if (
      !Number.isSafeInteger(w.darlehenCent) ||
      w.darlehenCent <= 0 ||
      !BINDUNGEN.includes(w.zinsbindungJahre) ||
      !Number.isSafeInteger(w.anfTilgungBp) ||
      w.anfTilgungBp <= 0
    )
      return { code: 'WUNSCH_UNGUELTIG', params: {} };
    const falsch = unbekannteUnterlagen(b.unterlagen);
    if (falsch.length > 0) return { code: 'UNTERLAGEN_UNBEKANNT', params: { unterlagen: falsch.join(',') } };
    if (!s.makro || !antragEingabe(s, d.id, w, b.unterlagen, welt)) return { code: 'WELT_FEHLT', params: {} };
    return null;
  }
  const k = antragZu(s, b.antragId);
  if (!k) return { code: 'ANTRAG_UNBEKANNT', params: { antragId: b.antragId } };
  if (b.typ === 'unterlagenNachreichen') {
    if (k.status !== 'BEANTWORTET' || k.entscheidung?.typ !== 'RUECKFRAGE')
      return { code: 'KEINE_RUECKFRAGE', params: { antragId: k.id } };
    const falsch = unbekannteUnterlagen(b.unterlagen);
    if (falsch.length > 0) return { code: 'UNTERLAGEN_UNBEKANNT', params: { unterlagen: falsch.join(',') } };
    return null;
  }
  const e = k.entscheidung;
  const istAngebot = e?.typ === 'ZUSAGE' || e?.typ === 'GEGENANGEBOT';
  // Ablehnen geht immer, solange die Antwort noch offen im Posteingang liegt: So hängt kein Angebot fest, auch wenn
  // der Kauf inzwischen beendet oder bezahlt ist.
  if (b.typ === 'kreditangebotAblehnen') {
    if (istAngebot && (k.status === 'BEANTWORTET' || antwortOffen(s, k.id))) return null;
    return { code: 'KEIN_ANGEBOT', params: { antragId: k.id } };
  }
  if (k.status !== 'BEANTWORTET' || !istAngebot) return { code: 'KEIN_ANGEBOT', params: { antragId: k.id } };
  if (s.uhr.monat > e.gueltigBis) return { code: 'FRIST_ABGELAUFEN', params: { antragId: k.id } };
  const d = s.deals[k.dealId] as Deal;
  if (istEnde(d.status)) return { code: 'DEAL_BEENDET', params: { dealId: d.id, status: d.status } };
  if (
    d.unter === 'BEZAHLT' ||
    (d.termine.kaufpreisFaellig !== undefined && d.termine.kaufpreisFaellig < s.uhr.monat)
  )
    return { code: 'KAUFPREIS_BEZAHLT', params: { dealId: d.id } };
  if (b.typ === 'kreditangebotAnnehmen' && d.darlehenId !== undefined)
    return { code: 'ZUSAGE_VORHANDEN', params: { dealId: d.id, darlehenId: d.darlehenId } };
  return null;
}

function antwortOffen(s: Spielstand, antragId: string): boolean {
  return Object.keys(s.posteingang).some(
    (id) => id.startsWith(`BANK_ANTWORT-${antragId}-`) && (s.posteingang[id] as Nachricht).status === 'OFFEN',
  );
}

function nachrichtMit(s: Spielstand, id: string, status: Nachricht['status'], gewaehlt?: string): Spielstand {
  const n: Nachricht | undefined = Object.hasOwn(s.posteingang, id) ? s.posteingang[id] : undefined;
  if (n?.status !== 'OFFEN') return s;
  const neu: Nachricht = { ...n, gelesen: true, status, stoppt: false, ...(gewaehlt ? { gewaehlt } : {}) };
  return { ...s, posteingang: { ...s.posteingang, [id]: neu } };
}

/**
 * Nach der Annahme eines Angebots halten die Angebote anderer Banken zum selben Kauf „Weiter“ nicht mehr an. Sie bleiben
 * offen bis „gültig bis“ und verfallen dann von selbst (AK-S17-5).
 */
function andereAngeboteOhneStopp(s: Spielstand, k: Kreditantrag): Spielstand {
  const andere = Object.values(s.bank.antraege)
    .filter((x) => x.dealId === k.dealId && x.id !== k.id)
    .map((x) => `BANK_ANTWORT-${x.id}-`);
  if (andere.length === 0) return s;
  let post = s.posteingang;
  for (const id of Object.keys(s.posteingang).sort()) {
    const n = s.posteingang[id] as Nachricht;
    if (n.status === 'OFFEN' && n.stoppt && andere.some((p) => id.startsWith(p))) {
      if (post === s.posteingang) post = { ...post };
      post[id] = { ...n, stoppt: false };
    }
  }
  return post === s.posteingang ? s : { ...s, posteingang: post };
}

/** Nachricht eines Antrags (die jüngste Antwort) als entschieden oder verfallen markieren. */
function antwortAbschliessen(
  s: Spielstand,
  k: Kreditantrag,
  status: Nachricht['status'],
  gewaehlt?: string,
): Spielstand {
  let x = s;
  for (const id of Object.keys(s.posteingang)) {
    if (id.startsWith(`BANK_ANTWORT-${k.id}-`) || id.startsWith(`BANK_RUECKFRAGE-${k.id}-`))
      x = nachrichtMit(x, id, status, gewaehlt);
  }
  return x;
}

export function wendeBankBefehlAn(s: Spielstand, b: BankBefehl, welt: Welt | null): Spielstand {
  const monat = s.uhr.monat;
  switch (b.typ) {
    case 'kreditanfrage': {
      let d = s.deals[b.dealId] as Deal;
      const eingabe = antragEingabe(s, d.id, b.wunsch, b.unterlagen, welt) as AntragEingabe;
      const basis = basiszins(aktuellerBauzins(s), b.wunsch.zinsbindungJahre);
      const antraege = { ...s.bank.antraege };
      const ids: string[] = [];
      // Der Vermittler bringt seine Banken mit (Z24). Sie bleiben danach im Spiel: Dein Darlehen kann bei einer davon liegen.
      const vermittelt = b.viaVermittler ? vermittlerBanken(s.meta.seed, s.einstellungen.bankProfil) : {};
      const banken = b.viaVermittler ? { ...s.bank.banken, ...vermittelt } : s.bank.banken;
      const bestaetigt = new Set(gueltigeBestaetigungen(s, welt).map((x) => x.bankId));
      for (const bankId of [...b.bankIds, ...Object.keys(vermittelt).sort()]) {
        const bank = banken[bankId];
        if (!bank) throw new RangeError(`Bank unbekannt: ${bankId}`);
        const id = `K${Object.keys(antraege).length + 1}`;
        const [min, max] = bank.werte.bearbeitungMonate;
        // Mit gültiger Bestätigung kennt die Bank deine Unterlagen schon und antwortet in der kürzesten Zeit (Z24).
        const dauer = bestaetigt.has(bankId) ? min : strom(s.meta.seed, 'BANK', id, 'dauer').ganz(min, max);
        antraege[id] = {
          id,
          dealId: d.id,
          bankId,
          gestellt: monat,
          eingabe,
          basiszinsBp: basis,
          antwortMonat: plusMonate(monat, dauer),
          ...(bank.ueber ? { ueber: bank.ueber } : {}),
          status: 'LAEUFT',
        };
        ids.push(id);
      }
      d = { ...d, antragIds: [...d.antragIds, ...ids] };
      if (naechsterStatus(d.status, 'ANTRAG') !== null) d = dealSchritt(d, 'ANTRAG');
      return { ...s, bank: { ...s.bank, banken, antraege }, deals: { ...s.deals, [d.id]: d } };
    }
    case 'unterlagenNachreichen': {
      const k = antragZu(s, b.antragId) as Kreditantrag;
      const unterlagen = [...new Set([...k.eingabe.unterlagen, ...(b.unterlagen as UnterlagenId[])])].sort();
      const { entscheidung: _alt, ...rest } = k;
      const neu: Kreditantrag = {
        ...rest,
        eingabe: { ...k.eingabe, unterlagen },
        antwortMonat: plusMonate(monat, pw('bank.rueckfrage.verzugMonate')),
        status: 'LAEUFT',
      };
      return antwortAbschliessen(
        { ...s, bank: { ...s.bank, antraege: { ...s.bank.antraege, [k.id]: neu } } },
        k,
        'ENTSCHIEDEN',
        'ok',
      );
    }
    case 'kreditangebotAblehnen': {
      const k = antragZu(s, b.antragId) as Kreditantrag;
      const neu: Kreditantrag = k.status === 'BEANTWORTET' ? { ...k, status: 'ABGELEHNT' } : k;
      return antwortAbschliessen(
        { ...s, bank: { ...s.bank, antraege: { ...s.bank.antraege, [k.id]: neu } } },
        k,
        'ENTSCHIEDEN',
        'ablehnen',
      );
    }
    case 'kreditangebotAnnehmen': {
      const k = antragZu(s, b.antragId) as Kreditantrag;
      const e = k.entscheidung as Extract<Entscheidung, { typ: 'ZUSAGE' | 'GEGENANGEBOT' }>;
      const ursprung = e.typ === 'ZUSAGE' ? e.darlehenCent : e.maxDarlehenCent;
      const id = `L${Object.keys(s.darlehen).length + 1}`;
      const darlehen: Darlehen = {
        id,
        bankId: k.bankId,
        dealId: k.dealId,
        objektId: '',
        ursprungCent: ursprung,
        restschuldCent: ursprung,
        sollzinsBp: e.sollzinsBp,
        anfTilgungBp: k.eingabe.anfTilgungBp,
        rateCent: e.rateCent,
        bindungEnde: plusMonate(monat, k.eingabe.zinsbindungJahre * 12),
        status: 'ZUGESAGT',
      };
      const d = s.deals[k.dealId] as Deal;
      const neu: Kreditantrag = { ...k, status: 'ANGENOMMEN' };
      return antwortAbschliessen(
        {
          ...andereAngeboteOhneStopp(s, k),
          bank: { ...s.bank, antraege: { ...s.bank.antraege, [k.id]: neu } },
          darlehen: { ...s.darlehen, [id]: darlehen },
          deals: { ...s.deals, [d.id]: { ...d, darlehenId: id } },
        },
        k,
        'ENTSCHIEDEN',
        'annehmen',
      );
    }
  }
}

export interface DarlehenSicht {
  id: string;
  bankId: string;
  dealId: string;
  objektId: string;
  status: Darlehen['status'];
  ursprungCent: Cents;
  restschuldCent: Cents;
  sollzinsBp: number;
  anfTilgungBp: number;
  rateCent: Cents;
  zinsbindungJahre: number;
  bindungEnde: MonthIndex;
  /** Restschuld am Ende der Zinsbindung bei unveränderten Bedingungen (Tilgungsplan ab Ursprung). */
  restschuldEndeBindungCent: Cents;
  /** Zins und Tilgung der nächsten Rate. */
  naechsteRate: { zinsCent: Cents; tilgungCent: Cents };
}

export function darlehenSicht(s: Pick<Spielstand, 'darlehen' | 'bank'>, id: string): DarlehenSicht {
  if (!Object.hasOwn(s.darlehen, id)) throw new RangeError(`Darlehen unbekannt: ${id}`);
  const d = s.darlehen[id] as Darlehen;
  const antrag = Object.values(s.bank.antraege).find(
    (k) => k.dealId === d.dealId && k.bankId === d.bankId && k.status === 'ANGENOMMEN',
  );
  const jahre = antrag?.eingabe.zinsbindungJahre ?? 10;
  const plan = berechneDarlehen({
    betrag: d.ursprungCent,
    sollzins: bp(d.sollzinsBp),
    anfangstilgung: bp(d.anfTilgungBp),
    zinsbindungJahre: jahre,
  });
  const zins = cents(roundHalfAwayFromZero((d.restschuldCent * d.sollzinsBp) / 120_000));
  return {
    id: d.id,
    bankId: d.bankId,
    dealId: d.dealId,
    objektId: d.objektId,
    status: d.status,
    ursprungCent: d.ursprungCent,
    restschuldCent: d.restschuldCent,
    sollzinsBp: d.sollzinsBp,
    anfTilgungBp: d.anfTilgungBp,
    rateCent: d.rateCent,
    zinsbindungJahre: jahre,
    bindungEnde: d.bindungEnde,
    restschuldEndeBindungCent: plan.restschuldEndeZinsbindung,
    naechsteRate: {
      zinsCent: zins,
      tilgungCent: cents(Math.min(Math.max(d.rateCent - zins, 0), d.restschuldCent)),
    },
  };
}
