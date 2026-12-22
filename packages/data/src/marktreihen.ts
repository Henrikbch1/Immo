/**
 * Marktreihen für die historischen Szenarien (Z19 T1, 05 §5): Bauzins, Verbraucherpreise, Bestandsmieten und
 * Häuserpreisindex, geholt mit `tools/zeitreihen-bundesbank.mjs` von der Zeitreihen-Datenbank der Deutschen Bundesbank.
 * Werte sind ganzzahlig: Zinsen in Basispunkten, Indizes mal 100. Jede Reihe trägt Quelle, Stand, Lizenz und Status.
 */
import bauzins10 from '../zeitreihen/bauzins10.json' with { type: 'json' };
import miete from '../zeitreihen/miete.json' with { type: 'json' };
import preis from '../zeitreihen/preis.json' with { type: 'json' };
import vpi from '../zeitreihen/vpi.json' with { type: 'json' };
import type { MarktReihe, MarktReiheId } from './marktreihenPruefung.ts';

/** Alle Reihen des Datenpakets. Das Schema (`marktreihenPruefung.ts`) prüfen die Tests, nicht jeder Start (P-03). Fehlt eine Datei, fehlt die Reihe (Leerzustand der Szenarien). */
export const MARKTREIHEN: Readonly<Record<MarktReiheId, MarktReihe>> = {
  bauzins10: bauzins10 as unknown as MarktReihe,
  vpi: vpi as unknown as MarktReihe,
  miete: miete as unknown as MarktReihe,
  preis: preis as unknown as MarktReihe,
};

/** Datenstand der Reihen: das älteste `stand` aller Reihen (ISO-Datum). */
export function marktreihenStand(
  reihen: Partial<Record<MarktReiheId, MarktReihe>> = MARKTREIHEN,
): string | null {
  const staende = Object.values(reihen).map((r) => r.quelle.stand);
  return staende.sort()[0] ?? null;
}
