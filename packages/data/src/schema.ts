/**
 * Zod-Schemas fuer den Datenvertrag v1 (docs/plan/05 §3). Nur an Grenzen (Import, Build), nicht im Hot-Path.
 * Fachwerte sind Integer: Geld in Cent, Raten in Basispunkten (CLAUDE.md). Keine Floats.
 */
import { z } from 'zod';

const Id = z.string().min(1);
const IsoDatum = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'ISO-Datum JJJJ-MM-TT erwartet');
const Ganzzahl = z.number().int().refine(Number.isSafeInteger, 'Integer ausserhalb des sicheren Bereichs');

export const Sicherheit = z.enum(['A', 'B', 'C']);
export const Einheit = z.enum(['cent', 'centProQm', 'bp', 'anzahl', 'monate', 'jahre', 'qm', 'indexBp']);
export const Ebene = z.enum(['bund', 'land', 'kreis', 'gemeinde']);
/** Status-Flags fuer Parameter und Regeln (CLAUDE.md). */
export const Status = z.enum(['BELEGT', 'ABGELEITET', 'GESCHAETZT', 'DESIGN']);

export const Manifest = z.object({
  schema_version: z.literal(1),
  vault_stand: z.string().min(1),
  export_datum: IsoDatum,
  stichtag_regeln: IsoDatum,
  lizenzhinweise: z.array(z.string().min(1)),
  /** Nur gesetzt bei Test-Fixtures. Solche Pakete duerfen nie als echte Daten ausgeliefert werden. */
  testdaten: z.boolean().optional(),
});

export const Quelle = z.object({
  quelle_id: Id,
  titel: z.string().min(1),
  herausgeber: z.string().min(1),
  stufe: z.number().int().min(1).max(5),
  url: z.string().optional(),
  /** Lizenz ist Pflicht (05 §4); Pflichtvermerk z. B. fuer dl-de/by-2.0. */
  lizenz: z.string().min(1),
  veroeffentlicht: IsoDatum.optional(),
  abgerufen_am: IsoDatum,
});

export const Region = z.object({
  id: Id,
  name: z.string().min(1),
  ebene: Ebene,
  parent_id: Id.nullable(),
  land_ars: Id.optional(),
  kreistyp: z.string().min(1).optional(),
  gemeindetyp: z.string().min(1).optional(),
  degurba: z.number().int().min(1).max(3).optional(),
  einwohner: Ganzzahl.nonnegative().optional(),
  /** Flaeche in Hektar (Integer). */
  flaeche: Ganzzahl.nonnegative().optional(),
  koordinaten: z.object({ lat_mikro: Ganzzahl, lon_mikro: Ganzzahl }).optional(),
});

export const Kennzahl = z.object({
  region_id: Id,
  kennzahl: Id,
  wert: Ganzzahl,
  einheit: Einheit,
  segment: z.string().min(1).optional(),
  datentyp: z.enum(['transaktion', 'angebot', 'bestand', 'prognose']),
  stichtag: IsoDatum,
  zeitraum: z.string().min(1).optional(),
  fallzahl: Ganzzahl.nonnegative().optional(),
  quelle_id: Id,
  sicherheit: Sicherheit,
  status: z.enum(['gemessen', 'abgeleitet']),
});

export const Regel = z
  .object({
    regel_id: Id,
    thema: Id,
    geltungsbereich: z.object({ ebene: z.enum(['region', 'land', 'bund']), id: Id.optional() }),
    wert: Ganzzahl,
    einheit: Einheit,
    objektarten: z.array(Id).optional(),
    gueltig_ab: IsoDatum,
    gueltig_bis: IsoDatum.optional(),
    quelle_id: Id,
    /** Nicht im Vertrag v1 vorgesehen; fehlt es, gilt die Regel als vom Vault belegt. */
    status: Status.optional(),
  })
  .refine((r) => r.gueltig_bis === undefined || r.gueltig_bis >= r.gueltig_ab, {
    message: 'gueltig_bis liegt vor gueltig_ab',
    path: ['gueltig_bis'],
  });

const Spanne = z.object({ min: Ganzzahl, modus: Ganzzahl.optional(), max: Ganzzahl });

/** Parameter nach ParamDef (02 §1.7) mit den Build-Regeln 2 und 3 aus der Zusammenfuehrung. */
export const Parameter = z
  .object({
    id: Id,
    wert: Ganzzahl,
    einheit: Einheit,
    status: Status,
    sicherheit: Sicherheit.optional(),
    quellen: z.array(Id),
    stand: IsoDatum.optional(),
    gueltigAb: IsoDatum.optional(),
    gueltigBis: IsoDatum.optional(),
    regional: z.enum(['KEIN', 'LAND', 'KREIS', 'GEMEINDE', 'BANK', 'OBJEKT']).optional(),
    spanne: Spanne.optional(),
    herleitung: z.string().min(1).optional(),
    luecke: z.string().min(1).optional(),
    vaultZiel: z.string().min(1).optional(),
    herkunft: z.enum(['VAULT', 'SPIEL']),
  })
  .superRefine((p, ctx) => {
    const fehler = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (p.status === 'BELEGT' && p.herkunft === 'SPIEL')
      fehler('herkunft', 'BELEGT darf nicht herkunft SPIEL haben');
    if (p.status === 'ABGELEITET' && !p.herleitung) fehler('herleitung', 'ABGELEITET braucht herleitung');
    if ((p.status === 'GESCHAETZT' || p.status === 'DESIGN') && !p.spanne)
      fehler('spanne', 'spanne ist Pflicht');
    if (p.status === 'GESCHAETZT') {
      if (!p.luecke) fehler('luecke', 'GESCHAETZT braucht luecke (LR-ID)');
      if (!p.vaultZiel) fehler('vaultZiel', 'GESCHAETZT braucht vaultZiel');
    }
  });

export const Zeitreihe = z.object({
  id: Id,
  einheit: Einheit,
  quelle_id: Id,
  frequenz: z.enum(['monat', 'quartal', 'jahr']),
  punkte: z.array(z.object({ datum: IsoDatum, wert: Ganzzahl })),
});

export const GlossarEintrag = z.object({
  begriff: z.string().min(1),
  erklaerung: z.string().min(1),
  siehe: z.array(z.string()).optional(),
});

export const ManifestDatei = Manifest;
export const QuellenDatei = z.array(Quelle);
export const RegionenDatei = z.array(Region);
export const KennzahlenDatei = z.array(Kennzahl);
export const RegelnDatei = z.array(Regel);
export const ParameterDatei = z.array(Parameter);
export const GlossarDatei = z.array(GlossarEintrag);

export type Manifest = z.infer<typeof Manifest>;
export type Quelle = z.infer<typeof Quelle>;
export type Region = z.infer<typeof Region>;
export type Kennzahl = z.infer<typeof Kennzahl>;
export type Regel = z.infer<typeof Regel>;
export type Parameter = z.infer<typeof Parameter>;
export type Zeitreihe = z.infer<typeof Zeitreihe>;
export type GlossarEintrag = z.infer<typeof GlossarEintrag>;
export type StatusFlag = z.infer<typeof Status>;
