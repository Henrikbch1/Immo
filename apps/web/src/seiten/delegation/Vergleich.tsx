import { knopfUmriss } from '../../komponenten/knopf.ts';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import type { RollenZeile } from './ansicht.ts';

function apText(z: RollenZeile): string {
  if (z.gilt || z.apFreiDelta === null) return 'gilt jetzt';
  if (z.apFreiDelta === 0) return 'wie jetzt';
  return `${z.apFreiDelta > 0 ? 'plus' : 'minus'} ${Math.abs(z.apFreiDelta)} AP im Monat`;
}

/** Vergleich der Rollen: Aufgaben, Zeitbedarf, Honorar, Fehlerrate; „gilt jetzt“ steht als Wort, nie nur als Farbe. */
export function Vergleich({
  zeilen,
  onWaehlen,
}: {
  zeilen: RollenZeile[];
  onWaehlen: (id: RollenZeile['id']) => void;
}) {
  return (
    <Scrollbereich name="Verwaltung im Vergleich">
      <table className="w-full min-w-[44rem] border-collapse text-left">
        <caption className="sr-only">Selbst oder abgeben: Aufgaben, Zeit, Honorar und Fehlerrate</caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Möglichkeit
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Aufgaben
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Zeit im Monat
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Honorar
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Fehlerrate
            </th>
            <th scope="col" className="py-2 font-medium">
              Entscheidung
            </th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.id} className="border-b border-border-decor align-top">
              <th scope="row" className="py-2 pr-4 text-left font-[inherit]">
                {z.titel}
                {z.gilt ? <span className="block text-sm font-normal text-muted">gilt jetzt</span> : null}
              </th>
              <td className="py-2 pr-4 text-sm">{z.aufgaben.join(', ')}</td>
              <td className="tabular py-2 pr-4 text-right">{z.apBedarf} AP</td>
              <td className="tabular py-2 pr-4 text-right">{z.honorarText}</td>
              <td className="tabular py-2 pr-4 text-right">{z.fehlerRateText}</td>
              <td className="py-2">
                {z.gilt || z.id === 'SELBST' ? (
                  <span className="text-sm text-muted">{apText(z)}</span>
                ) : (
                  <button type="button" className={knopfUmriss} onClick={() => onWaehlen(z.id)}>
                    {z.titel} beauftragen
                    <span className="sr-only">, {apText(z)}</span>
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scrollbereich>
  );
}
