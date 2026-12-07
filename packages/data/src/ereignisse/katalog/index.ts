/** Rohe Katalogdateien; jede Datei ist ein Array von Einträgen einer Kategorie (Schema siehe `../schema.ts`). */
import vermietung from './vermietung.json' with { type: 'json' };
import weg from './weg.json' with { type: 'json' };

export const KATALOG_DATEIEN: readonly unknown[] = [vermietung, weg];
