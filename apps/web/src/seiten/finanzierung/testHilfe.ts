import {
  aktiveAngebotIds,
  anwenden,
  type BefehlDaten,
  befehl,
  bucheSofort,
  monatsSchritt,
  neuesSpiel,
  OBJEKT_UNTERLAGEN,
  PERSOENLICHE_UNTERLAGEN,
  type Spielstand,
  type UnterlagenId,
  weiter,
} from '@immo/sim-core';
import { weltDerApp } from '../../spiel/welt.ts';

const SEED = '00112233445566778899aabbccddeeff';
export const WELT = weltDerApp();
export const ALLE: UnterlagenId[] = [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN];

export function tue(s: Spielstand, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), WELT);
}

/** Kauf mit Kreditanfrage bei allen Banken, bis alle Antworten da sind. */
export function mitAntworten(
  opts: { anteilBp?: number; unterlagen?: UnterlagenId[]; schufa?: boolean; netto?: number } = {},
): Spielstand {
  let s = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
  for (let i = 0; i < 2; i++) s = weiter(s, { typ: 'MONAT' }, WELT).stand;
  s = {
    ...s,
    spieler: {
      ...s.spieler,
      nettoMonatCent: opts.netto ?? 800_000,
      finanzen: { ...s.spieler.finanzen, schufaNegativ: opts.schufa ?? false },
    },
  };
  s = bucheSofort(s, { art: 'START', betragCent: 2_000_000_00 });
  const region = Object.keys(s.regionen)[0] as string;
  const a = s.angebote[aktiveAngebotIds(s, region)[0] as string];
  if (!a) throw new Error('kein Angebot');
  s = tue(s, { typ: 'dealStarten', angebotId: a.id });
  s = tue(s, {
    typ: 'kreditanfrage',
    dealId: 'D1',
    bankIds: Object.keys(s.bank.banken).sort(),
    wunsch: {
      darlehenCent: Math.round((a.preisCent * (opts.anteilBp ?? 4000)) / 10_000) as never,
      zinsbindungJahre: 10,
      anfTilgungBp: 200 as never,
    },
    unterlagen: opts.unterlagen ?? ALLE,
  });
  for (let i = 0; i < 8 && Object.values(s.bank.antraege).some((k) => k.status === 'LAEUFT'); i++)
    s = monatsSchritt(s, WELT);
  return s;
}
