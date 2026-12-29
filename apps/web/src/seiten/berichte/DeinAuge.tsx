import type { AugeAnsicht } from './auge.ts';

const GRUPPE = 5;
/** Mehr Striche liest niemand mehr ab, dann reicht die Zahl. */
const HOECHSTENS = 15;
const ABSTAND = 5;
const BREITE = GRUPPE * ABSTAND + 6;

/** Strichliste wie auf dem Papier: vier Striche, der fünfte quer. Gestrichelt, was dir entgangen ist, wie bei den Unterlagen. */
function Strichliste({ n, art }: { n: number; art: 'voll' | 'gestrichelt' | 'blass' }) {
  if (n === 0 || n > HOECHSTENS) return null;
  const gruppen = Math.ceil(n / GRUPPE);
  return (
    <svg
      aria-hidden
      width={gruppen * BREITE}
      height={20}
      viewBox={`0 0 ${gruppen * BREITE} 20`}
      className={art === 'blass' ? 'text-muted' : 'text-karmin'}
      fill="none"
      stroke="currentColor"
      strokeWidth={art === 'blass' ? 1.5 : 2}
      strokeLinecap="round"
      strokeDasharray={art === 'gestrichelt' ? '3 4' : undefined}
    >
      {Array.from({ length: n }, (_, i) => {
        const x = Math.floor(i / GRUPPE) * BREITE + 3;
        const k = i % GRUPPE;
        const d =
          k === GRUPPE - 1
            ? `M${x - 1} 15L${x + (GRUPPE - 2) * ABSTAND + 1} 5`
            : `M${x + k * ABSTAND + 0.6} 2L${x + k * ABSTAND} 18`;
        return <path key={d} d={d} />;
      })}
    </svg>
  );
}

/** Welche verschwiegenen Mängel du vor der Entscheidung erkannt hast (Z26 T3). Keine Punkte, kein Vergleich mit anderen. */
export function DeinAuge({ a }: { a: AugeAnsicht }) {
  return (
    <section aria-labelledby="auge-titel" className="mb-8">
      <h2 id="auge-titel" className="mt-0 mb-1 text-xl">
        Dein Auge
      </h2>
      <p className="mt-0 mb-3 max-w-prose">{a.satz}</p>
      <table className="w-full max-w-2xl border-collapse text-left">
        <caption className="sr-only">Mängel nach Fundort und danach, ob du sie erkannt hast</caption>
        <thead>
          <tr className="border-b border-border-control align-bottom">
            <td className="w-[34%] py-1.5 pr-3" />
            {a.spalten.map((s) => (
              <th key={s} scope="col" className="py-1.5 pr-3 font-medium">
                {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {a.zeilen.map((z) => (
            <tr key={z.titel} className="border-b border-border-decor">
              <th scope="row" className="py-2 pr-3 font-normal">
                {z.titel}
              </th>
              {z.werte.map((n, i) => (
                <td key={a.spalten[i]} className="tabular py-2 pr-3">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span className={n === 0 ? 'text-muted' : 'font-medium'}>{n}</span>
                    <Strichliste n={n} art={z.strich} />
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 mb-0 max-w-prose">{a.rat}</p>
    </section>
  );
}
