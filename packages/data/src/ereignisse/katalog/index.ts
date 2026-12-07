/** Rohe Katalogdateien; jede Datei ist ein Array von Einträgen einer Kategorie (Schema siehe `../schema.ts`). */
import betrieb from './betrieb.json' with { type: 'json' };
import gebaeude from './gebaeude.json' with { type: 'json' };
import markt from './markt.json' with { type: 'json' };
import person from './person.json' with { type: 'json' };
import steuer from './steuer.json' with { type: 'json' };
import vermietung from './vermietung.json' with { type: 'json' };
import versicherung from './versicherung.json' with { type: 'json' };
import weg from './weg.json' with { type: 'json' };

export const KATALOG_DATEIEN: readonly unknown[] = [
  betrieb,
  gebaeude,
  markt,
  person,
  steuer,
  vermietung,
  versicherung,
  weg,
];
