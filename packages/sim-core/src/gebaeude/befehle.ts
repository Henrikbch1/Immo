/**
 * Befehle der Maßnahmen (02 §2.11, Z11): planen, Angebote einholen, beauftragen, Umlage erklären und die Notreparatur.
 * Die Befehle ändern nur Zustand und buchen sofort nur die Notreparatur; Abschläge und Abnahme laufen in `projekte.ts`.
 * Nur Bauteile im Sondereigentum (SE) kannst du selbst beauftragen; Gemeinschaftseigentum beschließt die WEG.
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { einheitenVon } from '../bestand/select.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { handwerkerNachlassBp } from '../netzwerk/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Mieterhoehung, Mietvertrag } from '../vermietung/typen.ts';
import { austauschKostenCent, bauteilVon, notreparatur } from './bauteile.ts';
import { erhaltungsanteilBp, erzeugeProjektAngebote, foerderungCent, projektId } from './massnahmen.ts';
import { gebaeudeOrNull, offenesProjekt, projekteVonObjekt, projektOrNull } from './select.ts';
import type { Bauprojekt } from './typen.ts';
import { pruefeProjektUmlage } from './umlageProjekt.ts';

const EINS = 10_000;

export type GebaeudeBefehl = Extract<
  Befehl,
  {
    typ: 'massnahmePlanen' | 'angeboteEinholen' | 'beauftragen' | 'umlageErklaeren' | 'bauteilNotreparatur';
  }
>;

function naechsteProjektId(s: Spielstand, objektId: string): string {
  return projektId(objektId, projekteVonObjekt(s, objektId).length + 1);
}

export function gebaeudeFehler(s: Spielstand, b: GebaeudeBefehl): Fehler | null {
  switch (b.typ) {
    case 'massnahmePlanen': {
      if (!Object.hasOwn(s.objekte, b.objektId))
        return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
      const g = gebaeudeOrNull(s, b.objektId);
      if (!g) return { code: 'GEBAEUDE_UNBEKANNT', params: { objektId: b.objektId } };
      if (bauteilVon(g, b.bauteil).eigentum !== 'SE')
        return { code: 'BAUTEIL_GEMEINSCHAFT', params: { bauteil: b.bauteil } };
      if (offenesProjekt(s, b.objektId, b.bauteil))
        return { code: 'PROJEKT_EXISTIERT', params: { bauteil: b.bauteil } };
      return null;
    }
    case 'angeboteEinholen':
    case 'beauftragen': {
      const p = projektOrNull(s, b.projektId);
      if (!p) return { code: 'PROJEKT_UNBEKANNT', params: { projektId: b.projektId } };
      if (b.typ === 'angeboteEinholen') {
        return p.status === 'GEPLANT' ? null : { code: 'PROJEKT_STATUS', params: { status: p.status } };
      }
      if (p.status !== 'ANGEBOTE') return { code: 'PROJEKT_STATUS', params: { status: p.status } };
      const a = p.angebote.find((x) => x.nr === b.angebotNr);
      if (!a) return { code: 'PROJEKT_ANGEBOT_UNBEKANNT', params: { angebotNr: b.angebotNr } };
      if (s.konten.giroCent < a.kostenCent)
        return { code: 'GELD_FEHLT', params: { kostenCent: a.kostenCent, kontoCent: s.konten.giroCent } };
      return null;
    }
    case 'umlageErklaeren': {
      const p = projektOrNull(s, b.projektId);
      if (!p) return { code: 'PROJEKT_UNBEKANNT', params: { projektId: b.projektId } };
      const u = pruefeProjektUmlage(s, p, b.verfahren);
      if (u.sperre) return { code: 'UMLAGE_UNZULAESSIG', params: { grund: u.sperre } };
      if (!u.ergebnis?.zulaessig)
        return { code: 'UMLAGE_UNZULAESSIG', params: { grund: u.ergebnis?.grund ?? 'KEIN_WEG' } };
      return null;
    }
    case 'bauteilNotreparatur': {
      const g = gebaeudeOrNull(s, b.objektId);
      if (!g) return { code: 'GEBAEUDE_UNBEKANNT', params: { objektId: b.objektId } };
      const bt = bauteilVon(g, b.bauteil);
      if (bt.eigentum !== 'SE') return { code: 'BAUTEIL_GEMEINSCHAFT', params: { bauteil: b.bauteil } };
      if (bt.ausgefallenSeit === undefined)
        return { code: 'BAUTEIL_NICHT_DEFEKT', params: { bauteil: b.bauteil } };
      return null;
    }
  }
}

export function wendeGebaeudeBefehlAn(s: Spielstand, b: GebaeudeBefehl): Spielstand {
  const monat = s.uhr.monat;
  switch (b.typ) {
    case 'massnahmePlanen': {
      const p: Bauprojekt = {
        id: naechsteProjektId(s, b.objektId),
        objektId: b.objektId,
        bauteil: b.bauteil,
        umfang: b.umfang,
        status: 'GEPLANT',
        angebote: [],
        kostenCent: cents(0),
        mehrkostenCent: cents(0),
        foerderungCent: cents(0),
        dauerMonate: 0,
        bezahltCent: cents(0),
        erstelltMonat: monat,
        erhaltungsanteilBp: 0,
      };
      return { ...s, projekte: { ...s.projekte, [p.id]: p } };
    }
    case 'angeboteEinholen': {
      const p = s.projekte[b.projektId] as Bauprojekt;
      const g = gebaeudeOrNull(s, p.objektId);
      if (!g) return s;
      const regionId = s.objekte[p.objektId]?.regionId;
      const nachlassBp = regionId === undefined ? 0 : handwerkerNachlassBp(s, regionId);
      const angebote = erzeugeProjektAngebote(
        g,
        bauteilVon(g, p.bauteil),
        p.umfang,
        strom(s.meta.seed, 'BUILDING', p.id, 'angebote'),
        nachlassBp,
      );
      const neu: Bauprojekt = {
        ...p,
        status: 'ANGEBOTE',
        angebote,
        ...(nachlassBp > 0 ? { nachlassBp } : {}),
      };
      return { ...s, projekte: { ...s.projekte, [p.id]: neu } };
    }
    case 'beauftragen': {
      const p = s.projekte[b.projektId] as Bauprojekt;
      const g = gebaeudeOrNull(s, p.objektId);
      const a = p.angebote.find((x) => x.nr === b.angebotNr);
      if (!g || !a) return s;
      const vermietet = einheitenVon(s, p.objektId).some((e) => e.mvId !== undefined && e.status === 'AKTIV');
      // Eine Modernisierung in der vermieteten Wohnung kündigst du an (§ 555c, drei Monate), eine Instandsetzung nicht.
      const ankuendigen = p.umfang === 'MODERNISIERUNG' && vermietet;
      const neu: Bauprojekt = {
        ...p,
        status: ankuendigen ? 'ANGEKUENDIGT' : 'BEAUFTRAGT',
        gewaehlt: a.nr,
        kostenCent: a.kostenCent,
        dauerMonate: a.dauerMonate,
        foerderungCent: foerderungCent(p.bauteil, p.umfang, a.kostenCent),
        erhaltungsanteilBp: erhaltungsanteilBp(bauteilVon(g, p.bauteil), monat),
        beauftragtMonat: monat,
        ...(ankuendigen ? { angekuendigtMonat: monat } : {}),
      };
      return { ...s, projekte: { ...s.projekte, [p.id]: neu } };
    }
    case 'umlageErklaeren': {
      const p = s.projekte[b.projektId] as Bauprojekt;
      const u = pruefeProjektUmlage(s, p, b.verfahren);
      const mv = s.mietvertraege[u.mvId as string] as Mietvertrag;
      const erhoehung = u.ergebnis?.erhoehungCent ?? cents(0);
      const vormerkung: Mieterhoehung = {
        betragCent: cents(mv.kaltmieteCent + erhoehung),
        grundlage: 'MODERNISIERUNG_559',
        stand: 'VORGEMERKT',
        versandMonat: monat,
        wirksamAb: (monat + pw('building.umlage.wirksam')) as Mieterhoehung['wirksamAb'],
        umlage: { projektId: p.id, verfahren: b.verfahren, erhoehungCent: erhoehung },
      };
      return {
        ...s,
        mietvertraege: { ...s.mietvertraege, [mv.id]: { ...mv, vormerkung } },
        projekte: {
          ...s.projekte,
          [p.id]: { ...p, umlage: { verfahren: b.verfahren, erhoehungCent: erhoehung, monat } },
        },
      };
    }
    case 'bauteilNotreparatur': {
      const g = gebaeudeOrNull(s, b.objektId);
      if (!g) return s;
      const bt = bauteilVon(g, b.bauteil);
      const kosten = cents(
        roundHalfAwayFromZero((austauschKostenCent(g, bt) * pw('building.notreparatur.anteil')) / EINS),
      );
      const gebucht = bucheSofort(s, {
        art: 'INSTANDHALTUNG',
        betragCent: cents(-kosten),
        objektId: b.objektId,
      });
      const neu = {
        ...g,
        bauteile: g.bauteile.map((x) => (x.typ === b.bauteil ? notreparatur(x, monat) : x)),
      };
      return { ...gebucht, gebaeude: { ...gebucht.gebaeude, [b.objektId]: neu } };
    }
  }
}
