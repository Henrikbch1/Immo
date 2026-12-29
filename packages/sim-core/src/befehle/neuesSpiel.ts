/**
 * Neues Spiel (02 §1.10 `newGame`, 01 §5): Startprofil auflösen, Startkapital buchen, Begrüßung in den Posteingang.
 * Der Seed kommt von außen (kein Zufall und kein crypto im Kern).
 */

import { angeboteVorlauf } from '../angebote/logik.ts';
import { bankenErzeugen } from '../bank/profile.ts';
import type { BankProfilId } from '../bank/typen.ts';
import { erbeAnlegen } from '../bestand/erbe.ts';
import { leereEreignisse } from '../ereignisse/zustand.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { vpiNiveau } from '../makro/select.ts';
import type { MakroZustand } from '../makro/typen.ts';
import { pw, RULES_VERSION } from '../parameter/parameter.ts';
import { startMonat } from '../parameter/spielstart.ts';
import { regionenStart } from '../region/logik.ts';
import { regionParameter } from '../region/parameter.ts';
import {
  BANK_PROFIL_VORGABE,
  HILFESTUFE_VORGABE,
  type Hilfestufe,
  MONATSBERICHT_VORGABE,
  type Nachricht,
  pruefeSpielSeed,
  SCHEMA_VERSION,
  type Spielstand,
} from '../speichern/spielstand.ts';
import { neuesLeben } from '../spieler/leben.ts';
import {
  erwachseneVon,
  type Haushalt,
  STARTPROFILE,
  type StartprofilId,
  startwerte,
} from '../spieler/startprofile.ts';
import { leereZeit } from '../spieler/zeitbudget.ts';
import { standardSpielerSteuer } from '../steuer/profil.ts';
import { leereSteuer } from '../steuer/typen.ts';
import { leererVerkauf } from '../verkauf/typen.ts';
import { leereVersicherung } from '../versicherung/zustand.ts';
import type { Welt } from '../welt/typen.ts';
import { nachrichtenId } from '../zeit/monat.ts';
import { lebenshaltungObergrenzeFuerNetto } from './befehle.ts';

export interface EigeneAngaben {
  nettoMonatCent: number;
  lebenshaltungMonatCent: number;
  eigenkapitalCent: number;
  /** Referenzregion (`@immo/data` `referenzregionen`, z. B. 'R13'). Maßgeblich für die Region. */
  regionId: string;
  /** ARS des ersten Gebiets der Referenzregion, wie dort definiert (siehe `Spieler.regionArs`). */
  regionArs: string;
  regionName: string;
  haushalt: Haushalt;
}

export interface NeuesSpielEingabe {
  profilId: StartprofilId;
  /** Hexadezimal, z. B. 128 Bit aus der App. */
  seed: string;
  /** Nur für S6 („Mein echtes Profil“). */
  eigeneAngaben?: EigeneAngaben;
  /** Statische Regionaldaten; gespeichert wird nur ihr Hash (`meta.weltHash`). */
  welt?: Welt;
  hilfestufe?: Hilfestufe;
  bankProfil?: BankProfilId;
  /** Z29: Gehalt und Lebenshaltung entwickeln sich, Lebensereignisse kommen vor. Ohne Angabe bleibt beides gleich. */
  leben?: boolean;
  /** Z19: Startmonat eines historischen Szenarios; ohne Angabe der Spielstart (Nov. 2026). */
  startMonat?: MonthIndex;
  /** Z19: Makrozustand im Startmonat (aus dem Replay); ohne Angabe der Startzustand des Modells. */
  makro?: MakroZustand;
}

function pruefeAngaben(a: EigeneAngaben): void {
  cents(a.nettoMonatCent);
  cents(a.lebenshaltungMonatCent);
  cents(a.eigenkapitalCent);
  if (a.nettoMonatCent <= 0) throw new RangeError('Netto muss größer als 0 sein');
  if (a.lebenshaltungMonatCent <= 0) throw new RangeError('Lebenshaltung muss größer als 0 sein');
  if (a.eigenkapitalCent < 0) throw new RangeError('Eigenkapital darf nicht negativ sein');
  const max = lebenshaltungObergrenzeFuerNetto(a.nettoMonatCent);
  if (a.lebenshaltungMonatCent > max) {
    throw new RangeError(`Lebenshaltung ${a.lebenshaltungMonatCent} über der Obergrenze ${max} (Cent)`);
  }
  if (!a.regionId || !a.regionArs) throw new RangeError('Region fehlt');
}

