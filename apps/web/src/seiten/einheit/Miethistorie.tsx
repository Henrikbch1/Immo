import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';
import type { MietPeriode } from './ansicht.ts';

/** S-22 Miethistorie als Tabelle (Plan: Diagramm kann wegfallen), mit der heutigen Vergleichsmiete als Bezug. */
export function Miethistorie({
  perioden,
  vergleichsmieteCent,
}: {
  perioden: readonly MietPeriode[];
  vergleichsmieteCent: number | null;
}) {
  return (
    <section aria-labelledby="miethistorie-titel" className="mt-6">
      <h2 id="miethistorie-titel" className="mt-0 mb-2 text-xl">
        Miethistorie
      </h2>
      <table className="w-full max-w-md border-collapse text-left">
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-1 pr-4 font-medium">
              Ab
            </th>
            <th scope="col" className="py-1 pr-4 text-right font-medium">
              Kaltmiete
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Änderung
            </th>
          </tr>
        </thead>
        <tbody>
          {perioden.map((p) => (
            <tr key={p.ab} className="border-b border-border-decor">
              <th scope="row" className="py-1 pr-4 font-[inherit]">
                {monatLang(p.ab)}
              </th>
              <td className="tabular py-1 pr-4 text-right">{euro(p.kaltmieteCent, true)}</td>
              <td className="tabular py-1 text-right">
                {p.aenderungCent === null ? 'Mietbeginn' : euroMitVorzeichen(p.aenderungCent, true)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {vergleichsmieteCent !== null ? (
        <p className="mt-2 mb-0 text-sm text-muted">
          Ortsübliche Vergleichsmiete heute: etwa {euro(vergleichsmieteCent, true)}, geschätzt aus der
          Marktmiete der Region.
        </p>
      ) : null}
    </section>
  );
}
