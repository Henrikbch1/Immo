/**
 * Migrationen des Spielstands (02 §1.10, ADR 0005): reine Vorwärtsfunktionen je `schemaVersion`, ohne Zufall.
 * Gleiche Eingabe ergibt immer denselben Stand; ein Stand der aktuellen Version bleibt unverändert.
 */

import { erwartetesHausgeldEigentuemer } from '../akquise/kaufprozess.ts';
import { bankenErzeugen } from '../bank/profile.ts';
import { leereEreignisse } from '../ereignisse/zustand.ts';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { makroBis } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { pw } from '../parameter/parameter.ts';
import { startwerte } from '../spieler/startprofile.ts';
import { apBudgetGrundlage, leereZeit } from '../spieler/zeitbudget.ts';
import { standardSpielerSteuer } from '../steuer/profil.ts';
import { leereSteuer } from '../steuer/typen.ts';
import { leererVerkauf } from '../verkauf/typen.ts';
import { uebernahmeAnlegen } from '../vermietung/uebernahme.ts';
import { leereVersicherung } from '../versicherung/zustand.ts';
import {
  BANK_PROFIL_VORGABE,
  HILFESTUFE_VORGABE,
  MONATSBERICHT_VORGABE,
  SCHEMA_VERSION,
  type Spieler,
  type Spielstand,
} from './spielstand.ts';

/** Schema 1 (Z5): Spielstand ohne Markt, ohne Einstellungen und ohne `meta.weltHash`. */
export type SpielstandV1 = Omit<
  Spielstand,
  | 'meta'
  | 'makro'
  | 'regionen'
  | 'angebote'
  | 'wissen'
  | 'einstellungen'
  | 'weg'
  | 'abrechnungen'
  | 'gebaeude'
  | 'projekte'
  | 'versicherung'
  | 'ereignisse'
  | 'steuer'
  | 'jahresabschluss'
  | 'verkauf'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion' | 'weltHash'> & { schemaVersion: 1 };
};

/** Schema 10 (Z16): Besichtigungen ohne Rundgang. */
export type SpielstandV10 = Omit<Spielstand, 'meta'> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 10 };
};

/** Schema 11 (ZR): Unterlagen ohne Stapel. */
export type SpielstandV11 = Omit<Spielstand, 'meta'> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 11 };
};

/** Schema 3 (Z7): ohne Einheiten, Bewerber, Mieter, Mietverträge, Treuhand, Monatsbericht-Einstellungen und Review. */
export type SpielstandV3 = Omit<
  Spielstand,
  | 'meta'
  | 'konten'
  | 'einheiten'
  | 'bewerber'
  | 'mieter'
  | 'mietvertraege'
  | 'einstellungen'
  | 'szenario'
  | 'review'
  | 'weg'
  | 'abrechnungen'
  | 'gebaeude'
  | 'projekte'
  | 'versicherung'
  | 'ereignisse'
  | 'steuer'
  | 'jahresabschluss'
  | 'verkauf'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 3 };
  konten: { giroCent: number };
  einstellungen: {
    hilfestufe: Spielstand['einstellungen']['hilfestufe'];
    bankProfil: Spielstand['einstellungen']['bankProfil'];
  };
};

/** Schema 2 (Z6): ohne Käufe, Bank, Bestand, Merkliste und Finanzdaten des Spielers. */
export type SpielstandV2 = Omit<
  SpielstandV3,
  'meta' | 'spieler' | 'deals' | 'bank' | 'darlehen' | 'objekte' | 'merkliste' | 'einstellungen'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 2 };
  spieler: Omit<Spieler, 'finanzen'>;
  einstellungen: { hilfestufe: Spielstand['einstellungen']['hilfestufe'] };
};

/** Alle Versionen, die `migriere` lesen kann (aufsteigend). */
/** Schema 4 (Z8): ohne VPI-Niveau im Makrozustand. */
export type SpielstandV4 = Omit<
  Spielstand,
  | 'meta'
  | 'weg'
  | 'abrechnungen'
  | 'gebaeude'
  | 'projekte'
  | 'versicherung'
  | 'ereignisse'
  | 'steuer'
  | 'jahresabschluss'
  | 'verkauf'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 4 };
};

/** Schema 5 (Z9): ohne WEG und Nebenkostenabrechnungen. */
export type SpielstandV5 = Omit<
  Spielstand,
  | 'meta'
  | 'weg'
  | 'abrechnungen'
  | 'gebaeude'
  | 'projekte'
  | 'versicherung'
  | 'ereignisse'
  | 'steuer'
  | 'jahresabschluss'
  | 'verkauf'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 5 };
};

