/** Alle Marktzeilen eines Spielstands, mit Abstand zu ähnlichen Angeboten. Grundlage für Markt und Marktanalyse. */
import { angebotSichten, regionSicht, type Spielstand, type Welt } from '@immo/sim-core';
import type { bestaetigungsPruefer } from '../bank/pruefer.ts';
import { type MarktZeile, mitAbstand, zeileAus } from './ansicht.ts';
import { mieteAbstandBp } from './mietvergleich.ts';

export function alleZeilen(
  stand: Spielstand,
  welt: Welt,
  pruefer: ReturnType<typeof bestaetigungsPruefer> = null,
): MarktZeile[] {
  return mitAbstand(
    welt.regionen.flatMap((r) => {
      const ueblich = regionSicht(stand, welt, r.id)?.miete.centJeM2 ?? 0;
      return angebotSichten(stand, r.id).map((a) => {
        const angebot = stand.angebote[a.id];
        const passt = pruefer && angebot ? pruefer(angebot, a.preisCent)?.passt === true : null;
        const z = zeileAus(a, r, passt);
        return { ...z, mieteAbstandBp: mieteAbstandBp(z.mieteJeM2Cent, ueblich) };
      });
    }),
  );
}
