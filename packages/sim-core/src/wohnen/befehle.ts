/**
 * Selbst einziehen und ausziehen (Z29 T4). Nur in eine leere Eigentumswohnung in deiner Region und immer nur in eine: Du kündigst keinem
 * Mieter wegen Eigenbedarf. Solange du dort wohnst, gibt es keine Miete und keine Kosten bei der Steuer (`steuer/ergebnis.ts`).
 */

import type { Fehler } from '../befehle/befehle.ts';
import { objektArt } from '../bestand/select.ts';
import { bucheSofort } from '../buch/konto.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Einheit } from '../vermietung/typen.ts';
import { dasZuhause } from './select.ts';

export type WohnBefehlDaten =
  | { typ: 'selbstEinziehen'; einheitId: string }
  | { typ: 'ausziehen'; einheitId: string };

export function wohnFehler(s: Spielstand, b: WohnBefehlDaten): Fehler | null {
  const { einheitId } = b;
  const e = Object.hasOwn(s.einheiten, einheitId) ? s.einheiten[einheitId] : undefined;
  const o = e && Object.hasOwn(s.objekte, e.objektId) ? s.objekte[e.objektId] : undefined;
  if (!e || !o) return { code: 'EINHEIT_UNBEKANNT', params: { einheitId } };
  if (b.typ === 'ausziehen') {
    if (e.status !== 'SELBST') return { code: 'EINHEIT_STATUS', params: { einheitId, status: e.status } };
  } else {
    if (objektArt(o) !== 'ETW') return { code: 'EINZUG_NUR_WOHNUNG', params: { einheitId } };
    if (e.status !== 'LEER_HERRICHTUNG')
      return { code: 'EINZUG_NICHT_LEER', params: { einheitId, status: e.status } };
    if (dasZuhause(s)) return { code: 'EINZUG_SCHON_EIGENTUM', params: { einheitId } };
    if (o.regionId !== s.spieler.regionId)
      return { code: 'EINZUG_ANDERE_REGION', params: { einheitId, regionId: o.regionId } };
  }
  const kostenCent = pw('player.umzug.kosten');
  if (s.konten.giroCent < kostenCent)
    return { code: 'GELD_FEHLT', params: { kostenCent, kontoCent: s.konten.giroCent } };
  return null;
}

export function wendeWohnBefehlAn(s: Spielstand, b: WohnBefehlDaten): Spielstand {
  const { monat } = s.uhr;
  const e = s.einheiten[b.einheitId] as Einheit;
  const o = s.objekte[e.objektId] as Spielstand['objekte'][string];
  const einzug = b.typ === 'selbstEinziehen';
  const bisher = o.eigennutzung ?? [];
  const eigennutzung = einzug
    ? [...bisher, { ab: monat }]
    : bisher.map((z) => (z.bis === undefined ? { ...z, bis: monat } : z));
  const x = bucheSofort(s, { art: 'UMZUG', betragCent: -pw('player.umzug.kosten') });
  return {
    ...x,
    objekte: { ...x.objekte, [o.id]: { ...o, eigennutzung } },
    einheiten: {
      ...x.einheiten,
      [e.id]: { ...e, status: einzug ? 'SELBST' : 'LEER_HERRICHTUNG', seit: monat },
    },
  };
}
