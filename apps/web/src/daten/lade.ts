/** Lädt das Datenpaket zur Laufzeit: public/data/index.json nennt die Version, dann <version>/datenpaket.json. */
import { Datenpaket } from '@immo/data';

export type LadeErgebnis =
  | { art: 'ok'; paket: Datenpaket }
  | { art: 'leer'; grund: 'kein-paket' | 'testdaten' }
  | { art: 'fehler'; meldung: string };

type Abruf = (url: string) => Promise<Pick<Response, 'ok' | 'json'>>;

async function leseJson(abruf: Abruf, url: string): Promise<unknown | undefined> {
  try {
    const r = await abruf(url);
    if (!r.ok) return undefined;
    return await r.json();
  } catch {
    // Nicht vorhanden oder kein JSON (z. B. SPA-Fallback auf index.html): gilt als nicht vorhanden.
    return undefined;
  }
}

export async function ladeDatenpaket(basis: string, abruf: Abruf = (u) => fetch(u)): Promise<LadeErgebnis> {
  const index = await leseJson(abruf, `${basis}data/index.json`);
  const version = (index as { version?: unknown } | undefined)?.version;
  if (typeof version !== 'string' || !/^[\w.-]+$/.test(version)) return { art: 'leer', grund: 'kein-paket' };

  const roh = await leseJson(abruf, `${basis}data/${version}/datenpaket.json`);
  if (roh === undefined) return { art: 'leer', grund: 'kein-paket' };

  const r = Datenpaket.safeParse(roh);
  if (!r.success) {
    const erste = r.error.issues[0];
    return {
      art: 'fehler',
      meldung: `Das Datenpaket entspricht nicht dem Datenvertrag (${erste?.path.join('.') ?? 'Wurzel'}: ${erste?.message ?? 'ungültig'}).`,
    };
  }
  // Testdaten dürfen nie als echte Daten erscheinen.
  if (r.data.manifest.testdaten) return { art: 'leer', grund: 'testdaten' };
  return { art: 'ok', paket: r.data };
}