/** Schema 6 (Z10): ohne Gebäudemodell, Versicherungen und Ereignisse. */
export type SpielstandV6 = Omit<
  Spielstand,
  'meta' | 'gebaeude' | 'projekte' | 'versicherung' | 'ereignisse' | 'steuer' | 'jahresabschluss' | 'verkauf'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 6 };
};

/** Schema 8 (Z12): ohne Zeitbudget und Dienstleister. */
export type SpielstandV8 = Omit<Spielstand, 'meta' | 'zeit' | 'verkauf'> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 8 };
};

/** Schema 7 (Z11): ohne Steuer, Jahresabschluss und steuerliche Annahmen des Spielers. */
export type SpielstandV7 = Omit<Spielstand, 'meta' | 'steuer' | 'jahresabschluss' | 'verkauf'> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 7 };
};

/** Schema 9 (Z13): ohne Gutachten und Verkäufe. */
export type SpielstandV9 = Omit<Spielstand, 'meta' | 'verkauf'> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 9 };
};

/** Alle ladbaren Versionen. Abgeleitet: Bis Z25 stand hier eine Liste von Hand, und Schema 10 fehlte darin. */
export const SCHEMA_VERSIONEN: readonly number[] = Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1);

/** Unbekannte oder fehlende Schema-Version; der Speicher meldet das als Ladegrund `SCHEMA`. */
export class SchemaFehler extends Error {
  readonly version: unknown;
  constructor(version: unknown) {
    super(`Unbekannte Schema-Version: ${String(version)}`);
    this.name = 'SchemaFehler';
    this.version = version;
  }
}

export function istBekannteSchemaVersion(v: unknown): v is number {
  return typeof v === 'number' && SCHEMA_VERSIONEN.includes(v);
}

/** Schema-Version eines gelesenen Stands, ohne ihn zu prüfen (`undefined`, wenn keine erkennbar ist). */
export function schemaVersionVon(roh: unknown): unknown {
  if (typeof roh !== 'object' || roh === null) return undefined;
  const meta = (roh as { meta?: unknown }).meta;
  if (typeof meta !== 'object' || meta === null) return undefined;
  return (meta as { schemaVersion?: unknown }).schemaVersion;
}

/** v1 → v2: Makro nachgerechnet vom Start bis zum aktuellen Monat (Pfad hängt nur vom Seed ab), leerer Markt (keine Regionen, Angebote, kein Wissen), Hilfestufe Standard, keine Welt. */
function v1ZuV2(alt: SpielstandV1): SpielstandV2 {
  return {
    ...alt,
    meta: { ...alt.meta, schemaVersion: 2, weltHash: null },
    makro: makroBis(alt.meta.seed, alt.meta.startMonat, alt.uhr.monat, makroParameter()),
    regionen: {},
    angebote: {},
    wissen: {},
    einstellungen: { hilfestufe: HILFESTUFE_VORGABE },
  };
}

/**
 * v2 → v3: keine Käufe, Darlehen, Objekte, Merkliste; Banken aus dem Seed (Strom `BANK`, wie `neuesSpiel`); Finanzdaten des Spielers aus den Startwerten seines Profils (LR-51), Bank-Profil Standard.
 */
function v2ZuV3(alt: SpielstandV2): SpielstandV3 {
  const w = startwerte(alt.spieler.profilId);
  return {
    ...alt,
    meta: { ...alt.meta, schemaVersion: 3 },
    spieler: {
      ...alt.spieler,
      finanzen: {
        wohnkostenMonatCent: w.wohnkostenMonatCent,
        dispoRahmenCent: w.dispoRahmenCent,
        kartenRahmenCent: w.kartenRahmenCent,
        ratenMonatCent: 0,
        schufaNegativ: false,
        ...(w.jahreSelbststaendig !== undefined ? { jahreSelbststaendig: w.jahreSelbststaendig } : {}),
      },
    },
    deals: {},
    bank: { banken: bankenErzeugen(alt.meta.seed, BANK_PROFIL_VORGABE), antraege: {} },
    darlehen: {},
    objekte: {},
    merkliste: {},
    einstellungen: { ...alt.einstellungen, bankProfil: BANK_PROFIL_VORGABE },
  };
}