export function neuesSpiel(eingabe: NeuesSpielEingabe): Spielstand {
  const { profilId, eigeneAngaben } = eingabe;
  pruefeSpielSeed(eingabe.seed);
  const seed = eingabe.seed.toLowerCase();
  const makro = eingabe.makro ?? makroStart(makroParameter());
  if (eigeneAngaben && !STARTPROFILE[profilId].eigeneAngaben) {
    throw new RangeError(`Eigene Angaben sind nur für S6 vorgesehen, nicht für ${profilId}`);
  }
  if (eigeneAngaben) pruefeAngaben(eigeneAngaben);

  const w = startwerte(profilId);
  const haushalt = eigeneAngaben?.haushalt ?? w.haushalt;
  const eigenkapitalCent = eigeneAngaben?.eigenkapitalCent ?? w.eigenkapitalCent;
  const monat = eingabe.startMonat ?? startMonat();
  const bankProfil = eingabe.bankProfil ?? BANK_PROFIL_VORGABE;

  const posteingang: Record<string, Nachricht> = {};
  const willkommen = nachrichtenId('WILLKOMMEN', monat);
  posteingang[willkommen] = {
    id: willkommen,
    code: 'WILLKOMMEN',
    monat,
    params: { profilId },
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  };

  // Regionen starten auf dem nationalen Startindex, sonst springt der erste Regionsschritt.
  const regionen = eingabe.welt
    ? regionenStart(eingabe.welt, regionParameter(), makro.preisIdxNat, makro.mietIdxNat)
    : {};
  // Anfangsbestand über denselben Generator wie Schritt B07 (Vorlauf bis zum Startmonat), damit der Markt nicht leer ist.
  const angebote = eingabe.welt
    ? angeboteVorlauf(eingabe.welt, regionen, (name, ...k) => strom(seed, name, ...k), monat)
    : {};
  // S5: die geerbte Wohnung steht von Anfang an im Bestand. Ohne Welt (nur Kern-Tests) gibt es keine Wohnung.
  const statisch = eingabe.welt?.regionen.find((r) => r.id === w.regionId);
  const region = regionen[w.regionId];
  const erbe =
    w.geerbteEtw && statisch && region ? erbeAnlegen({ seed, statisch, region, monat }) : undefined;
  if (erbe) {
    angebote[erbe.angebot.id] = erbe.angebot;
    const id = nachrichtenId('ERBE_ETW', monat);
    posteingang[id] = {
      id,
      code: 'ERBE_ETW',
      monat,
      params: {
        objektId: erbe.objekt.id,
        regionName: w.regionName,
        seit: erbe.objekt.erbe?.anschaffung ?? 0,
      },
      gelesen: false,
      stoppt: false,
      status: 'INFO',
    };
  }
  const { mieter, vertrag } = erbe?.uebernahme ?? {};

  return {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      rulesVersion: RULES_VERSION,
      seed,
      profilId,
      modus: 'FREI',
      startMonat: monat,
      weltHash: eingabe.welt?.hash ?? null,
      ...(eingabe.welt?.fassung !== undefined ? { weltFassung: eingabe.welt.fassung } : {}),
    },
    uhr: { monat, befehlNr: 0 },
    spieler: {
      profilId,
      haushalt,
      erwachsene: erwachseneVon(haushalt),
      beschaeftigung: w.beschaeftigung,
      nettoMonatCent: eigeneAngaben?.nettoMonatCent ?? w.nettoMonatCent,
      nettoSchwankungBp: w.nettoSchwankungBp,
      lebenshaltungMonatCent: eigeneAngaben?.lebenshaltungMonatCent ?? w.lebenshaltungMonatCent,
      lebenshaltungGeschaetzt: eigeneAngaben === undefined,
      regionId: eigeneAngaben?.regionId ?? w.regionId,
      regionArs: eigeneAngaben?.regionArs ?? w.regionArs,
      regionName: eigeneAngaben?.regionName ?? w.regionName,
      alter: w.alter,
      steuer: standardSpielerSteuer(eigeneAngaben?.nettoMonatCent ?? w.nettoMonatCent),
      finanzen: {
        wohnkostenMonatCent: w.wohnkostenMonatCent,
        dispoRahmenCent: w.dispoRahmenCent,
        kartenRahmenCent: w.kartenRahmenCent,
        ratenMonatCent: 0,
        schufaNegativ: false,
        ...(w.jahreSelbststaendig !== undefined ? { jahreSelbststaendig: w.jahreSelbststaendig } : {}),
      },
      ...(eingabe.leben ? { leben: neuesLeben(monat, vpiNiveau({ makro })) } : {}),
    },
    konten: {
      giroCent: eigenkapitalCent,
      treuhand: vertrag && erbe ? { [vertrag.id]: erbe.uebernahme.treuhandCent } : {},
    },
    journal: [{ monat, art: 'START', betragCent: eigenkapitalCent, saldoNachCent: eigenkapitalCent }],
    posteingang,
    historie: [],
    befehlslog: [],
    makro,
    regionen,
    angebote,
    wissen: {},
    deals: {},
    bank: { banken: bankenErzeugen(seed, bankProfil), antraege: {} },
    darlehen: {},
    objekte: erbe ? { [erbe.objekt.id]: erbe.objekt } : {},
    einheiten: erbe ? { [erbe.uebernahme.einheit.id]: erbe.uebernahme.einheit } : {},
    bewerber: {},
    mieter: mieter ? { [mieter.id]: mieter } : {},
    mietvertraege: vertrag ? { [vertrag.id]: vertrag } : {},
    weg: erbe ? { [erbe.weg.id]: erbe.weg } : {},
    abrechnungen: {},
    gebaeude: erbe ? { [erbe.objekt.id]: erbe.gebaeude } : {},
    projekte: {},
    versicherung: leereVersicherung(),
    ereignisse: leereEreignisse(),
    steuer: leereSteuer(),
    zeit: leereZeit(
      w.beschaeftigung === 'SELBSTAENDIG'
        ? pw('player.ap.budget.SELBSTAENDIG')
        : pw('player.ap.budget.ANGESTELLT'),
    ),
    jahresabschluss: {},
    verkauf: leererVerkauf(),
    merkliste: {},
    einstellungen: {
      hilfestufe: eingabe.hilfestufe ?? HILFESTUFE_VORGABE,
      bankProfil,
      monatsbericht: MONATSBERICHT_VORGABE,
      reserveSchwelleCent: pw('spieler.reserveSchwelle.standard'),
    },
    review: {},
  };
}
