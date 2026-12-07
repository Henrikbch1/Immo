import { objektDetail, objektIds, regionSicht } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { knopfPrimaer, textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { objektTitel, statusZeilen } from './ansicht.ts';

/** S-20 Bestand (Grundgerüst Z8): deine Objekte mit Marktwertband, Cashflow und Status der Einheiten. */
export function Bestand() {
  const { stand, ladezustand } = useSpiel();
  const welt = weltDerApp();
  const ids = stand ? objektIds(stand) : [];

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 text-3xl">Bestand</h1>
      {stand && ids.length > 0 ? (
        <p className="mt-0 mb-3">
          <Link to="/spiel/$spielId/bestand/einheiten" params={{ spielId: SPIEL_ID }} className={textLink}>
            Alle Einheiten und Mieter
          </Link>{' '}
          <Link to="/spiel/$spielId/portfolio" params={{ spielId: SPIEL_ID }} className={textLink}>
            Portfolio mit Linsen
          </Link>
        </p>
      ) : null}
      {stand && ids.length > 0 ? (
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {ids.map((id) => {
            const d = objektDetail(stand, welt, id);
            const region = regionSicht(stand, welt, d.regionId);
            return (
              <li
                key={id}
                className="grid gap-1 border-b border-border-decor py-4 erweitert:grid-cols-[minmax(0,1fr)_auto] erweitert:gap-x-8"
              >
                <div>
                  <ObjektLink objektId={id} className={`text-lg font-medium ${textLink}`}>
                    {objektTitel(d, region?.name ?? d.regionId)}
                  </ObjektLink>
                  <p className="mt-1 mb-0 text-muted">{statusZeilen(d).join(', ') || 'Keine Einheiten'}</p>
                </div>
                <dl className="m-0 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm">
                  <dt className="text-muted">Marktwert</dt>
                  <dd className="tabular m-0 text-right">
                    {euro(d.marktwert.vonCent, true)} bis {euro(d.marktwert.bisCent, true)}
                  </dd>
                  <dt className="text-muted">Restschuld</dt>
                  <dd className="tabular m-0 text-right">{euro(d.restschuldCent, true)}</dd>
                  <dt className="text-muted">Cashflow nach Finanzierung</dt>
                  <dd className="tabular m-0 text-right">
                    {euroMitVorzeichen(d.cashflowIst.nachFinanzierungCent)} im Monat
                  </dd>
                </dl>
              </li>
            );
          })}
        </ul>
      ) : ladezustand === 'laedt' ? (
        <p className="text-muted">Dein Spielstand wird geladen.</p>
      ) : (
        <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch kein Objekt</p>
          <p className="mt-1 text-muted">
            Nach dem ersten Kauf erscheinen hier deine Objekte mit Einheiten, Mietern und Finanzierung.
          </p>
          <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
            Zum Markt
          </Link>
        </div>
      )}
    </div>
  );
}