/**
 * v3 → v4: jedes Objekt bekommt eine Einheit; vermietete übernehmen Mietvertrag und Kaution (Treuhand), der Mieter
 * entsteht aus dem Strom `TENANT` mit der Objekt-Id als Schlüssel. Review 12 Monate nach der Übergabe; Monatsbericht
 * „auffällig“, Reserveschwelle aus dem Parameter.
 */
/**
 * Bis Z7 fehlte in der Kauferwartung das Hausgeld (stand auf 0): mit derselben Regel wie beim Beurkunden nachrechnen.
 * Läuft in v3→v4 und noch einmal in v4→v5, weil Vorschau-Stände aus Z8 schon Schema 4 mit Hausgeld 0 tragen.
 */
function mitHausgeldErwartung(alt: SpielstandV3 | SpielstandV4): Spielstand['deals'] {
  const deals: Spielstand['deals'] = {};
  for (const id of Object.keys(alt.deals).sort()) {
    const d = alt.deals[id] as Spielstand['deals'][string];
    const erw = d.erwartung;
    const angebot = alt.angebote[d.angebotId];
    if (erw?.hausgeldNichtUmlagefCent !== 0 || !angebot) {
      deals[id] = d;
      continue;
    }
    const haus = erwartetesHausgeldEigentuemer(alt, d.angebotId, angebot);
    const cf = cents(erw.kaltmieteCent - haus - erw.zinsCent - erw.tilgungCent);
    deals[id] = { ...d, erwartung: { ...erw, hausgeldNichtUmlagefCent: haus, cfVorSteuernCent: cf } };
  }
  return deals;
}

function v3ZuV4(alt: SpielstandV3): SpielstandV4 {
  const einheiten: Spielstand['einheiten'] = {};
  const mieter: Spielstand['mieter'] = {};
  const mietvertraege: Spielstand['mietvertraege'] = {};
  const treuhand: Record<string, number> = {};
  const review: Spielstand['review'] = {};
  let mvNr = 0;
  for (const id of Object.keys(alt.objekte).sort()) {
    const objekt = alt.objekte[id] as Spielstand['objekte'][string];
    const angebot = alt.angebote[objekt.angebotId];
    // Das Angebot eines Kaufs wird nie entfernt (angebote/engine `behalten`); fehlt es, ist der Stand beschädigt.
    if (!angebot) throw new Error(`Objekt ${id}: Angebot ${objekt.angebotId} fehlt, Einheit nicht ableitbar`);
    const u = uebernahmeAnlegen({
      seed: alt.meta.seed,
      objekt,
      angebot,
      mvNr: mvNr + 1,
      ohneAngebot: true,
    });
    einheiten[u.einheit.id] = u.einheit;
    if (u.mieter && u.vertrag) {
      mvNr += 1;
      mieter[u.mieter.id] = u.mieter;
      mietvertraege[u.vertrag.id] = u.vertrag;
      treuhand[u.vertrag.id] = u.treuhandCent;
    }
    // Liegt der reguläre Termin schon zurück, kommt das Review mit dem nächsten Monatswechsel (B06 meldet nur im
    // Fälligkeitsmonat).
    const regulaer = plusMonate(objekt.nlw, pw('review.nachMonaten'));
    review[id] = {
      faellig: regulaer > alt.uhr.monat ? regulaer : plusMonate(alt.uhr.monat, 1),
      gesehen: false,
    };
  }
  return {
    ...alt,
    meta: { ...alt.meta, schemaVersion: 4 },
    deals: mitHausgeldErwartung(alt),
    konten: { ...alt.konten, treuhand },
    einheiten,
    bewerber: {},
    mieter,
    mietvertraege,
    einstellungen: {
      ...alt.einstellungen,
      monatsbericht: MONATSBERICHT_VORGABE,
      reserveSchwelleCent: pw('spieler.reserveSchwelle.standard'),
    },
    review,
  };
}

/**
 * v4 → v5 (Z9): der Makrozustand bekommt das VPI-Niveau (Indexmieten, § 557b), die Kauferwartung das Hausgeld. Der Makropfad hängt nur vom Seed ab;
 * das Niveau wird deshalb vom Start bis zum Monat des Stands nachgerechnet, wie in einem neu gespielten Spiel.
 */
