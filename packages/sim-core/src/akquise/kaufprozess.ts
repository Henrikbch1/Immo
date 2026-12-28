/**
 * Kaufprozess (02 §2.4): Validierung und Anwendung der Kaufbefehle sowie die Pipeline-Schritte A07 (Verkäuferantwort,
 * Fristen, Wegfall des Angebots, Kaufnebenkosten und Kaufpreis) und B06 (Notarentwurf, Terminfrist, Nutzen-Lasten-
 * Wechsel). Der Automat selbst steht in `deal.ts`, die Reaktion des Verkäufers in `verkaeufer.ts`.
 *
 * Zeitachse (Befehle gelten im Monat m vor dem Monatsabschluss, Teil A läuft für m, Teil B für m+1):
 * Gebot in m, Antwort in A07(m), Nachricht in m+1. Einigung in m, Notarentwurf `acq.dauer.notar` später (B06),
 * danach `acq.frist.beurkundung` Monate Zeit für den Termin. Beurkunden in m: Kaufnebenkosten in m + `knkNachBeurkundung`,
 * Kaufpreis in m + 1 bis 2 Monate (A07), Nutzen-Lasten-Wechsel immer am Monatsersten danach (B06, Objekt entsteht).
 */

import type { Draft } from 'immer';
import { maklerSatzKaeufer } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { Befehl, BefehlDaten, Fehler } from '../befehle/befehle.ts';
import { naechsteNr } from '../bestand/select.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import { KNK_ARTEN } from '../buch/arten.ts';
import { papierZu } from '../dokumente/rueckblick.ts';
import { type Kaufnebenkosten, kaufnebenkosten } from '../kalkulation/kalkulation.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { fundNachricht, maengelBeiUebergabe } from '../maengel/logik.ts';
import { wahrheitSichtbar } from '../maengel/select.ts';
import { type Bundesland, pw } from '../parameter/parameter.ts';
import type { Nachricht, NachrichtCode, Spielstand } from '../speichern/spielstand.ts';
import { uebernahmeAnlegen, uebernahmenMfhAnlegen } from '../vermietung/uebernahme.ts';
import { hausgeldAufteilung } from '../weg/hausgeld.ts';
import type { Welt, WeltLand } from '../welt/typen.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { dealSchritt, istEnde } from './deal.ts';
import { akquiseParameter } from './parameter.ts';
import type { Deal, Gebot, KaufErwartung, PruefArt } from './typen.ts';
import {
  befundHebelCent,
  gegenangebot,
  reservationspreis,
  verkaeuferAntwort,
  wirksamerReservationspreis,
} from './verkaeufer.ts';

/** Land der Welt → Kürzel des Bundeslands in den Kaufnebenkosten. */
export const BUNDESLAND: Readonly<Record<WeltLand, Bundesland>> = {
  NDS: 'NI',
  NRW: 'NW',
  HB: 'HB',
  SH: 'SH',
  HH: 'HH',
  MV: 'MV',
  BE: 'BE',
  BB: 'BB',
  ST: 'ST',
  SN: 'SN',
  TH: 'TH',
  HE: 'HE',
  RP: 'RP',
  SL: 'SL',
  BW: 'BW',
  BY: 'BY',
};

export const DEAL_BEFEHLE = [
  'dealStarten',
  'kaufangebot',
  'gegenangebotAnnehmen',
  'beurkunden',
  'dealAbbrechen',
] as const;
export type DealBefehlTyp = (typeof DEAL_BEFEHLE)[number];
export type DealBefehl = Extract<Befehl, { typ: DealBefehlTyp }>;

export function istDealBefehl(b: Befehl | BefehlDaten): b is DealBefehl {
  return (DEAL_BEFEHLE as readonly string[]).includes(b.typ);
}

// ---------------------------------------------------------------------------------------------
// Lesen
// ---------------------------------------------------------------------------------------------

function dealZu(s: Pick<Spielstand, 'deals'>, dealId: string): Deal | undefined {
  return Object.hasOwn(s.deals, dealId) ? s.deals[dealId] : undefined;
}

/** Noch laufender Kauf zu diesem Angebot (nicht abgebrochen, verloren oder abgeschlossen). */
export function offenerDealZu(s: Pick<Spielstand, 'deals'>, angebotId: string): Deal | undefined {
  return Object.keys(s.deals)
    .sort()
    .map((id) => s.deals[id] as Deal)
    .find((d) => d.angebotId === angebotId && !istEnde(d.status));
}

