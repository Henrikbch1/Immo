/**
 * Netzwerk-Engine (02 §2.7): A15 gleicht am Monatsende Geschäfte und Verfall ab, B07 (nach dem Angebotsmarkt) würfelt Hinweise
 * auf Angebote ohne Inserat. Der eigene Strom `NETZWERK` und eigene Angebotsnummern lassen alle Würfe und Angebote des Markts,
 * wie sie sind. Ohne Kontakte passiert nichts.
 */
import { erzeugeKontaktAngebot, freieKontaktNummer } from '../angebote/logik.ts';
import type { Angebot } from '../angebote/typen.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { BEZIEHUNG_MAX, monatsendeKontakt, tippChanceBp, zaehleGeschaefte } from './logik.ts';
import { kontaktName } from './namen.ts';
import { offeneHinweise } from './select.ts';
import { teileKontaktId } from './typen.ts';

const EINS = 10_000;

function sortierteKontakte(s: Readonly<Spielstand>) {
  const alle = s.netzwerk?.kontakte ?? {};
  return Object.keys(alle)
    .sort()
    .flatMap((id) => {
      const teile = teileKontaktId(id);
      const k = alle[id];
      return teile && k ? [{ id, k, ...teile }] : [];
    });
}

function monatsendeA15({ s, monat, aendere }: SchrittKontext): void {
  const neu = sortierteKontakte(s)
    .map((x) => ({ ...x, n: monatsendeKontakt(x.k, x.rolle, zaehleGeschaefte(s, x.id), monat) }))
    .filter((x) => x.n !== x.k);
  if (neu.length === 0) return;
  aendere((d) => {
    for (const x of neu) if (d.netzwerk) d.netzwerk.kontakte[x.id] = x.n;
  });
}

/** Region des Hinweises: beim Makler seine, beim Bankberater eine, in der seine Bank dir schon ein Objekt finanziert hat. */
function hinweisRegion(ctx: SchrittKontext, id: string, rolle: string, bezug: string): string {
  if (rolle === 'MAKLER') return bezug;
  const { s, monat } = ctx;
  const regionen = [
    ...new Set(
      Object.values(s.darlehen)
        .filter((d) => d.bankId === bezug && d.auszahlung !== undefined)
        .flatMap((d) => (d.objektId !== undefined ? [s.objekte[d.objektId]?.regionId] : []))
        .filter((r): r is string => r !== undefined),
    ),
  ].sort();
  if (regionen.length === 0) return s.spieler.regionId;
  return regionen[ctx.rng('NETZWERK', monat, id, 'region').ganz(0, regionen.length - 1)] as string;
}

function hinweiseB07(ctx: SchrittKontext): void {
  const { s, monat, welt, rng, aendere, melde } = ctx;
  if (!welt) return;
  const neu: Angebot[] = [];
  const vergeben = new Set<string>();
  for (const { id, k, rolle, bezug } of sortierteKontakte(s)) {
    const chance = tippChanceBp(rolle, k.beziehung);
    if (chance <= 0 || offeneHinweise(s, id).length >= pw('player.netzwerk.tipp.offenMax')) continue;
    if (rng('NETZWERK', monat, id, 'hinweis').zahl(0) * EINS >= chance) continue;
    const regionId = hinweisRegion(ctx, id, rolle, bezug);
    const statisch = welt.regionen.find((r) => r.id === regionId);
    const region = s.regionen[regionId];
    if (!statisch || !region) continue;
    const nummer = freieKontaktNummer(
      regionId,
      monat,
      (x) => vergeben.has(x) || Object.hasOwn(s.angebote, x),
    );
    const a = erzeugeKontaktAngebot(nummer, id, { monat, statisch, region, rng });
    vergeben.add(a.id);
    neu.push(a);
    melde({
      id: `NETZWERK_HINWEIS-${id}-${monat}`,
      code: 'NETZWERK_HINWEIS',
      monat,
      params: {
        kontaktId: id,
        rolle,
        name: kontaktName(s.meta.seed, id),
        angebotId: a.id,
        regionName: statisch.name,
      },
      gelesen: false,
      stoppt: false,
      status: 'INFO',
    });
  }
  if (neu.length === 0) return;
  aendere((d) => {
    for (const a of neu) d.angebote[a.id] = a;
  });
}

export const netzwerkEngine: Engine = {
  id: 'netzwerk',
  schritte: [
    { id: 'A15', lauf: monatsendeA15 },
    { id: 'B07', lauf: hinweiseB07 },
  ],
  invarianten: [
    {
      id: 'beziehung-0-100',
      pruefe: (s) => {
        const falsch = sortierteKontakte(s).find(
          ({ k }) => !Number.isInteger(k.beziehung) || k.beziehung < 0 || k.beziehung > BEZIEHUNG_MAX,
        );
        return falsch ? `${falsch.id}: Beziehung ${falsch.k.beziehung}` : null;
      },
    },
  ],
};
