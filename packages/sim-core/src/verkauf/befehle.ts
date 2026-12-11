/**
 * Befehle des Verkaufs (02 §2.16, Z16): Verkauf starten, Preis ändern, Kaufgebot annehmen, Verkauf abbrechen. Annehmen ist
 * die einzige unumkehrbare Entscheidung (Gegenreaktion des Käufers, INV-06). Die Vorschau (`erloesWasserfall`) liest nur und
 * ist hash-neutral (INV-08). Der Fortgang liegt in `engine.ts` (A08).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { aktiverVorgang } from './select.ts';
import type { Verkaufsvorgang } from './typen.ts';
import { erloesWasserfall } from './wasserfall.ts';

export type VerkaufsBefehl = Extract<
  Befehl,
  { typ: 'verkaufStarten' | 'preisAendern' | 'angebotAnnehmen' | 'verkaufAbbrechen' }
>;

function vorgangOrNull(s: Spielstand, id: string): Verkaufsvorgang | undefined {
  return Object.hasOwn(s.verkauf.vorgaenge, id) ? s.verkauf.vorgaenge[id] : undefined;
}

export function verkaufsFehler(s: Spielstand, b: VerkaufsBefehl): Fehler | null {
  if (b.typ === 'verkaufStarten') {
    if (!Object.hasOwn(s.objekte, b.objektId))
      return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
    if (b.kanal !== 'MAKLER' && b.kanal !== 'PRIVAT')
      return { code: 'VERKAUF_KANAL', params: { kanal: String(b.kanal) } };
    if (!Number.isInteger(b.listenpreisCent) || b.listenpreisCent <= 0)
      return { code: 'BETRAG_UNGUELTIG', params: {} };
    if (b.mindestpreisCent !== undefined && (!Number.isInteger(b.mindestpreisCent) || b.mindestpreisCent < 0))
      return { code: 'BETRAG_UNGUELTIG', params: {} };
    const aktiv = aktiverVorgang(s, b.objektId);
    if (aktiv) return { code: 'VERKAUF_LAEUFT', params: { objektId: b.objektId, vorgangId: aktiv.id } };
    if (b.kanal === 'PRIVAT' && s.konten.giroCent < pw('sale.kosten.inserat'))
      return { code: 'GELD_FEHLT', params: { fehltCent: pw('sale.kosten.inserat') - s.konten.giroCent } };
    return null;
  }
  const v = vorgangOrNull(s, b.vorgangId);
  if (!v) return { code: 'VERKAUF_UNBEKANNT', params: { vorgangId: b.vorgangId } };
  switch (b.typ) {
    case 'preisAendern':
      if (v.status !== 'VORBEREITUNG' && v.status !== 'VERMARKTUNG')
        return { code: 'VERKAUF_PHASE', params: { vorgangId: v.id, status: v.status } };
      if (!Number.isInteger(b.listenpreisCent) || b.listenpreisCent <= 0)
        return { code: 'BETRAG_UNGUELTIG', params: {} };
      return null;
    case 'angebotAnnehmen': {
      if (v.status !== 'VERMARKTUNG')
        return { code: 'VERKAUF_PHASE', params: { vorgangId: v.id, status: v.status } };
      const g = v.gebote.find((x) => x.id === b.geboteId);
      if (g?.status !== 'OFFEN') return { code: 'GEBOT_UNBEKANNT', params: { geboteId: b.geboteId } };
      const beurkundung = plusMonate(s.uhr.monat, pw('sale.beurkundung.monate'));
      const w = erloesWasserfall(
        s,
        v.objektId,
        g.preisCent,
        plusMonate(beurkundung, pw('sale.vollzug.monate')),
        v.kanal,
        { inseratCent: v.kostenCent, beurkundung },
      );
      if (w && w.unterdeckungCent > s.konten.giroCent)
        return { code: 'GELD_FEHLT', params: { fehltCent: w.unterdeckungCent - s.konten.giroCent } };
      return null;
    }
    case 'verkaufAbbrechen':
      if (v.status === 'VOLLZOGEN' || v.status === 'ABGEBROCHEN' || v.status === 'BEURKUNDET')
        return { code: 'VERKAUF_PHASE', params: { vorgangId: v.id, status: v.status } };
      return null;
  }
}

function naechsteVorgangsId(s: Spielstand): string {
  return `V${Object.keys(s.verkauf.vorgaenge).length + 1}`;
}

export function wendeVerkaufsBefehlAn(s: Spielstand, b: VerkaufsBefehl): Spielstand {
  const monat = s.uhr.monat;
  if (b.typ === 'verkaufStarten') {
    const id = naechsteVorgangsId(s);
    let neu = s;
    let kosten = 0;
    if (b.kanal === 'PRIVAT') {
      kosten = pw('sale.kosten.inserat');
      neu = bucheSofort(neu, {
        art: 'VERKAUF_MAKLER',
        betragCent: -cents(kosten),
        objektId: b.objektId,
        // Ursache ist der Vorgang: Σ Buchungen des Vorgangs = Netto des Wasserfalls (mit Inserat).
        ursache: { typ: 'BEFEHL', id },
      });
    }
    const v: Verkaufsvorgang = {
      id,
      objektId: b.objektId,
      kanal: b.kanal,
      listenpreisCent: cents(b.listenpreisCent),
      ...(b.mindestpreisCent !== undefined ? { mindestpreisCent: cents(b.mindestpreisCent) } : {}),
      status: 'VORBEREITUNG',
      beginn: plusMonate(monat, pw('sale.vorbereitung.monate')),
      gebote: [],
      kostenCent: cents(kosten),
      preisaenderungen: 0,
    };
    return { ...neu, verkauf: { ...neu.verkauf, vorgaenge: { ...neu.verkauf.vorgaenge, [id]: v } } };
  }
  const v = vorgangOrNull(s, b.vorgangId);
  if (!v) return s;
  let neu: Verkaufsvorgang = v;
  switch (b.typ) {
    case 'preisAendern':
      neu = { ...v, listenpreisCent: cents(b.listenpreisCent), preisaenderungen: v.preisaenderungen + 1 };
      break;
    case 'angebotAnnehmen': {
      const g = v.gebote.find((x) => x.id === b.geboteId);
      if (!g) return s;
      const beurkundet = plusMonate(monat, pw('sale.beurkundung.monate'));
      neu = {
        ...v,
        status: 'VERHANDLUNG',
        gebote: v.gebote.map((x) =>
          x.id === g.id
            ? { ...x, status: 'ANGENOMMEN' }
            : x.status === 'OFFEN'
              ? { ...x, status: 'ABGELEHNT' }
              : x,
        ),
        angenommen: { geboteId: g.id, preisCent: g.preisCent, monat },
        beurkundet,
        vollzugMonat: plusMonate(beurkundet, pw('sale.vollzug.monate')),
      };
      break;
    }
    case 'verkaufAbbrechen':
      neu = {
        ...v,
        status: 'ABGEBROCHEN',
        gebote: v.gebote.map((x) => (x.status === 'OFFEN' ? { ...x, status: 'ZURUECKGEZOGEN' } : x)),
        abbruch: { monat, grund: 'SPIELER' },
      };
      break;
  }
  return { ...s, verkauf: { ...s.verkauf, vorgaenge: { ...s.verkauf.vorgaenge, [v.id]: neu } } };
}