/** Gebot ohne Antwort des Verkäufers (höchstens eines, das jüngste). */
export function offenesGebot(d: Deal): Gebot | undefined {
  const g = d.gebote.at(-1);
  return g && g.antwort === undefined ? g : undefined;
}

export interface OffenesGegenangebot {
  runde: number;
  gebotCent: Cents;
  preisCent: Cents;
  /** Letzter Monat, in dem du annehmen kannst. */
  gueltigBis: MonthIndex;
}

/** Gegenangebot des Verkäufers, das du jetzt noch annehmen kannst (null: keines oder verfallen). */
export function offenesGegenangebot(d: Deal, monat: MonthIndex): OffenesGegenangebot | null {
  if (d.einigungCent !== undefined) return null;
  const g = d.gebote.at(-1);
  if (g?.antwort !== 'GEGEN' || g.gegenCent === undefined) return null;
  const gueltigBis = plusMonate(g.monat, 1 + akquiseParameter().fristGegenangebot);
  if (monat > gueltigBis) return null;
  return { runde: g.runde, gebotCent: g.preisCent, preisCent: g.gegenCent, gueltigBis };
}

export function antwortNachrichtId(dealId: string, runde: number): string {
  return `VERKAEUFER_ANTWORT-${dealId}-${runde}`;
}

/** Kaufnebenkosten zu einem Preis in der Region des Angebots (Makleranteil nur beim Kanal Makler). Null ohne Welt. */
export function knkFuer(
  a: Angebot,
  preisCent: Cents,
  welt: Welt | null,
  monat?: MonthIndex,
): Kaufnebenkosten | null {
  const region = welt?.regionen.find((r) => r.id === a.regionId);
  if (!region) return null;
  return kaufnebenkosten({
    kaufpreis: preisCent,
    bundesland: BUNDESLAND[region.land],
    ...(monat !== undefined ? { monat } : {}),
    maklerSatz: maklerSatzKaeufer(a),
  });
}

function bezahltKnk(s: Pick<Spielstand, 'journal'>, dealId: string): Cents {
  let summe = 0;
  for (const b of s.journal) if (b.dealId === dealId && KNK_ARTEN.includes(b.art)) summe -= b.betragCent;
  return cents(summe);
}

// ---------------------------------------------------------------------------------------------
// Befehle: Validierung
// ---------------------------------------------------------------------------------------------

function mitDeal(s: Spielstand, dealId: string): { d: Deal } | { fehler: Fehler } {
  const d = dealZu(s, dealId);
  if (!d) return { fehler: { code: 'DEAL_UNBEKANNT', params: { dealId } } };
  if (istEnde(d.status)) return { fehler: { code: 'DEAL_BEENDET', params: { dealId, status: d.status } } };
  return { d };
}

