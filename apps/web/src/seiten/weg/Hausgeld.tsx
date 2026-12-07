import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { euro } from '../../spiel/texte.ts';
import type { WegAnsicht } from './ansicht.ts';

/** Hausgeld-Übersetzer (AK-S25-1): jede Position mit Betrag, umlagefähig ja oder nein und Begründung. */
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
    </section>
  );
}
