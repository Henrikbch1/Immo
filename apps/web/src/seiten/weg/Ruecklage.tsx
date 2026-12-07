import { formatProzentAusBp } from '@immo/ui';
import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro } from '../../spiel/texte.ts';
import type { WegAnsicht } from './ansicht.ts';

/** Rücklage der Gemeinschaft gesamt und anteilig, dazu der Wirtschaftsplan. Getrennt von deiner Instandhaltungsreserve. */
export function Ruecklage({ a, onErklaeren }: { a: WegAnsicht; onErklaeren: (schluessel: string) => void }) {
  const r = a.ruecklage;
  const breite = Math.min(100, Math.max(0, r.fuellstandBp / 100));
  return (
    <section aria-labelledby="ruecklage-titel" className="mt-10">
      <h2 id="ruecklage-titel" className="mt-0 mb-1 text-xl">
        Rücklage der Gemeinschaft
      </h2>
      <p className="mt-0 mb-3 max-w-prose">{r.text}</p>
      <div
        role="img"
        aria-label={`Rücklage zu ${formatProzentAusBp(r.fuellstandBp, 0)} des Solls gefüllt`}
        className="mb-3 h-3 w-full max-w-md overflow-hidden rounded-bedien bg-surface"
      >
        <div className="h-full bg-primary" style={{ width: `${breite}%` }} />
      </div>
      <dl className="m-0 grid max-w-xl grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
        <dt className="text-muted">Stand gesamt</dt>
        <dd className="tabular m-0">{euro(r.gesamtCent, true)}</dd>
        <dt className="text-muted">Dein Anteil</dt>
        <dd className="m-0">
          <span className="tabular">{euro(r.anteilCent, true)}</span>{' '}
          <ErklaerLink
            was="Dein Anteil an der Rücklage"
            onClick={() => onErklaeren('weg.ruecklage.anteil')}
          />
        </dd>
        <dt className="text-muted">Soll</dt>
        <dd className="tabular m-0">{euro(r.sollCent, true)}</dd>
        <dt className="text-muted">Zuführung im Monat</dt>
        <dd className="tabular m-0">{euro(r.zufuehrungMonatCent, true)} für die ganze Gemeinschaft</dd>
      </dl>
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        Das ist das Konto der Gemeinschaft. Es hat nichts mit der Instandhaltungsreserve zu tun, die du selbst
        für deine Wohnung anlegst.
      </p>

      <h3 className="mt-6 mb-2 text-lg">Wirtschaftsplan</h3>
      <ul className="m-0 max-w-xl list-none border-t border-border-decor p-0 mittel:hidden">
        {a.plan.map((p) => (
          <li key={p.id} className="border-b border-border-decor py-3">
            <h4 className="m-0 text-base">{p.name}</h4>
            <dl className="mt-1 mb-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Gemeinschaft im Monat</dt>
              <dd className="tabular m-0">{euro(p.gesamtMonatCent, true)}</dd>
              <dt className="text-muted">Dein Anteil</dt>
              <dd className="tabular m-0">{euro(p.anteilCent, true)}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden mittel:block">
        <Scrollbereich name="Wirtschaftsplan der Gemeinschaft">
          <table className="w-full min-w-[28rem] max-w-xl border-collapse text-left">
            <caption className="sr-only">
              Wirtschaftsplan der Gemeinschaft je Position und dein Anteil
            </caption>
            <thead>
              <tr className="border-b border-border-decor text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Position
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Gemeinschaft im Monat
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Dein Anteil
                </th>
              </tr>
            </thead>
            <tbody>
              {a.plan.map((p) => (
                <tr key={p.id} className="border-b border-border-decor">
                  <th scope="row" className="py-2 pr-4 font-[inherit]">
                    {p.name}
                  </th>
                  <td className="tabular py-2 pr-4 text-right">{euro(p.gesamtMonatCent, true)}</td>
                  <td className="tabular py-2 text-right">{euro(p.anteilCent, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      </div>
    </section>
  );
}
