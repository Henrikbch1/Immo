/**
 * Befehle der Vermietung (02 §1.4, Z8): `inserieren`, `bewerberPruefen`, `mietvertragSchliessen`. Validierung und
 * Anwendung getrennt wie bei Kauf und Bank. Die Mietpreisbremse greift nach `lease.mpb.haerte` als Fehler (BLOCK)
 * oder als Hinweis (WARNUNG; `pruefeMiete` liefert ihn der Oberfläche). Der Zufall steckt in der Prüfung (Strom
 * `TENANT`) und hängt nur von Seed, Einheit, Bewerber und Monat ab, nicht von der Reihenfolge der Befehle (INV-07).
 */

import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { naechsteNr } from '../bestand/select.ts';
import { bucheSofort } from '../buch/konto.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { vpiNiveau } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { bewerberPruefDauer, bewerberPruefKosten } from './bewerber.ts';
import { mietartGueltig, staffelStufen } from './mietart.ts';
import { schnittDerEinheit } from './schnitt.ts';
import { einheitOrNull, pruefeMiete } from './select.ts';
import {
  BEWERBER_PRUEFUNGEN,
  type Bewerber,
  type Einheit,
  type MietartWahl,
  type Mieter,
  type Mietvertrag,
} from './typen.ts';

export type VermietungsBefehl = Extract<
  Befehl,
  { typ: 'inserieren' | 'bewerberPruefen' | 'mietvertragSchliessen' }
>;

const KANAELE = ['SELBST', 'MAKLER'] as const;

function bewerberOrNull(s: Spielstand, id: string): Bewerber | undefined {
  return Object.hasOwn(s.bewerber, id) ? s.bewerber[id] : undefined;
}

function mieteFehler(s: Spielstand, welt: Welt | null, einheitId: string, miete: Cents): Fehler | null {
  if (!welt) return { code: 'WELT_FEHLT', params: {} };
  const p = pruefeMiete(s, welt, einheitId, miete);
  if (p.wirkung === 'BLOCK') {
    return {
      code: 'MIETE_UEBER_GRENZE',
      params: { einheitId, mieteCent: miete, grenzeCent: p.grenze.grenzeCent ?? 0, stand: p.grenze.stand },
    };
  }
  return null;
}

