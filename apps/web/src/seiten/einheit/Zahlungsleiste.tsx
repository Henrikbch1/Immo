import { euro, monatKurz, monatLang } from '../../spiel/texte.ts';
import type { ZahlungsMonat, ZahlungsStand } from './ansicht.ts';

const STAND_TEXT: Readonly<Record<ZahlungsStand, string>> = {
  VOLL: 'voll bezahlt',
  TEIL: 'teilweise bezahlt',
  AUSFALL: 'nicht bezahlt',
};

const ABSTAND = 22;
const R = 7;

/** Eine Marke je Stand: Form und Farbe tragen den Stand gemeinsam, nie die Farbe allein. */
function Marke({ stand, cx }: { stand: ZahlungsStand; cx: number }) {
  if (stand === 'VOLL') return <circle cx={cx} cy={12} r={R} className="fill-positive" />;
  if (stand === 'TEIL')
    return (
      <g>
        <circle cx={cx} cy={12} r={R - 1} className="fill-surface stroke-warning" strokeWidth={2} />
        <path
          d={`M ${cx} ${12 - R + 1} A ${R - 1} ${R - 1} 0 0 0 ${cx} ${12 + R - 1} Z`}
          className="fill-warning"
        />
      </g>
    );
  return (
    <g className="stroke-critical" strokeWidth={2}>
      <line x1={cx - 5} y1={7} x2={cx + 5} y2={17} />
      <line x1={cx + 5} y1={7} x2={cx - 5} y2={17} />
    </g>
  );
}

/** Zusammenfassung als Satz (Textalternative der Leiste). */
export function zahlungsSatz(reihe: readonly ZahlungsMonat[]): string {
  if (reihe.length === 0) return 'Noch kein abgeschlossener Mietmonat.';
  const zaehle = (st: ZahlungsStand) => reihe.filter((z) => z.stand === st).length;
  const teile = [`${zaehle('VOLL')} voll bezahlt`];
  if (zaehle('TEIL') > 0) teile.push(`${zaehle('TEIL')} teilweise`);
  if (zaehle('AUSFALL') > 0) teile.push(`${zaehle('AUSFALL')} ohne Zahlung`);
  const erster = reihe[0] as ZahlungsMonat;
  return `Von ${reihe.length} Monaten seit ${monatLang(erster.monat)}: ${teile.join(', ')}.`;
}

/** S-22 Zahlungshistorie: bis zu 24 Monate als Punktleiste, darunter der Satz und die Tabelle zum Aufklappen. */
export function Zahlungsleiste({ reihe }: { reihe: readonly ZahlungsMonat[] }) {
  const breite = Math.max(1, reihe.length) * ABSTAND;
  return (
    <section aria-labelledby="zahlungen-titel" className="mt-6">
      <h2 id="zahlungen-titel" className="mt-0 mb-2 text-xl">
        Zahlungseingang
      </h2>
      {reihe.length > 0 ? (
        <svg
          viewBox={`0 0 ${breite} 24`}
          width={breite}
          height={24}
          role="img"
          aria-label={zahlungsSatz(reihe)}
          className="max-w-full"
        >
          {reihe.map((z, i) => (
            <g key={z.monat}>
              <title>{`${monatLang(z.monat)}: ${STAND_TEXT[z.stand]}, ${euro(z.istCent, true)} von ${euro(z.sollCent, true)}`}</title>
              <rect x={i * ABSTAND} y={0} width={ABSTAND} height={24} className="fill-transparent" />
              <Marke stand={z.stand} cx={i * ABSTAND + ABSTAND / 2} />
            </g>
          ))}
        </svg>
      ) : null}
      <p className="mt-1 mb-1">{zahlungsSatz(reihe)}</p>
      {reihe.length > 0 ? (
        <>
          <p className="m-0 flex flex-wrap gap-x-4 text-sm text-muted">
            <span>● voll</span>
            <span>◐ teilweise</span>
            <span>✕ ohne Zahlung</span>
          </p>
          <details className="mt-2">
            <summary className="min-h-6 cursor-pointer text-sm leading-6">Zahlungen als Tabelle</summary>
            <table className="mt-2 w-full max-w-md border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-decor text-muted">
                  <th scope="col" className="py-1 pr-4 font-medium">
                    Monat
                  </th>
                  <th scope="col" className="py-1 pr-4 text-right font-medium">
                    Soll
                  </th>
                  <th scope="col" className="py-1 pr-4 text-right font-medium">
                    Eingang
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Stand
                  </th>
                </tr>
              </thead>
              <tbody>
                {reihe.map((z) => (
                  <tr key={z.monat} className="border-b border-border-decor">
                    <th scope="row" className="py-1 pr-4 font-[inherit]">
                      {monatKurz(z.monat)}
                    </th>
                    <td className="tabular py-1 pr-4 text-right">{euro(z.sollCent, true)}</td>
                    <td className="tabular py-1 pr-4 text-right">{euro(z.istCent, true)}</td>
                    <td className="py-1">{STAND_TEXT[z.stand]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : null}
    </section>
  );
}
