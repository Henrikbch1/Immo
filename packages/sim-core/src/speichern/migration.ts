/**
 * Migrationen des Spielstands (02 §1.10, ADR 0005): reine Vorwärtsfunktionen je `schemaVersion`, ohne Zufall.
 * Gleiche Eingabe ergibt immer denselben Stand; ein Stand der aktuellen Version bleibt unverändert.
 */
import { bankenErzeugen } from '../bank/profile.ts';
import { makroBis } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { startwerte } from '../spieler/startprofile.ts';
import {
  BANK_PROFIL_VORGABE,
  HILFESTUFE_VORGABE,
  SCHEMA_VERSION,
  type Spieler,
  type Spielstand,
} from './spielstand.ts';

/** Schema 1 (Z5): Spielstand ohne Markt, ohne Einstellungen und ohne `meta.weltHash`. */
export type SpielstandV1 = Omit<
  Spielstand,
  'meta' | 'makro' | 'regionen' | 'angebote' | 'wissen' | 'einstellungen'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion' | 'weltHash'> & { schemaVersion: 1 };
};

/** Schema 2 (Z6): ohne Käufe, Bank, Bestand, Merkliste und Finanzdaten des Spielers. */
export type SpielstandV2 = Omit<
  Spielstand,
  'meta' | 'spieler' | 'deals' | 'bank' | 'darlehen' | 'objekte' | 'merkliste' | 'einstellungen'
> & {
  meta: Omit<Spielstand['meta'], 'schemaVersion'> & { schemaVersion: 2 };
  spieler: Omit<Spieler, 'finanzen'>;
  einstellungen: { hilfestufe: Spielstand['einstellungen']['hilfestufe'] };
};

/** Alle Versionen, die `migriere` lesen kann (aufsteigend). */
export const SCHEMA_VERSIONEN: readonly number[] = [1, 2, SCHEMA_VERSION];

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
function v2ZuV3(alt: SpielstandV2): Spielstand {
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

/** Hebt einen gelesenen Spielstand auf `SCHEMA_VERSION`. Wirft `SchemaFehler` bei unbekannter Version. */
export function migriere(roh: unknown): Spielstand {
  const version = schemaVersionVon(roh);
  if (version === SCHEMA_VERSION) return roh as Spielstand;
  if (version === 2) return v2ZuV3(roh as SpielstandV2);
  if (version === 1) return v2ZuV3(v1ZuV2(roh as SpielstandV1));
  throw new SchemaFehler(version);
}