export function dealFehler(s: Spielstand, b: DealBefehl, welt: Welt | null): Fehler | null {
  if (b.typ === 'dealStarten') {
    const a = Object.hasOwn(s.angebote, b.angebotId) ? s.angebote[b.angebotId] : undefined;
    if (!a) return { code: 'ANGEBOT_UNBEKANNT', params: { angebotId: b.angebotId } };
    if (a.status !== 'AKTIV')
      return { code: 'ANGEBOT_NICHT_AKTIV', params: { angebotId: b.angebotId, status: a.status } };
    const offen = offenerDealZu(s, b.angebotId);
    if (offen) return { code: 'DEAL_EXISTIERT', params: { angebotId: b.angebotId, dealId: offen.id } };
    if (!welt?.regionen.some((r) => r.id === a.regionId)) return { code: 'WELT_FEHLT', params: {} };
    return null;
  }
  const geladen = mitDeal(s, b.dealId);
  if ('fehler' in geladen) return geladen.fehler;
  const d = geladen.d;
  switch (b.typ) {
    case 'kaufangebot': {
      if (d.status === 'BEURKUNDUNG') return { code: 'BEREITS_BEURKUNDET', params: { dealId: d.id } };
      if (d.einigungCent !== undefined)
        return { code: 'EINIGUNG_BESTEHT', params: { dealId: d.id, preisCent: d.einigungCent } };
      if (offenesGebot(d)) return { code: 'GEBOT_OFFEN', params: { dealId: d.id } };
      if (!Number.isSafeInteger(b.preisCent) || b.preisCent <= 0)
        return { code: 'BETRAG_UNGUELTIG', params: { preisCent: b.preisCent } };
      return null;
    }
    case 'gegenangebotAnnehmen': {
      const letzte = d.gebote.at(-1);
      if (d.einigungCent !== undefined || letzte?.antwort !== 'GEGEN')
        return { code: 'KEIN_GEGENANGEBOT', params: { dealId: d.id } };
      const g = offenesGegenangebot(d, s.uhr.monat);
      if (!g) return { code: 'FRIST_ABGELAUFEN', params: { dealId: d.id } };
      return null;
    }
    case 'beurkunden': {
      if (d.status === 'BEURKUNDUNG') return { code: 'BEREITS_BEURKUNDET', params: { dealId: d.id } };
      if (d.einigungCent === undefined) return { code: 'KEINE_EINIGUNG', params: { dealId: d.id } };
      if (d.unter !== 'TERMIN')
        return {
          code: 'ENTWURF_FEHLT',
          params: { dealId: d.id, entwurfFertig: d.termine.entwurfFertig ?? 0 },
        };
      const a = s.angebote[d.angebotId] as Angebot;
      const knk = knkFuer(a, d.einigungCent, welt, s.uhr.monat);
      if (!knk) return { code: 'WELT_FEHLT', params: {} };
      if (s.konten.giroCent < knk.summe.wert) {
        return {
          code: 'GELD_FEHLT',
          params: { dealId: d.id, art: 'KNK', kostenCent: knk.summe.wert, kontoCent: s.konten.giroCent },
        };
      }
      return null;
    }
    case 'dealAbbrechen': {
      if (d.status === 'BEURKUNDUNG') return { code: 'BEREITS_BEURKUNDET', params: { dealId: d.id } };
      return null;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Befehle: Anwendung (Voraussetzung: `dealFehler` ist null)
// ---------------------------------------------------------------------------------------------

function mitDealGesetzt(s: Spielstand, d: Deal): Spielstand {
  return { ...s, deals: { ...s.deals, [d.id]: d } };
}

function antwortVerfallen(s: Spielstand, d: Deal): Spielstand {
  const id = antwortNachrichtId(d.id, d.gebote.length);
  const n: Nachricht | undefined = Object.hasOwn(s.posteingang, id) ? s.posteingang[id] : undefined;
  if (n?.status !== 'OFFEN') return s;
  return { ...s, posteingang: { ...s.posteingang, [id]: { ...n, status: 'VERFALLEN', stoppt: false } } };
}

function naechsteDealId(s: Spielstand): string {
  return `D${Object.keys(s.deals).length + 1}`;
}

function startStatus(s: Spielstand, angebotId: string): Deal['status'] {
  const w = s.wissen[angebotId];
  const gemacht = (art: PruefArt) =>
    w?.erledigt.some((e) => e.art === art && e.ergebnis === 'FERTIG') ?? false;
  if (gemacht('UNTERLAGEN') || gemacht('GUTACHTER')) return 'DETAILPRUEFUNG';
  if (gemacht('BESICHTIGUNG')) return 'BESICHTIGUNG';
  return 'SICHTUNG';
}

export function wendeDealBefehlAn(s: Spielstand, b: DealBefehl, welt: Welt | null): Spielstand {
  const monat = s.uhr.monat;
  const p = akquiseParameter();
  switch (b.typ) {
    case 'dealStarten': {
      const a = s.angebote[b.angebotId] as Angebot;
      const statisch = welt?.regionen.find((r) => r.id === a.regionId);
      const region = s.regionen[a.regionId];
      if (!statisch || !region) throw new RangeError(`Welt oder Region fehlt für ${a.regionId}`);
      const id = naechsteDealId(s);
      // Wie beim Angebotspreis: Der Verkäufer rechnet mit dem Zustand, den er zeigt (ZF).
      const fair = wertKern(statisch, region, wahrheitSichtbar(a.wahr), bewertungParameter());
      const u = strom(s.meta.seed, 'NEGOTIATION', id).zahl(0);
      const reservationCent = reservationspreis(
        fair,
        a.verkaeufer.motiv,
        region.phase,
        monat - a.eingestellt,
        u,
        p,
      );
      const deal: Deal = {
        id,
        angebotId: a.id,
        status: startStatus(s, a.id),
        unter: 'OFFEN',
        seit: monat,
        gebote: [],
        antragIds: [],
        termine: {},
        warnungen: [],
        verdeckt: { reservationCent },
      };
      return mitDealGesetzt(s, deal);
    }
    case 'kaufangebot': {
      const d = dealZu(s, b.dealId) as Deal;
      const alt = antwortVerfallen(s, d);
      const gebot: Gebot = { monat, runde: d.gebote.length + 1, preisCent: cents(b.preisCent) };
      const unterlagen = s.wissen[d.angebotId]?.erledigt.some(
        (e) => e.art === 'UNTERLAGEN' && e.ergebnis === 'FERTIG',
      );
      const warnungen =
        unterlagen || d.warnungen.includes('UNTERLAGEN_FEHLEN')
          ? d.warnungen
          : [...d.warnungen, 'UNTERLAGEN_FEHLEN' as const];
      const neu = dealSchritt({ ...d, gebote: [...d.gebote, gebot], warnungen }, 'GEBOT');
      return mitDealGesetzt(alt, neu);
    }
    case 'gegenangebotAnnehmen': {
      const d = dealZu(s, b.dealId) as Deal;
      const g = offenesGegenangebot(d, monat) as OffenesGegenangebot;
      const id = antwortNachrichtId(d.id, g.runde);
      const n: Nachricht | undefined = Object.hasOwn(s.posteingang, id) ? s.posteingang[id] : undefined;
      const mitNachricht: Spielstand =
        n?.status === 'OFFEN'
          ? {
              ...s,
              posteingang: {
                ...s.posteingang,
                [id]: { ...n, gelesen: true, gewaehlt: 'annehmen', status: 'ENTSCHIEDEN', stoppt: false },
              },
            }
          : s;
      return mitDealGesetzt(mitNachricht, einigen(d, g.preisCent, monat, p.dauerNotar));
    }
    case 'beurkunden': {
      const d = dealZu(s, b.dealId) as Deal;
      const a = s.angebote[d.angebotId] as Angebot;
      const faellig = plusMonate(
        monat,
        strom(s.meta.seed, 'NEGOTIATION', d.id, 'faelligkeit').ganz(
          p.dauerFaelligkeitMin,
          p.dauerFaelligkeitMax,
        ),
      );
      const hatZusage = Object.values(s.darlehen).some((x) => x.dealId === d.id);
      const warnungen =
        hatZusage || d.warnungen.includes('OHNE_ZUSAGE')
          ? d.warnungen
          : [...d.warnungen, 'OHNE_ZUSAGE' as const];
      const erwartung = erwartungBeurkundung(s, d, a, b.erwartungText);
      const neu = dealSchritt(
        {
          ...d,
          unter: 'BEURKUNDET',
          warnungen,
          erwartung,
          termine: {
            ...d.termine,
            beurkundet: monat,
            knkFaellig: plusMonate(monat, p.dauerKnkNachBeurkundung),
            kaufpreisFaellig: faellig,
            nlw: plusMonate(faellig, 1),
            grundbuch: [plusMonate(faellig, p.dauerGrundbuchMin), plusMonate(faellig, p.dauerGrundbuchMax)],
          },
        },
        'BEURKUNDEN',
      );
      return mitDealGesetzt(s, neu);
    }
    case 'dealAbbrechen': {
      const d = dealZu(s, b.dealId) as Deal;
      const neu = dealSchritt({ ...d, ende: { monat, grund: 'ABBRUCH' } }, 'ABBRUCH');
      return mitDealGesetzt(antwortVerfallen(s, d), neu);
    }
  }
}

function einigen(d: Deal, preisCent: Cents, monat: MonthIndex, notarMonate: number): Deal {
  return dealSchritt(
    {
      ...d,
      einigungCent: preisCent,
      unter: 'ENTWURF',
      termine: { ...d.termine, entwurfFertig: plusMonate(monat, notarMonate) },
    },
    'EINIGUNG',
  );
}

function belegtOderExpose(
  s: Pick<Spielstand, 'wissen'>,
  angebotId: string,
  m: 'IST_MIETE' | 'WOHNFLAECHE',
  rueck: number,
): number {
  const w = s.wissen[angebotId]?.merkmale[m];
  // Eine Angabe im Wissen ist die Mieterliste eines Hauses, von der du nur einen Teil angestrichen hast (Z25).
  return w && (w.stufe === 'GEPRUEFT' || w.stufe === 'AMTLICH' || w.stufe === 'ANGABE') ? w.wert : rueck;
}

/** Hausgeldanteil des Eigentümers je Monat (nicht umlagefähig plus Rücklage): laut Unterlage, sonst aus dem Richtwert je m². */
export function erwartetesHausgeldEigentuemer(
  s: Pick<Spielstand, 'wissen'>,
  angebotId: string,
  a: Pick<Angebot, 'expose'>,
): Cents {
  const gelesen = s.wissen[angebotId]?.hausgeld;
  if (gelesen) return gelesen.eigenCent;
  const flaecheM2x100 = belegtOderExpose(s, angebotId, 'WOHNFLAECHE', a.expose.flaecheM2x100);
  const teile = hausgeldAufteilung(
    cents(roundHalfAwayFromZero((pw('offers.hausgeld.jeM2') * flaecheM2x100) / 100)),
  );
  return cents(teile.NICHT_UMLAGEF + teile.RUECKLAGE);
}

/**
 * Erwartung zum Zeitpunkt der Beurkundung (Kauf-Review, Z8): Miete und Fläche mit bestem Wissen, Kapitaldienst der
 * Zusage. Das Exposé nennt kein Hausgeld; ohne gelesenen Wirtschaftsplan (Z25) wird der Richtwert je m² (`offers.hausgeld.jeM2`, GESCHÄTZT) erwartet, davon
 * der Teil, den der Eigentümer trägt (nicht umlagefähig plus Rücklage). Cashflow vor Steuern wie im Review:
 * Kaltmiete − nicht umlagefähiges Hausgeld − Zins − Tilgung.
 */
function erwartungBeurkundung(s: Spielstand, d: Deal, a: Angebot, text?: string): KaufErwartung {
  const miete = belegtOderExpose(s, d.angebotId, 'IST_MIETE', a.expose.istMieteCent);
  const haus = erwartetesHausgeldEigentuemer(s, d.angebotId, a);
  const dar = Object.values(s.darlehen)
    .filter((x) => x.dealId === d.id)
    .sort((x, y) => x.id.localeCompare(y.id))[0];
  const zins = dar ? Math.round((dar.ursprungCent * dar.sollzinsBp) / 120_000) : 0;
  const tilgung = dar ? Math.max(0, dar.rateCent - zins) : 0;
  return {
    kaltmieteCent: cents(miete),
    hausgeldNichtUmlagefCent: cents(haus),
    zinsCent: cents(zins),
    tilgungCent: cents(tilgung),
    cfVorSteuernCent: cents(miete - haus - zins - tilgung),
    ...(text ? { text } : {}),
  };
}

// ---------------------------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------------------------

function info(
  code: NachrichtCode,
  monat: MonthIndex,
  dealId: string,
  params: Nachricht['params'],
): Nachricht {
  return {
    id: `${code}-${dealId}-${monat}`,
    code,
    monat,
    params,
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  };
}

function setze(ctx: SchrittKontext, d: Deal): void {
  ctx.aendere((e) => {
    e.deals[d.id] = d as Draft<Deal>;
  });
}

function verloren(
  ctx: SchrittKontext,
  d: Deal,
  grund: NonNullable<Deal['ende']>['grund'],
  monat: MonthIndex,
): Deal {
  const neu = dealSchritt({ ...d, ende: { monat, grund } }, 'VERLUST');
  ctx.melde(info('DEAL_VERLOREN', monat, d.id, { dealId: d.id, angebotId: d.angebotId, grund }));
  return neu;
}

/** A07: Verkäuferantwort, Verfall des Gegenangebots, Wegfall des Angebots, Zahlungen. */
export function dealsA07(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const p = akquiseParameter();
  const naechster = plusMonate(monat, 1);
  for (const id of Object.keys(s.deals).sort()) {
    let d = s.deals[id] as Deal;
    if (istEnde(d.status)) continue;
    const a = s.angebote[d.angebotId] as Angebot;
    const vorher = d;
    if (d.status !== 'BEURKUNDUNG' && a.status !== 'AKTIV') {
      d = verloren(ctx, d, a.status === 'WEGGEKAUFT' ? 'WEGGEKAUFT' : 'ZURUECKGEZOGEN', naechster);
      setze(ctx, d);
      continue;
    }
    const g = d.status === 'BEURKUNDUNG' ? undefined : offenesGebot(d);
    if (g && g.monat <= monat) {
      const wurf = ctx.rng('NEGOTIATION', d.id, g.runde);
      // Belegte Mängel senken Forderung und Reservationspreis (ZF, 02 §2.4).
      const hebel = befundHebelCent(s.wissen[a.id]?.befunde, p);
      const preis = cents(Math.max(0, a.preisCent - hebel));
      const erste = verkaeuferAntwort(d, g, preis, wurf, p, hebel);
      const res = wirksamerReservationspreis(d, preis, hebel);
      const vorgaenger = d.gebote.slice(0, -1).findLast((x) => x.gegenCent !== undefined)?.gegenCent;
      const forderung = cents(Math.min(vorgaenger ?? preis, preis));
      const gegen = erste === 'GEGEN' ? gegenangebot(g.preisCent, forderung, res, p.rundungCent) : undefined;
      // Ein Gegenangebot, das nicht über deinem Gebot liegt, ist keins: Gebot in Höhe der letzten Forderung gilt als angenommen.
      const antwort = gegen !== undefined && gegen <= g.preisCent ? 'ANGENOMMEN' : erste;
      const gegenCent = antwort === 'GEGEN' ? gegen : undefined;
      const neuG: Gebot = { ...g, antwort, ...(gegenCent !== undefined ? { gegenCent } : {}) };
      d = { ...d, gebote: [...d.gebote.slice(0, -1), neuG] };
      const basis = { dealId: d.id, angebotId: d.angebotId, runde: g.runde, gebotCent: g.preisCent };
      let optionen = ['ok'];
      let params: Nachricht['params'] = basis;
      let frist: MonthIndex | undefined;
      if (antwort === 'ANGENOMMEN') {
        d = einigen(d, g.preisCent, naechster, p.dauerNotar);
        params = { ...basis, preisCent: g.preisCent };
      } else if (antwort === 'GEGEN' && gegenCent !== undefined) {
        frist = plusMonate(g.monat, 1 + p.fristGegenangebot);
        optionen = ['annehmen', 'ablehnen'];
        params = { ...basis, gegenCent, gueltigBis: frist };
      }
      ctx.melde({
        id: antwortNachrichtId(d.id, g.runde),
        code: 'VERKAEUFER_ANTWORT',
        monat: naechster,
        params: { ...params, antwort },
        gelesen: false,
        stoppt: true,
        optionen,
        ...(frist !== undefined ? { frist } : {}),
        status: 'OFFEN',
      });
    } else {
      const offen = offenesGegenangebot(d, monat);
      const letzte = d.gebote.at(-1);
      if (letzte?.antwort === 'GEGEN' && d.einigungCent === undefined && !offen) {
        const nid = antwortNachrichtId(d.id, letzte.runde);
        const n: Nachricht | undefined = Object.hasOwn(s.posteingang, nid) ? s.posteingang[nid] : undefined;
        if (n?.status === 'OFFEN') ctx.melde({ ...n, status: 'VERFALLEN', stoppt: false });
      }
    }
    if (d.status === 'BEURKUNDUNG') d = zahlungen(ctx, d, a, monat);
    if (d !== vorher) setze(ctx, d);
  }
}

function zahlungen(ctx: SchrittKontext, d: Deal, a: Angebot, monat: MonthIndex): Deal {
  const preis = d.einigungCent as Cents;
  if (monat === d.termine.knkFaellig) {
    const knk = knkFuer(a, preis, ctx.welt, d.termine.beurkundet ?? monat);
    if (knk) {
      for (const [art, k] of [
        ['GREST', knk.grest],
        ['NOTAR_GRUNDBUCH', knk.notarGrundbuch],
        ['MAKLER_KAUF', knk.makler],
      ] as const) {
        if (k.wert !== 0) ctx.buche({ art, betragCent: -k.wert, dealId: d.id });
      }
    }
  }
  if (monat === d.termine.kaufpreisFaellig) {
    ctx.buche({ art: 'KAUFPREIS', betragCent: -preis, dealId: d.id });
    ctx.melde(
      info('KAUFPREIS_FAELLIG', plusMonate(monat, 1), d.id, {
        dealId: d.id,
        kaufpreisCent: preis,
        nlw: d.termine.nlw ?? 0,
      }),
    );
    return { ...d, unter: 'BEZAHLT' };
  }
  return d;
}

/** B06: Notarentwurf liegt vor, Terminfrist, Nutzen-Lasten-Wechsel am Monatsersten (Objekt entsteht). */
export function dealsB06(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const p = akquiseParameter();
  let neueObjekte = 0;
  let neueVertraege = 0;
  for (const id of Object.keys(s.deals).sort()) {
    let d = s.deals[id] as Deal;
    if (istEnde(d.status)) continue;
    const vorher = d;
    if (d.unter === 'ENTWURF' && d.termine.entwurfFertig !== undefined && monat >= d.termine.entwurfFertig) {
      const terminBis = plusMonate(monat, p.fristBeurkundung);
      d = { ...d, unter: 'TERMIN', termine: { ...d.termine, terminBis } };
      ctx.melde(
        info('NOTARENTWURF', monat, d.id, { dealId: d.id, preisCent: d.einigungCent ?? 0, terminBis }),
      );
    } else if (d.unter === 'TERMIN' && d.termine.terminBis !== undefined && monat > d.termine.terminBis) {
      d = verloren(ctx, d, 'FRIST', monat);
    } else if (d.status === 'BEURKUNDUNG' && d.termine.nlw === monat) {
      const a = s.angebote[d.angebotId] as Angebot;
      const objektId = `O${naechsteNr('O', [...Object.keys(s.objekte), ...Object.keys(s.verkauf.vollzogen)]) + neueObjekte}`;
      neueObjekte++;
      const objekt = {
        id: objektId,
        dealId: d.id,
        angebotId: d.angebotId,
        regionId: a.regionId,
        ...(a.objektart === 'MFH' ? { art: 'MFH' as const } : {}),
        kaufpreisCent: d.einigungCent as Cents,
        knkCent: bezahltKnk(s, d.id),
        nlw: monat,
        maengel: maengelBeiUebergabe(a.wahr, s.wissen[a.id]?.befunde, monat),
        darlehenIds: Object.values(s.darlehen)
          .filter((x) => x.dealId === d.id)
          .map((x) => x.id)
          .sort(),
      };
      // Z8: Einheit mit Bestandsmieter, Vertrag und Kaution (Treuhand) gehen mit dem Objekt über.
      const mvNr = naechsteNr('MV', Object.keys(s.mietvertraege)) + neueVertraege;
      const uebernahmen =
        a.objektart === 'MFH'
          ? uebernahmenMfhAnlegen({ seed: s.meta.seed, objekt, angebot: a, mvNr })
          : [uebernahmeAnlegen({ seed: s.meta.seed, objekt, angebot: a, mvNr })];
      neueVertraege += uebernahmen.filter((x) => x.vertrag).length;
      ctx.aendere((e) => {
        e.objekte[objektId] = objekt as Draft<typeof objekt>;
        for (const lid of objekt.darlehenIds) {
          const l = e.darlehen[lid];
          if (l) l.objektId = objektId;
        }
        for (const u of uebernahmen) {
          e.einheiten[u.einheit.id] = u.einheit as Draft<typeof u.einheit>;
          if (u.mieter && u.vertrag) {
            e.mieter[u.mieter.id] = u.mieter as Draft<typeof u.mieter>;
            e.mietvertraege[u.vertrag.id] = u.vertrag as Draft<typeof u.vertrag>;
            e.konten.treuhand[u.vertrag.id] = u.treuhandCent;
          }
        }
        e.review[objektId] = { faellig: plusMonate(monat, pw('review.nachMonaten')), gesehen: false };
      });
      d = dealSchritt(d, 'NLW');
      ctx.melde(info('UEBERGABE', monat, d.id, { dealId: d.id, objektId, angebotId: d.angebotId }));
      // ZF: Was du bei der Schlüsselübergabe siehst und vorher nicht belegt hattest.
      for (const m of objekt.maengel)
        if (m.entdeckt?.durch === 'UEBERGABE')
          ctx.melde(
            fundNachricht(
              objekt,
              m,
              'UEBERGABE',
              s.wissen[a.id],
              monat,
              uebernahmen.some((x) => x.vertrag),
              papierZu(s.wissen[a.id], a, s.meta.seed, m.code),
            ),
          );
    }
    if (d !== vorher) setze(ctx, d);
  }
}

export const kaufprozessSchritte: Engine['schritte'] = [
  { id: 'A07', lauf: dealsA07 },
  { id: 'B06', lauf: dealsB06 },
];
