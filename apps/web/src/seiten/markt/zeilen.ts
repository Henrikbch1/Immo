/** Alle Marktzeilen eines Spielstands, mit Abstand zu ähnlichen Angeboten. Grundlage für Markt und Marktanalyse. */
import { angebotSichten, type Spielstand, type Welt } from '@immo/sim-core';
import type { bestaetigungsPruefer } from '../bank/pruefer.ts';
import { type MarktZeile, mitAbstand, zeileAus } from './ansicht.ts';

export function alleZeilen(
  stand: Spielstand,
  welt: Welt,
  pruefer: ReturnType<typeof bestaetigungsPruefer> = null,
): MarktZeile[] {
  return mitAbstand(
    welt.regionen.flatMap((r) =>
      angebotSichten(stand, r.id).map((a) => {
        const angebot = stand.angebote[a.id];
        const passt = pruefer && angebot ? pruefer(angebot, a.preisCent)?.passt === true : null;
        return zeileAus(a, r, passt);
      }),
    ),
  );
}
