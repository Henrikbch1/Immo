import { abrechnungenSortiert, type Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';

/**
 * Kosten eines Mehrfamilienhauses (S-21 Reiter „Kosten und Instandhaltung“): Das Haus gehört dir allein, es gibt keine
 * Eigentümergemeinschaft und kein Hausgeld. Die laufenden Kosten sind die Betriebskosten des Hauses; die umlegbaren
 * Teile rechnest du je Mietvertrag in der Betriebskostenabrechnung ab.
 */
export function HausKosten({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const jahre = [
    ...new Set(
      abrechnungenSortiert(stand)
        .filter((a) => a.objektId === objektId)
        .map((a) => a.jahr),
    ),
  ].sort((a, b) => b - a);
  return (
    <section aria-labelledby="haus-kosten-titel">
      <h2 id="haus-kosten-titel" className="mt-0 mb-1 text-xl">
        Kosten des Hauses
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Du bist Alleineigentümer, es gibt keine Eigentümergemeinschaft und kein Hausgeld. Die laufenden Kosten
        sind die Betriebskosten des Hauses. Sie verteilen sich nach Wohnfläche auf die Einheiten. Ein leer
        stehender Anteil bleibt bei dir.
      </p>
      <h3 className="mt-0 mb-1 text-lg">Betriebskostenabrechnung</h3>
      {jahre.length === 0 ? (
        <p className="mt-0 mb-4 max-w-prose text-muted">
          Die erste Abrechnung für das Haus entsteht nach dem ersten vollen Abrechnungsjahr.
        </p>
      ) : (
        <ul className="m-0 mb-4 list-none p-0">
          {jahre.map((j) => (
            <li key={j}>
              <Link
                to="/spiel/$spielId/bestand/$objektId/abrechnung/$jahr"
                params={{ spielId: SPIEL_ID, objektId, jahr: String(j) } as never}
                className={textLinkZiel}
              >
                Abrechnung {j} für das ganze Haus
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="m-0">
        <Link
          to="/spiel/$spielId/bestand/$objektId/instandhaltung"
          params={{ spielId: SPIEL_ID, objektId } as never}
          className={textLinkZiel}
        >
          Bauteile, Maßnahmen und Versicherungen des Hauses
        </Link>
      </p>
    </section>
  );
}
