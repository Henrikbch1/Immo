import type { ObjektDetail } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { euro, flaeche } from '../../spiel/texte.ts';
import { BERUF_TEXT, EINHEIT_STATUS_TEXT, HAUSHALT_BEWERBER_TEXT } from '../vermietung/texte.ts';

/** Einheiten und Mieter (S-21): Status unterscheidet Herrichtung, inseriert, Bewerber ausgewählt und vermietet. */
export function EinheitenTabelle({ d }: { d: ObjektDetail }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left">
        <caption className="sr-only">Einheiten des Objekts mit Status, Mieter und Miete</caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Einheit
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Fläche
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Status
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Mieter
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Kaltmiete
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Vergleichsmiete
            </th>
            <th scope="col" className="py-2 font-medium">
              Aktion
            </th>
          </tr>
        </thead>
        <tbody>
          {d.einheiten.map((e) => (
            <tr key={e.id} className="border-b border-border-decor align-top">
              <th scope="row" className="py-3 pr-4 font-[inherit]">
                {e.id}
              </th>
              <td className="tabular py-3 pr-4">{flaeche(e.flaecheM2x100)}</td>
              <td className="py-3 pr-4">
                {EINHEIT_STATUS_TEXT[e.status]}
                {e.status === 'INSERIERT' || e.status === 'AUSWAHL' ? (
                  <span className="block text-sm text-muted">{e.bewerber} Bewerber</span>
                ) : null}
                {e.zahlung === 'VERZUG' ? (
                  <span className="block text-sm">Zahlt im Rückstand: {euro(e.rueckstandCent, true)}</span>
                ) : null}
              </td>
              <td className="py-3 pr-4">
                {e.mieter
                  ? `${HAUSHALT_BEWERBER_TEXT[e.mieter.haushalt]}, ${BERUF_TEXT[e.mieter.beruf as keyof typeof BERUF_TEXT] ?? e.mieter.beruf}`
                  : 'keiner'}
              </td>
              <td className="tabular py-3 pr-4 text-right">
                {e.kaltmieteCent !== null ? euro(e.kaltmieteCent, true) : 'keine'}
                {e.jeM2Cent !== null ? (
                  <span className="block text-sm text-muted">{euro(e.jeM2Cent)} je m²</span>
                ) : null}
              </td>
              <td className="tabular py-3 pr-4 text-right">
                {euro(e.grenze.vergleichsmieteCent, true)}
                <span className="block text-sm text-muted">geschätzt</span>
              </td>
              <td className="py-3">
                {e.status === 'LEER_HERRICHTUNG' || e.status === 'INSERIERT' || e.status === 'AUSWAHL' ? (
                  <ObjektLink objektId={d.objektId} einheitId={e.id} className={textLink}>
                    {e.status === 'LEER_HERRICHTUNG' ? 'Vermieten' : 'Bewerber ansehen'}
                  </ObjektLink>
                ) : e.status === 'AKTIV' ? (
                  <Link
                    to="/spiel/$spielId/bestand/$objektId/einheit/$einheitId"
                    params={{ spielId: SPIEL_ID, objektId: d.objektId, einheitId: e.id } as never}
                    className={textLink}
                  >
                    Mieterhöhung prüfen
                  </Link>
                ) : (
                  <span className="text-muted">nichts zu tun</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
