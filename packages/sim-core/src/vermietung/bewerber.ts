/**
 * Bewerber und Prüfung (02 §2.8, Z8): deterministisch je `(seed, TENANT, einheitId, monat)`. Verdeckt bleibt
 * `latent` (Zahlungsneigung, Zahlungsfähigkeit, Quelle). Das Einkommen, das der Bewerber angibt, ist der Parteivortrag;
 * das tatsächliche liegt um die Zahlungsfähigkeit darunter. Eine Prüfung ändert `latent` nie, sie schreibt nur Wissen
 * (INV-16, INV-32).
 */
import type { Wissensstand } from '../akquise/typen.ts';
import { bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { mietartNachfrageBp } from './mietart.ts';
import { schnittNachfrageBp } from './schnitt.ts';
import type {
  Bewerber,
  BewerberLatent,
  BewerberPruefung,
  BewerberSichtbar,
  MietartWahl,
  Vermarktungskanal,
} from './typen.ts';

const EINS = 10_000;

/** Auswahllisten (DESIGN): gleichverteilt gezogen, Wiederholung gewichtet. */
const BERUFE_ARBEIT: readonly BewerberSichtbar['beruf'][] = [
  'ANGESTELLT',
  'ANGESTELLT',
  'ANGESTELLT',
  'BEAMTER',
  'RENTNER',
  'STUDENT',
];
const HAUSHALTE: readonly BewerberSichtbar['haushalt'][] = ['SINGLE', 'SINGLE', 'PAAR', 'PAAR', 'FAMILIE'];

function waehle<T>(liste: readonly T[], z: number): T {
  return liste[Math.min(liste.length - 1, Math.floor(z * liste.length))] as T;
}

function zwischen(min: number, max: number, z: number): number {
  return min + Math.floor(z * (max - min + 1));
}

/** Erwartete Bewerberzahl je Monat in Basispunkten (10 000 = ein Bewerber). */
export function erwarteteBewerberBp(args: {
  kaltmieteCent: Cents;
  vergleichsmieteCent: Cents;
  leerstandBp: number;
  kanal: Vermarktungskanal;
  /** Bewertung des Grundrisses, 0 bis 100. Fehlt sie, zählt die Wohnung als durchschnittlich. */
  schnittPunkte?: number | undefined;
  /** Staffel oder Index laut Inserat; ohne Angabe ein Standardvertrag. */
  mietart?: MietartWahl | undefined;
}): number {
  const verhaeltnis =
    args.vergleichsmieteCent > 0
      ? roundHalfAwayFromZero((args.kaltmieteCent * EINS) / args.vergleichsmieteCent)
      : EINS;
  const preis = Math.max(
    0,
    Math.min(
      pw('lease.bewerber.preis.max') * 100,
      EINS - ((verhaeltnis - EINS) * pw('lease.bewerber.preis.empfindlichkeit')) / 100,
    ),
  );
  const leerstand = roundHalfAwayFromZero(
    (EINS * EINS) / (EINS + (args.leerstandBp * pw('lease.bewerber.leerstand.daempfung')) / 100),
  );
  const kanal = args.kanal === 'MAKLER' ? pw('lease.vermarktung.makler.bewerberFaktor') : 100;
  const basis = pw('lease.bewerber.anzahl.basis') * 100;
  const roh = (((basis * preis) / EINS) * leerstand * kanal) / (EINS * 100);
  const erwartet = args.mietart
    ? (roh * (EINS + mietartNachfrageBp(args.mietart, args.kaltmieteCent))) / EINS
    : roh;
  if (args.schnittPunkte === undefined) return roundHalfAwayFromZero(erwartet);
  return roundHalfAwayFromZero((erwartet * (EINS + schnittNachfrageBp(args.schnittPunkte))) / EINS);
}

/** Anzahl neuer Bewerber: ganzer Teil sicher, Bruchteil per Wurf. */
export function bewerberAnzahl(erwartetBp: number, wurf: number): number {
  const ganz = Math.floor(erwartetBp / EINS);
  const rest = erwartetBp - ganz * EINS;
  return ganz + (wurf * EINS < rest ? 1 : 0);
}

export function latentZiehen(z: Zufall, basisK: number): BewerberLatent {
  const amt = pw('lease.bewerber.latent.quelle.amt');
  const firma = pw('lease.bewerber.latent.quelle.firma');
  const q = z.zahl(basisK) * EINS;
  const quelle: BewerberLatent['quelle'] = q < amt ? 'AMT' : q < amt + firma ? 'FIRMA' : 'ARBEIT';
  return {
    zahlungsneigungBp: bp(
      zwischen(
        pw('lease.bewerber.latent.neigung.min'),
        pw('lease.bewerber.latent.neigung.max'),
        z.zahl(basisK + 1),
      ),
    ),
    zahlungsfaehigkeitBp: bp(
      zwischen(
        pw('lease.bewerber.latent.faehigkeit.min'),
        pw('lease.bewerber.latent.faehigkeit.max'),
        z.zahl(basisK + 2),
      ),
    ),
    quelle,
  };
}

function berufFuer(quelle: BewerberLatent['quelle'], z: number): BewerberSichtbar['beruf'] {
  if (quelle === 'AMT') return 'ARBEITSSUCHEND';
  if (quelle === 'FIRMA') return 'SELBSTSTAENDIG';
  return waehle(BERUFE_ARBEIT, z);
}

/** Ein Bewerber für das Inserat. `k` ist der laufende Index im Monat (trennt die Ziehungen). */
export function bewerberErzeugen(args: {
  id: string;
  einheitId: string;
  monat: MonthIndex;
  kaltmieteCent: Cents;
  z: Zufall;
  k: number;
}): Bewerber {
  const { z } = args;
  const b = args.k * 16;
  const latent = latentZiehen(z, b);
  const ratio = zwischen(
    pw('lease.bewerber.einkommen.min'),
    pw('lease.bewerber.einkommen.max'),
    z.zahl(b + 3),
  );
  const sichtbar: BewerberSichtbar = {
    beruf: berufFuer(latent.quelle, z.zahl(b + 4)),
    haushalt: waehle(HAUSHALTE, z.zahl(b + 5)),
    angabenEinkommenCent: cents(roundHalfAwayFromZero((args.kaltmieteCent * ratio) / 100)),
    einzug: plusMonate(
      args.monat,
      zwischen(pw('lease.bewerber.einzug.min'), pw('lease.bewerber.einzug.max'), z.zahl(b + 6)),
    ),
  };
  return {
    id: args.id,
    einheitId: args.einheitId,
    eingang: args.monat,
    sichtbar,
    latent,
    wissen: anfangsWissen({ sichtbar }),
    laufend: [],
  };
}

/** Anfangswissen: nur die Einkommensangabe des Bewerbers (Parteivortrag). */
export function anfangsWissen(b: Pick<Bewerber, 'sichtbar'>): Bewerber['wissen'] {
  return { GEHALT: { stufe: 'ANGABE', quelle: 'MIETER', wert: b.sichtbar.angabenEinkommenCent } };
}

export function bewerberPruefDauer(art: BewerberPruefung): number {
  return pw(`lease.pruefung.dauer.${art}`);
}

export function bewerberPruefKosten(art: BewerberPruefung): Cents {
  return cents(pw(`lease.pruefung.kosten.${art}`));
}

/**
 * Messwert einer fertigen Prüfung: der wahre Wert mit symmetrischem Fehler der Genauigkeit des Parameters.
 * GEHALT: tatsächliches Einkommen; SCHUFA: Zahlungsfähigkeit; VORVERMIETER: Zahlungsneigung.
 */
export function pruefErgebnis(
  b: Pick<Bewerber, 'sichtbar' | 'latent'>,
  art: BewerberPruefung,
  monat: MonthIndex,
  z: Zufall,
): Wissensstand {
  const genauigkeitBp = bp(pw(`lease.pruefung.genauigkeit.${art}`));
  const fehlerBp = EINS - genauigkeitBp;
  // Wurf in [-1, 1) mal Fehlerband.
  const abw = Math.floor((z.zahl() * 2 - 1) * fehlerBp);
  const wert =
    art === 'GEHALT'
      ? roundHalfAwayFromZero(
          (((b.sichtbar.angabenEinkommenCent * b.latent.zahlungsfaehigkeitBp) / EINS) * (EINS + abw)) / EINS,
        )
      : Math.max(
          0,
          Math.min(
            EINS,
            (art === 'SCHUFA' ? b.latent.zahlungsfaehigkeitBp : b.latent.zahlungsneigungBp) + abw,
          ),
        );
  return { stufe: 'GEPRUEFT', wert, genauigkeitBp, quelle: 'UNTERLAGE', monat };
}