function v4ZuV5(alt: SpielstandV4): SpielstandV5 {
  const makro =
    alt.makro && alt.makro.vpiIdx === undefined
      ? {
          ...alt.makro,
          vpiIdx:
            makroBis(alt.meta.seed, alt.meta.startMonat, alt.uhr.monat, makroParameter()).vpiIdx ??
            makroParameter().start.vpiIdx,
        }
      : alt.makro;
  return { ...alt, meta: { ...alt.meta, schemaVersion: 5 }, makro, deals: mitHausgeldErwartung(alt) };
}

/** v5 → v6 (Z10): leere WEG und Abrechnungen; die WEG eines Objekts entsteht beim ersten Hausgeld deterministisch aus dem Seed. */
function v5ZuV6(alt: SpielstandV5): SpielstandV6 {
  return { ...alt, meta: { ...alt.meta, schemaVersion: 6 }, weg: {}, abrechnungen: {} };
}

/** v6 → v7 (Z11): leeres Gebäudemodell, Versicherungen und Ereignisse; Gebäude entstehen beim nächsten Monatsübergang aus dem Seed. */
function v6ZuV7(alt: SpielstandV6): SpielstandV7 {
  return {
    ...alt,
    meta: { ...alt.meta, schemaVersion: 7 },
    gebaeude: {},
    projekte: {},
    versicherung: leereVersicherung(),
    ereignisse: leereEreignisse(),
  };
}

/**
 * v7 → v8 (Z12): leere Steuer und Jahresabschlüsse, Variante A mit dem Standard-Grenzsteuersatz und dein Jahresnetto als
 * übriges Einkommen. Steuerjahre entstehen erst mit dem nächsten Jahreswechsel; die Vermögensstände früherer Jahre fehlen
 * (der Jahresbericht rechnet dann vom Startkapital).
 */
function v7ZuV8(alt: SpielstandV7): SpielstandV8 {
  return {
    ...alt,
    meta: { ...alt.meta, schemaVersion: 8 },
    spieler: { ...alt.spieler, steuer: standardSpielerSteuer(alt.spieler.nettoMonatCent) },
    steuer: leereSteuer(),
    jahresabschluss: {},
  };
}

/** v8 → v9 (Z13): volles AP-Budget für den laufenden Monat, keine Dienstleister. */
function v8ZuV9(alt: SpielstandV8): SpielstandV9 {
  return {
    ...alt,
    meta: { ...alt.meta, schemaVersion: 9 },
    zeit: leereZeit(apBudgetGrundlage(alt)),
  };
}

/** v9 → v10 (Z16): keine Gutachten, keine Verkaufsvorgänge. */
function v9ZuV10(alt: SpielstandV9): SpielstandV10 {
  return { ...alt, meta: { ...alt.meta, schemaVersion: 10 }, verkauf: leererVerkauf() };
}

/**
 * v10 → v11 (ZR): nur die Version. Eine laufende Besichtigung öffnet im Monat `fertig` einen Termin wie jede neue; eine fertige behält
 * ihr altes Ergebnis und hat keinen Rundgang.
 */
function v10ZuV11(alt: SpielstandV10): SpielstandV11 {
  return { ...alt, meta: { ...alt.meta, schemaVersion: 11 } };
}

/**
 * v11 → v12 (Z25): nur die Version. Laufende Anforderungen legen im Monat `fertig` einen Stapel hin wie jede neue; fertige behalten ihr altes
 * Ergebnis und haben keinen Stapel.
 */
function v11ZuV12(alt: SpielstandV11): Spielstand {
  return { ...alt, meta: { ...alt.meta, schemaVersion: 12 } };
}

/** Schritte in Reihenfolge: Eintrag n hebt Schema n + 1 auf n + 2. Jeder Schritt kennt nur seine eigene Vorversion. */
const SCHRITTE = [
  v1ZuV2,
  v2ZuV3,
  v3ZuV4,
  v4ZuV5,
  v5ZuV6,
  v6ZuV7,
  v7ZuV8,
  v8ZuV9,
  v9ZuV10,
  v10ZuV11,
  v11ZuV12,
] as unknown as readonly ((alt: unknown) => unknown)[];

/** Hebt einen gelesenen Spielstand auf `SCHEMA_VERSION`. Wirft `SchemaFehler` bei unbekannter Version. */
export function migriere(roh: unknown): Spielstand {
  const version = schemaVersionVon(roh);
  if (!istBekannteSchemaVersion(version)) throw new SchemaFehler(version);
  return SCHRITTE.slice(version - 1).reduce((stand, schritt) => schritt(stand), roh) as Spielstand;
}
