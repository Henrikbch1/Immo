/**
 * Spielstand für E2E: Objekt O1 im Bestand, dazu ein enger Makler mit offenem Hinweis, ein bekannter Handwerker in der Region des
 * Objekts und ein Bankberater. Die Beziehungen sind gesetzt, der Hinweis kommt aus dem echten Monatslauf.
 */
import { type Kontakt, kontaktId, monatsSchritt, offeneHinweise, type Spielstand } from '@immo/sim-core';
import { weltDerApp } from '../src/spiel/welt.ts';
import { entsperrePost, standMitLeererEinheit, verpacke } from './bestandStand.ts';

function mitKontakten(s: Spielstand, werte: Record<string, number>): Spielstand {
  const monat = s.uhr.monat;
  const kontakte: Record<string, Kontakt> = {};
  for (const [id, beziehung] of Object.entries(werte))
    kontakte[id] = {
      beziehung,
      letzterKontakt: monat,
      letztesTreffen: (monat - 3) as Kontakt['letztesTreffen'],
      geschaefte: 0,
      gezaehlt: 0,
    };
  return { ...s, netzwerk: { kontakte } };
}

export function standMitKontakten(): {
  stand: Spielstand;
  envelope: Record<string, unknown>;
  hinweisId: string;
} {
  const { stand: basis } = standMitLeererEinheit();
  const region = basis.objekte.O1?.regionId as string;
  const makler = kontaktId('MAKLER', region);
  const werte = { [makler]: 40, [kontaktId('HANDWERKER', region)]: 42, [kontaktId('BANKBERATER', 'B1')]: 18 };
  let s = mitKontakten(basis, werte);
  for (let i = 0; i < 40 && offeneHinweise(s, makler).length === 0; i++)
    s = mitKontakten(monatsSchritt(s, weltDerApp()), werte);
  const hinweisId = offeneHinweise(s, makler)[0];
  if (!hinweisId) throw new Error('E2E-Stand: kein Hinweis');
  return { ...verpacke(entsperrePost(s)), hinweisId };
}
