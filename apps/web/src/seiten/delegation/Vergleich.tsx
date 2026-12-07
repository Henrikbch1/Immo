import { knopfUmriss } from '../../komponenten/knopf.ts';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import type { RollenZeile } from './ansicht.ts';

function apText(z: RollenZeile): string {
  if (z.gilt || z.apFreiDelta === null) return 'gilt jetzt';
  if (z.apFreiDelta === 0) return 'wie jetzt';
  return `${z.apFreiDelta > 0 ? 'plus' : 'minus'} ${Math.abs(z.apFreiDelta)} AP im Monat`;
}

/** Entscheidung je Zeile: Beauftragen nur ohne laufenden Vertrag (sonst scheitert der Befehl mit DELEGATION_EXISTIERT). */
function Aktion({
  z,
  vertragLaeuft,
  onWaehlen,
}: {
  z: RollenZeile;
  vertragLaeuft: boolean;
  onWaehlen: (id: RollenZeile['id']) => void;
}) {
  if (z.gilt || z.id === 'SELBST') return <span className="text-sm text-muted">{apText(z)}</span>;
  if (vertragLaeuft)
    return (
      <span className="text-sm text-muted">
        {apText(z)}. Wechseln geht erst nach der Kündigung deines Vertrags.
      </span>
    );
  return (
    <button type="button" className={knopfUmriss} onClick={() => onWaehlen(z.id)}>
      {z.titel} beauftragen
      <span className="sr-only">, {apText(z)}</span>
    </button>
  );
}

/**
 * Vergleich der Rollen: Aufgaben, Zeitbedarf, Honorar, Fehlerrate; „gilt jetzt“ steht als Wort, nie nur als Farbe. Unter
 * der Breite `mittel` steht jede Möglichkeit als Registereintrag mit dem Knopf darunter, ohne seitliches Scrollen.
 */
export function Vergleich({
  zeilen,
  vertragLaeuft = false,
  onWaehlen,
}: {
  zeilen: RollenZeile[];
  vertragLaeuft?: boolean;
  onWaehlen: (id: RollenZeile['id']) => void;
}) {
  return (
    <>
      <ul className="m-0 list-none border-t border-border-decor p-0 mittel:hidden">
        {zeilen.map((z) => (
          <li key={z.id} className="border-b border-border-decor py-3">
            <h3 className="m-0 text-base">
              {z.titel}
              {z.gilt ? <span className="block text-sm font-normal text-muted">gilt jetzt</span> : null}
            </h3>
            <p className="mt-0 mb-2 text-sm">{z.aufgaben.join(', ')}</p>
            <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Zeit im Monat</dt>
              <dd className="tabular m-0">{z.apBedarf} AP</dd>
              <dt className="text-muted">Honorar</dt>
              <dd className="tabular m-0">{z.honorarText}</dd>
              <dt className="text-muted">Fehlerrate</dt>
              <dd className="tabular m-0">{z.fehlerRateText}</dd>
            </dl>
            <div className="mt-2">
              <Aktion z={z} vertragLaeuft={vertragLaeuft} onWaehlen={onWaehlen} />
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden mittel:block">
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
                    <Aktion z={z} vertragLaeuft={vertragLaeuft} onWaehlen={onWaehlen} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      </div>
    </>
  );
}
