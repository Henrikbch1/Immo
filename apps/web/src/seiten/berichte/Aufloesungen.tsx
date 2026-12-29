import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import type { AufloesungAnsicht, AufloesungsFall } from './aufloesung.ts';

function Fall({ f }: { f: AufloesungsFall }) {
  return (
    <li className="border-t border-border-decor py-5">
      <h3 className="m-0 text-lg">{f.urteil}</h3>
      <p className="mt-0.5 mb-3 max-w-prose text-muted">
        {f.objekt}. {f.verlauf}
      </p>
      <div className="grid gap-x-10 gap-y-4 erweitert:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <dl className="m-0 self-start tabular-nums">
          {f.rechnung.map((z) => (
            <div
              key={z.text}
              className={`flex items-baseline justify-between gap-4 py-1 ${
                z.art === 'summe' ? 'border-t border-border-control font-medium' : ''
              }`}
            >
              <dt>{z.text}</dt>
              <dd className="m-0 whitespace-nowrap">{z.betrag}</dd>
            </div>
          ))}
        </dl>
        <div className="max-w-prose">
          {f.maengel.map((m) => (
            <p key={m.name} className="mt-0 mb-2">
              <strong className="font-semibold">{m.stand}:</strong> {m.name}. {m.text}
            </p>
          ))}
          {f.maengel.length === 0 ? (
            <p className="mt-0 mb-2">Versteckte Mängel gab es keine, es ging allein um den Preis.</p>
          ) : null}
          {f.markt ? <p className="mt-0 mb-2 text-muted">{f.markt}</p> : null}
          <Link
            to="/spiel/$spielId/markt/$angebotId"
            params={{ spielId: SPIEL_ID, angebotId: f.angebotId } as { spielId: string }}
            className={textLinkZiel}
          >
            Exposé und deine Akte ansehen
          </Link>
        </div>
      </div>
    </li>
  );
}

/** Was aus Angeboten wurde, die du geprüft und nicht gekauft hast (Z26 T2): höchstens drei, ein Jahr später, ohne Bedauern. */
export function Aufloesungen({ a }: { a: AufloesungAnsicht }) {
  return (
    <section aria-labelledby="aufloesung-titel" className="mb-8">
      <h2 id="aufloesung-titel" className="mt-0 mb-1 text-xl">
        Was daraus wurde
      </h2>
      {a.einleitung ? <p className="mt-0 mb-3 max-w-prose">{a.einleitung}</p> : null}
      {a.faelle.length > 0 ? (
        <>
          <ul className="m-0 list-none border-b border-border-decor p-0">
            {a.faelle.map((f) => (
              <Fall key={f.angebotId} f={f} />
            ))}
          </ul>
          <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
            Der Wert folgt aus Lage, Miete und Zustand nach den Regeln des Spiels. Beträge sind auf 100
            {'\u00a0'}€ gerundet.
          </p>
        </>
      ) : null}
      {a.ausblick ? <p className="mt-3 mb-0 max-w-prose text-muted">{a.ausblick}</p> : null}
    </section>
  );
}