export function vermietungFehler(s: Spielstand, b: VermietungsBefehl, welt: Welt | null): Fehler | null {
  switch (b.typ) {
    case 'inserieren': {
      const e = einheitOrNull(s, b.einheitId);
      if (!e) return { code: 'EINHEIT_UNBEKANNT', params: { einheitId: b.einheitId } };
      if (e.status !== 'LEER_HERRICHTUNG' && e.status !== 'INSERIERT' && e.status !== 'AUSWAHL') {
        return { code: 'EINHEIT_STATUS', params: { einheitId: e.id, status: e.status } };
      }
      if (!Number.isSafeInteger(b.kaltmieteCent) || b.kaltmieteCent <= 0) {
        return { code: 'BETRAG_UNGUELTIG', params: { kaltmieteCent: b.kaltmieteCent } };
      }
      if (!KANAELE.includes(b.kanal)) return { code: 'KANAL_UNGUELTIG', params: { kanal: String(b.kanal) } };
      if (!mietartGueltig(b.mietart)) {
        return { code: 'STAFFEL_UNGUELTIG', params: { maxJahre: pw('lease.staffel.jahreMax') } };
      }
      return mieteFehler(s, welt, e.id, cents(b.kaltmieteCent));
    }
    case 'bewerberPruefen': {
      const bew = bewerberOrNull(s, b.bewerberId);
      if (!bew) return { code: 'BEWERBER_UNBEKANNT', params: { bewerberId: b.bewerberId } };
      if (b.pruefungen.length === 0 || new Set(b.pruefungen).size !== b.pruefungen.length) {
        return { code: 'PRUEFUNG_UNGUELTIG', params: { bewerberId: bew.id } };
      }
      let kosten = 0;
      for (const art of b.pruefungen) {
        if (!BEWERBER_PRUEFUNGEN.includes(art))
          return { code: 'PRUEFUNG_UNGUELTIG', params: { bewerberId: bew.id, art: String(art) } };
        if (bew.laufend.some((l) => l.art === art))
          return { code: 'PRUEFUNG_LAEUFT', params: { bewerberId: bew.id, art } };
        const w = bew.wissen[art];
        if (w && w.stufe !== 'ANGABE')
          return { code: 'PRUEFUNG_ERLEDIGT', params: { bewerberId: bew.id, art } };
        kosten += bewerberPruefKosten(art);
      }
      if (s.konten.giroCent < kosten) {
        return {
          code: 'GELD_FEHLT',
          params: { bewerberId: bew.id, kostenCent: kosten, kontoCent: s.konten.giroCent },
        };
      }
      return null;
    }
    case 'mietvertragSchliessen': {
      const e = einheitOrNull(s, b.einheitId);
      if (!e) return { code: 'EINHEIT_UNBEKANNT', params: { einheitId: b.einheitId } };
      if (e.status !== 'AUSWAHL')
        return { code: 'EINHEIT_STATUS', params: { einheitId: e.id, status: e.status } };
      const bew = bewerberOrNull(s, b.bewerberId);
      if (!bew || bew.einheitId !== e.id)
        return { code: 'BEWERBER_UNBEKANNT', params: { bewerberId: b.bewerberId } };
      if (
        !Number.isSafeInteger(b.kaltmieteCent) ||
        b.kaltmieteCent <= 0 ||
        !Number.isSafeInteger(b.bkVorauszahlungCent) ||
        b.bkVorauszahlungCent < 0 ||
        !Number.isSafeInteger(b.kautionCent) ||
        b.kautionCent < 0
      ) {
        return {
          code: 'BETRAG_UNGUELTIG',
          params: {
            kaltmieteCent: b.kaltmieteCent,
            bkCent: b.bkVorauszahlungCent,
            kautionCent: b.kautionCent,
          },
        };
      }
      const maxKaution = roundHalfAwayFromZero((b.kaltmieteCent * pw('lease.kaution.max')) / 100);
      if (b.kautionCent > maxKaution) {
        return { code: 'KAUTION_ZU_HOCH', params: { kautionCent: b.kautionCent, maxCent: maxKaution } };
      }
      if (b.beginn < s.uhr.monat)
        return { code: 'BEGINN_UNGUELTIG', params: { beginn: b.beginn, monat: s.uhr.monat } };
      const makler = e.inserat?.kanal === 'MAKLER' ? maklerkosten(cents(b.kaltmieteCent)) : 0;
      if (s.konten.giroCent < makler) {
        return { code: 'GELD_FEHLT', params: { kostenCent: makler, kontoCent: s.konten.giroCent } };
      }
      return mieteFehler(s, welt, e.id, cents(b.kaltmieteCent));
    }
  }
}

/** Provision des Maklers bei der Vermietung: Vielfaches der Nettokaltmiete inklusive Umsatzsteuer. */
export function maklerkosten(kaltmieteCent: Cents): Cents {
  return cents(roundHalfAwayFromZero((kaltmieteCent * pw('lease.vermarktung.makler')) / 100));
}

/**
 * Ändert sich das Inserat zulasten der Mieter (höhere Miete, andere Art der Miete), springen alle bisherigen Bewerber ab: Sie haben sich auf
 * das alte Angebot gemeldet (Z29). Sonst ließe sich eine Staffel nach der Auswahl unterschieben.
 */
export function bewerberSpringenAb(
  e: Pick<Einheit, 'inserat' | 'bewerberIds'>,
  neu: { kaltmieteCent: number; mietart?: MietartWahl | undefined },
): boolean {
  if (!e.inserat || e.bewerberIds.length === 0) return false;
  const alt = e.inserat.mietart;
  const staffel = (w: MietartWahl | undefined) => (w?.art === 'STAFFEL' ? w : undefined);
  return (
    neu.kaltmieteCent > e.inserat.kaltmieteCent ||
    alt?.art !== neu.mietart?.art ||
    staffel(alt)?.schrittCent !== staffel(neu.mietart)?.schrittCent ||
    staffel(alt)?.jahre !== staffel(neu.mietart)?.jahre
  );
}

