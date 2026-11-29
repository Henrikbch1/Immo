import { z } from 'zod';

export type GebietsEbene = 'land' | 'kreis' | 'gemeindeverband' | 'gemeinde';

export interface Gebiet {
  ars: string;
  name: string;
  ebene: GebietsEbene;
  /** Amtliche Bezeichnung, z. B. "Kreisfreie Stadt", "Samtgemeinde". */
  bez: string;
  parent?: string;
  einwohner: number;
  /** Katasterfläche in Hektar (Integer). */
  flaecheHa: number;
}

const EBENE_CODE: Record<string, GebietsEbene> = {
  L: 'land',
  K: 'kreis',
  V: 'gemeindeverband',
  G: 'gemeinde',
};

const zeileSchema = z.tuple([
  z.string().regex(/^\d{2,12}$/),
  z.string(),
  z.enum(['L', 'K', 'V', 'G']),
  z.string(),
  z.string().nullable(),
  z.number().int().nonnegative(),
  z.number().int().nonnegative(),
]);

export const gebieteDateiSchema = z.object({
  version: z.string(),
  stand: z.string(),
  felder: z.tuple([
    z.literal('ars'),
    z.literal('name'),
    z.literal('ebene'),
    z.literal('bez'),
    z.literal('parent'),
    z.literal('einwohner'),
    z.literal('flaecheHa'),
  ]),
  zeilen: z.array(zeileSchema),
});
export type GebieteDatei = z.infer<typeof gebieteDateiSchema>;

export interface SuchOptionen {
  ebene?: GebietsEbene;
  limit?: number;
}

export interface GebieteIndex {
  version: string;
  stand: string;
  /** Alle Gebiete, nach ARS sortiert. */
  liste: readonly Gebiet[];
  nachArs: ReadonlyMap<string, Gebiet>;
  /** Direkte Kinder (nach parent). */
  kinder(ars: string): Gebiet[];
  /** Vorfahren, Land zuerst; ohne das Gebiet selbst. */
  vorfahren(ars: string): Gebiet[];
  /** Alle Gemeinden unterhalb (Präfix der ARS); für eine Gemeinde leer. */
  gemeindenIn(ars: string): Gebiet[];
  suche(text: string, optionen?: SuchOptionen): Gebiet[];
}

/** Kleinschreibung, ä→ae, ö→oe, ü→ue, ß→ss, Satzzeichen raus, Leerraum normalisiert. */
export function suchschluessel(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Zweite Variante: Umlaute auf Grundbuchstaben (köln → koln), damit beide Schreibweisen treffen. */
function grundschluessel(text: string): string {
  return text
    .toLowerCase()
    .replace(/[äàáâ]/g, 'a')
    .replace(/[öòóô]/g, 'o')
    .replace(/[üùúû]/g, 'u')
    .replace(/ß/g, 'ss')
    .replace(/[éèê]/g, 'e')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Eintrag {
  gebiet: Gebiet;
  s1: string;
  s2: string;
}

export function parseGebiete(json: unknown): GebieteIndex {
  const datei = gebieteDateiSchema.parse(json);
  const liste: Gebiet[] = datei.zeilen.map(([ars, name, ebene, bez, parent, einwohner, flaecheHa]) => {
    const g: Gebiet = { ars, name, ebene: EBENE_CODE[ebene] as GebietsEbene, bez, einwohner, flaecheHa };
    if (parent !== null) g.parent = parent;
    return g;
  });
  liste.sort((a, b) => (a.ars < b.ars ? -1 : a.ars > b.ars ? 1 : 0));
  const nachArs = new Map(liste.map((g) => [g.ars, g]));
  const kinderMap = new Map<string, Gebiet[]>();
  for (const g of liste) {
    if (g.parent === undefined) continue;
    const l = kinderMap.get(g.parent);
    if (l) l.push(g);
    else kinderMap.set(g.parent, [g]);
  }
  const eintraege: Eintrag[] = liste.map((gebiet) => ({
    gebiet,
    s1: suchschluessel(gebiet.name),
    s2: grundschluessel(gebiet.name),
  }));

  const kinder = (ars: string): Gebiet[] => [...(kinderMap.get(ars) ?? [])];
  const vorfahren = (ars: string): Gebiet[] => {
    const kette: Gebiet[] = [];
    let p = nachArs.get(ars)?.parent;
    while (p !== undefined) {
      const g = nachArs.get(p);
      if (!g) break;
      kette.unshift(g);
      p = g.parent;
    }
    return kette;
  };
  const gemeindenIn = (ars: string): Gebiet[] => {
    const g = nachArs.get(ars);
    if (!g || g.ebene === 'gemeinde') return [];
    return liste.filter((x) => x.ebene === 'gemeinde' && x.ars.startsWith(ars));
  };
  const sucheIn = (text: string, optionen: SuchOptionen = {}): Gebiet[] => {
    const q1 = suchschluessel(text);
    const q2 = grundschluessel(text);
    if (q1 === '') return [];
    const limit = optionen.limit ?? 20;
    const treffer: { g: Gebiet; rang: number }[] = [];
    for (const e of eintraege) {
      if (optionen.ebene !== undefined && e.gebiet.ebene !== optionen.ebene) continue;
      let rang = 2;
      if (e.s1.startsWith(q1) || e.s2.startsWith(q2)) rang = 0;
      else if (e.s1.includes(q1) || e.s2.includes(q2)) rang = 1;
      if (rang < 2) treffer.push({ g: e.gebiet, rang });
    }
    treffer.sort((a, b) => a.rang - b.rang || b.g.einwohner - a.g.einwohner || (a.g.ars < b.g.ars ? -1 : 1));
    return treffer.slice(0, limit).map((t) => t.g);
  };

  return {
    version: datei.version,
    stand: datei.stand,
    liste,
    nachArs,
    kinder,
    vorfahren,
    gemeindenIn,
    suche: sucheIn,
  };
}

/** Freie Suchfunktion: `suche(index, text, optionen)`. */
export function suche(index: GebieteIndex, text: string, optionen?: SuchOptionen): Gebiet[] {
  return index.suche(text, optionen);
}
