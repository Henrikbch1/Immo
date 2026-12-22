import { Link } from '@tanstack/react-router';
import { knopfPrimaer, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { PortionsEnde, usePortion } from '../../komponenten/Portion.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { passt, type Zeile, zaehle, zeilen } from './ansicht.ts';
import { EinheitenTabelle } from './EinheitenTabelle.tsx';
import { type EinheitenFilter, FILTER } from './filter.ts';

function Portionsweise({ zeilen }: { zeilen: readonly Zeile[] }) {
  const { sichtbar, mehr } = usePortion(zeilen.length);
  return (
    <>
      <EinheitenTabelle zeilen={zeilen.slice(0, sichtbar)} mitObjekt />
      <PortionsEnde sichtbar={sichtbar} gesamt={zeilen.length} was="Einheiten" onMehr={mehr} />
    </>
  );
}

/** S-39 Einheiten und Mieter im ganzen Bestand; der Schnellfilter steht in der URL. */
export function Einheiten({ filter = 'alle' }: { filter?: EinheitenFilter }) {
  const { stand, ladezustand } = useSpiel();
  const welt = weltDerApp();
  const alle = stand ? zeilen(stand, welt) : [];
  const anzahl = zaehle(alle);
  const sichtbar = alle.filter((z) => passt(z, filter));

  return (
    <div className="max-w-6xl">
      <p className="mt-0 mb-1 text-sm">
        <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
          Bestand
        </Link>
      </p>
      <h1 className="mt-0 mb-2 text-3xl">Einheiten und Mieter</h1>
      {!stand || alle.length === 0 ? (
        ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Noch keine Einheit</p>
            <p className="mt-1 text-muted">
              Nach dem ersten Kauf stehen hier alle Einheiten mit Mietern und Mieten.
            </p>
            <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Markt
            </Link>
          </div>
        )
      ) : (
        <>
          <nav aria-label="Schnellfilter" className="mb-3 flex flex-wrap gap-x-5 gap-y-1">
            {FILTER.map((f) => (
              <Link
                key={f.id}
                to="/spiel/$spielId/bestand/einheiten"
                params={{ spielId: SPIEL_ID }}
                search={f.id === 'alle' ? {} : { filter: f.id }}
                aria-current={f.id === filter ? 'page' : undefined}
                className={`${textLink} ${f.id === filter ? 'font-medium underline-offset-4' : 'no-underline'}`}
              >
                {f.titel} ({anzahl[f.id]})
              </Link>
            ))}
          </nav>
          {sichtbar.length > 0 ? (
            <Portionsweise key={filter} zeilen={sichtbar} />
          ) : (
            <p className="m-0">Keine Einheit passt zu diesem Filter.</p>
          )}
          <p className="mt-4 mb-0 text-sm text-muted">
            Die Vergleichsmiete ist geschätzt aus der Marktmiete der Region. „Erhöhung jetzt möglich“ folgt
            denselben Regeln wie der Mieterhöhungs-Assistent.
          </p>
        </>
      )}
    </div>
  );
}