/** Wirkung eines validierten Vermietungsbefehls. */
export function wendeVermietungBefehlAn(s: Spielstand, b: VermietungsBefehl): Spielstand {
  const monat = s.uhr.monat;
  switch (b.typ) {
    case 'inserieren': {
      const e = s.einheiten[b.einheitId] as Spielstand['einheiten'][string];
      const neueBewerber = bewerberSpringenAb(e, b);
      const status = e.status === 'LEER_HERRICHTUNG' || neueBewerber ? 'INSERIERT' : e.status;
      const schnitt = schnittDerEinheit(s, e.id);
      return {
        ...s,
        ...(neueBewerber
          ? {
              bewerber: Object.fromEntries(
                Object.entries(s.bewerber).filter(([, x]) => x.einheitId !== e.id),
              ),
            }
          : {}),
        einheiten: {
          ...s.einheiten,
          [e.id]: {
            ...e,
            ...(neueBewerber ? { bewerberIds: [] } : {}),
            status,
            seit: status === e.status ? e.seit : monat,
            inserat: {
              kaltmieteCent: cents(b.kaltmieteCent),
              kanal: b.kanal,
              ab: e.inserat?.ab ?? monat,
              ...(schnitt ? { schnittPunkte: schnitt.punkte } : {}),
              ...(b.mietart ? { mietart: b.mietart } : {}),
            },
          },
        },
      };
    }
    case 'bewerberPruefen': {
      const bew = s.bewerber[b.bewerberId] as Bewerber;
      const e = s.einheiten[bew.einheitId] as Spielstand['einheiten'][string];
      let neu = s;
      for (const art of b.pruefungen) {
        const kosten = bewerberPruefKosten(art);
        if (kosten > 0)
          neu = bucheSofort(neu, { art: 'BEWERBERPRUEFUNG', betragCent: -kosten, objektId: e.objektId });
      }
      const laufend = [
        ...bew.laufend,
        ...b.pruefungen.map((art) => ({ art, fertig: plusMonate(monat, bewerberPruefDauer(art)) })),
      ];
      return { ...neu, bewerber: { ...neu.bewerber, [bew.id]: { ...bew, laufend } } };
    }
    case 'mietvertragSchliessen': {
      const e = s.einheiten[b.einheitId] as Spielstand['einheiten'][string];
      const bew = s.bewerber[b.bewerberId] as Bewerber;
      const mietart = e.inserat?.mietart;
      const mvId = `MV${naechsteNr('MV', Object.keys(s.mietvertraege))}`;
      const mieter: Mieter = { id: bew.id, sichtbar: bew.sichtbar, latent: bew.latent };
      const vertrag: Mietvertrag = {
        id: mvId,
        einheitId: e.id,
        mieterId: mieter.id,
        art: mietart?.art ?? 'STANDARD',
        kaltmieteCent: cents(b.kaltmieteCent),
        bkVorauszahlungCent: cents(b.bkVorauszahlungCent),
        kautionCent: cents(b.kautionCent),
        beginn: b.beginn,
        unter: 'REGULAER',
        rueckstandCent: cents(0),
        ...(mietart?.art === 'STAFFEL'
          ? { staffel: staffelStufen(b.beginn, b.kaltmieteCent, mietart.schrittCent, mietart.jahre) }
          : {}),
        ...(mietart?.art === 'INDEX' ? { indexBasis: vpiNiveau(s) } : {}),
      };
      const bewerber = Object.fromEntries(Object.entries(s.bewerber).filter(([, x]) => x.einheitId !== e.id));
      // Beim Makler fällt die Provision mit dem Vertragsschluss an (Bestellerprinzip: der Eigentümer zahlt).
      const gebucht =
        e.inserat?.kanal === 'MAKLER'
          ? bucheSofort(s, {
              art: 'VERMARKTUNG',
              betragCent: -maklerkosten(cents(b.kaltmieteCent)),
              objektId: e.objektId,
              einheitId: e.id,
            })
          : s;
      const { inserat: _inserat, ...einheitOhneInserat } = e;
      void _inserat;
      // Beginnt der Vertrag im laufenden Monat, ist die Einheit sofort vermietet: A02 bucht dann schon die Miete
      // dieses Monats (B06 würde sie erst im Folgemonat aktivieren, die erste Miete ginge verloren).
      const status = b.beginn <= monat ? 'AKTIV' : 'VERTRAG';
      return {
        ...gebucht,
        bewerber,
        mieter: { ...s.mieter, [mieter.id]: mieter },
        mietvertraege: { ...s.mietvertraege, [mvId]: vertrag },
        einheiten: {
          ...s.einheiten,
          [e.id]: { ...einheitOhneInserat, status, seit: monat, bewerberIds: [], mvId },
        },
        konten: { ...gebucht.konten, treuhand: { ...s.konten.treuhand, [mvId]: b.kautionCent } },
      };
    }
  }
}
