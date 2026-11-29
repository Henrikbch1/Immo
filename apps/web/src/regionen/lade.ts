/** Lädt die Gebietsdaten (Z4): erst `geo/index.json`, dann Gebietsliste und Karte der Version parallel. */
import {
  type GebietCollection,
  type GebieteIndex,
  kreiseUndLaender,
  parseGebiete,
  parseKarte,
} from '@immo/geo';

export interface RegionenDaten {
  version: string;
  gebiete: GebieteIndex;
  laender: GebietCollection;
  kreise: GebietCollection;
}

export type RegionenLadeErgebnis =
  | { art: 'ok'; daten: RegionenDaten }
  | { art: 'leer' }
  | { art: 'fehler'; meldung: string };

/** Abruf-Funktion, injizierbar für Tests (Standard: fetch). */
export type Abruf = (url: string) => Promise<Pick<Response, 'ok' | 'json'>>;

async function leseJson(abruf: Abruf, url: string): Promise<unknown> {
  try {
    const antwort = await abruf(url);
    if (!antwort.ok) return undefined;
    return await antwort.json();
  } catch {
    // Netzfehler oder kein JSON (z. B. SPA-Fallback): gilt als nicht vorhanden.
    return undefined;
  }
}

export async function ladeRegionen(
  basis: string,
  abruf: Abruf = (u) => fetch(u),
): Promise<RegionenLadeErgebnis> {
  const index = (await leseJson(abruf, `${basis}geo/index.json`)) as { version?: unknown } | undefined;
  const version = index?.version;
  if (typeof version !== 'string' || !/^[\w.-]+$/.test(version)) return { art: 'leer' };

  const [gebieteJson, karteJson] = await Promise.all([
    leseJson(abruf, `${basis}geo/${version}/gebiete.json`),
    leseJson(abruf, `${basis}geo/${version}/karte.topo.json`),
  ]);
  if (gebieteJson === undefined || karteJson === undefined) {
    return { art: 'fehler', meldung: 'Gebietsliste oder Karte wurde nicht gefunden.' };
  }
  try {
    const gebiete = parseGebiete(gebieteJson);
    const { laender, kreise } = kreiseUndLaender(parseKarte(karteJson));
    return { art: 'ok', daten: { version, gebiete, laender, kreise } };
  } catch (e) {
    const grund = e instanceof Error ? e.message.split('\n')[0] : 'unbekannter Fehler';
    return { art: 'fehler', meldung: `Die Gebietsdaten sind nicht lesbar (${grund}).` };
  }
}
