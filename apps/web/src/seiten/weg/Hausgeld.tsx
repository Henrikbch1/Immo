import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro } from '../../spiel/texte.ts';
import type { WegAnsicht } from './ansicht.ts';

/**
 * Hausgeld-Übersetzer (AK-S25-1): jede Position mit Betrag, umlagefähig ja oder nein und Begründung. Unter der Breite
 * `mittel` steht jede Position als Registereintrag, ohne seitliches Scrollen.
 */
export function Hausgeld({ a, onErklaeren }: { a: WegAnsicht; onErklaeren: (schluessel: string) => void }) {
  const h = a.hausgeld;
  return (
    <section aria-labelledby="hausgeld-titel" className="mt-2">
      <h2 id="hausgeld-titel" className="mt-0 mb-1 text-xl">
        Hausgeld
      </h2>
      <p className="mt-0 mb-3 max-w-prose">
        Deine Wohnung zahlt {euro(h.summeCent, true)} im Monat an die Gemeinschaft. Davon darfst du{' '}
        {euro(h.umlagefaehigCent, true)} auf den Mieter umlegen, {euro(h.nichtUmlagefaehigCent, true)} bleiben
        bei dir. Dein Anteil am Gemeinschaftseigentum beträgt {a.meaText}.{' '}
        <ErklaerLink was="Hausgeld im Monat" onClick={() => onErklaeren('weg.hausgeld')} />
      </p>
      <ul className="m-0 list-none border-t border-border-decor p-0 mittel:hidden">
        {h.zeilen.map((z) => (
          <li key={z.id} className="border-b border-border-decor py-3">
            <h3 className="m-0 text-base">
              {z.name}
              {z.nummer ? <span className="block text-sm font-normal text-muted">{z.nummer}</span> : null}
            </h3>
            <dl className="mt-1 mb-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Im Monat</dt>
              <dd className="tabular m-0">{euro(z.monatCent, true)}</dd>
              <dt className="text-muted">Umlegbar</dt>
              <dd className="m-0">{z.umlagefaehig ? 'ja' : 'nein'}</dd>
              <dt className="text-muted">Begründung</dt>
              <dd className="m-0">
                {z.grund}
                <span className="block text-sm text-muted">Regel: {z.regel.titel}</span>
              </dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden mittel:block">
        <Scrollbereich name="Hausgeld je Position">
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <caption className="sr-only">Hausgeld je Position mit Umlagefähigkeit und Begründung</caption>
            <thead>
              <tr className="border-b border-border-decor text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Position
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Im Monat
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Umlegbar
                </th>
                <th scope="col" className="py-2 font-medium">
                  Begründung
                </th>
              </tr>
            </thead>
            <tbody>
              {h.zeilen.map((z) => (
                <tr key={z.id} className="border-b border-border-decor align-top">
                  <th scope="row" className="py-2 pr-4 font-[inherit]">
                    {z.name}
                    {z.nummer ? <span className="block text-sm text-muted">{z.nummer}</span> : null}
                  </th>
                  <td className="tabular py-2 pr-4 text-right">{euro(z.monatCent, true)}</td>
                  <td className="py-2 pr-4">{z.umlagefaehig ? 'ja' : 'nein'}</td>
                  <td className="py-2">
                    {z.grund}
                    <span className="block text-sm text-muted">Regel: {z.regel.titel}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      </div>
    </section>
  );
}
