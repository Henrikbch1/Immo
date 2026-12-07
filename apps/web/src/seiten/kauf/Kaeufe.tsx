import { Link } from '@tanstack/react-router';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { type KaufZeile, kaeufeAnsicht } from './ansicht.ts';

/** S-19, Liste: laufende Käufe mit Schritt, nächstem Meilenstein und fälliger Zahlung. */
export function Kaeufe() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Deine Käufe" laedt={ladezustand === 'laedt'} />;
  const zeilen = kaeufeAnsicht(stand, weltDerApp());
  const laufend = zeilen.filter((z) => !z.beendet);
  const beendet = zeilen.filter((z) => z.beendet);
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Deine Käufe</h1>
      <p className="mt-0 mb-5 text-muted">
        Hier siehst du, wo jeder Kauf steht, was als Nächstes passiert und was du wann zahlst.
      </p>
      {zeilen.length === 0 ? (
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch kein Kauf</p>
          <p className="mt-1 mb-3 text-muted">Such im Markt ein Angebot und starte im Exposé den Kauf.</p>
          <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
            Zum Markt
          </Link>
        </div>
      ) : (
        <>
          <Liste titel="Laufende Käufe" zeilen={laufend} leer="Im Moment läuft kein Kauf." />
          {beendet.length > 0 ? <Liste titel="Beendet" zeilen={beendet} leer="" /> : null}
        </>
      )}
    </div>
  );
}

function Liste({ titel, zeilen, leer }: { titel: string; zeilen: KaufZeile[]; leer: string }) {
  return (
    <section className="mb-6" aria-label={titel}>
      <h2 className="mt-0 mb-2 text-xl">{titel}</h2>
      {zeilen.length === 0 ? (
        <p className="m-0 text-muted">{leer}</p>
      ) : (
        <ul className="m-0 list-none space-y-3 p-0">
          {zeilen.map((z) => (
            <li key={z.dealId} className="rounded-blatt border border-border-decor bg-surface p-4">
              <h3 className="mt-0 mb-1 text-lg font-semibold">
                <Link
                  to="/spiel/$spielId/markt/kaeufe/$dealId"
                  params={{ spielId: SPIEL_ID, dealId: z.dealId } as never}
                  className="text-primary underline hover:no-underline"
                >
                  {z.titel}
                </Link>
              </h3>
              <p className="tabular mt-0 mb-1">{z.statusZeile}</p>
              {z.beendet ? null : (
                <dl className="tabular m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted">Nächster Schritt</dt>
                  <dd className="m-0">{z.naechster}</dd>
                  {z.erwartet ? (
                    <>
                      <dt className="text-muted">Erwartet</dt>
                      <dd className="m-0">{z.erwartet}</dd>
                    </>
                  ) : null}
                  <dt className="text-muted">Kaufpreis fällig</dt>
                  <dd className="m-0">{z.zahlungsText}</dd>
                  {z.risiko ? (
                    <>
                      <dt className="text-muted">Offenes Risiko</dt>
                      <dd className="m-0">{z.risiko}</dd>
                    </>
                  ) : null}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
