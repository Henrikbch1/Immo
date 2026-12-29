import { Link, useParams } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { Beurkundung, KaufLink } from './Beurkundung.tsx';
import { type Notartermin, notartermin, type VertragsAbschnitt } from './notar.ts';

/** Notartermin (Z27 T4): Der Vertrag wird Abschnitt für Abschnitt vorgelesen, du fragst nach, am Ende unterschreibst du oder gehst. */
export function Notar() {
  const { stand, ladezustand } = useSpiel();
  const { dealId } = useParams({ strict: false }) as { dealId?: string };
  if (!stand) return <OhneSpiel titel="Notartermin" laedt={ladezustand === 'laedt'} />;
  const n = notartermin(stand, dealId ?? '', weltDerApp());
  return (
    <div className="max-w-5xl">
      {n ? (
        <KaufLink dealId={n.t.dealId} className={`${textLinkZiel} mb-3 min-h-11`}>
          Zum Kauf
        </KaufLink>
      ) : null}
      <h1 className="mt-0 mb-1 text-3xl">{n ? `Kaufvertrag: ${n.t.titel}` : 'Notartermin'}</h1>
      {n && n.abschnitte.length > 0 ? <Vertrag key={n.lage} n={n} /> : <OhneVertrag n={n} />}
    </div>
  );
}

function OhneVertrag({ n }: { n: Notartermin | null }) {
  return (
    <div className="mt-3 max-w-2xl rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">
        {n?.lage === 'BEENDET' ? 'Dieser Kauf ist zu Ende' : 'Noch kein Vertrag'}
      </p>
      <p className="mt-1 mb-0 text-muted">
        {n === null
          ? 'Diesen Kauf gibt es in deinem Spiel nicht.'
          : n.lage === 'BEENDET'
            ? 'Es wurde kein Vertrag unterschrieben.'
            : 'Der Notar schreibt den Entwurf, sobald ihr euch über den Preis einig seid. Dann kannst du ihn hier lesen.'}
      </p>
      {n === null ? (
        <p className="mt-3 mb-0">
          <Link to="/spiel/$spielId/markt/kaeufe" params={{ spielId: SPIEL_ID }} className={textLink}>
            Zu deinen Käufen
          </Link>
        </p>
      ) : null}
    </div>
  );
}

function Vertrag({ n }: { n: Notartermin }) {
  const termin = n.lage === 'TERMIN';
  const letzter = n.abschnitte.length - 1;
  const [bis, setBis] = useState(termin ? 0 : letzter);
  const fertig = bis >= letzter;
  const neu = useRef<HTMLHeadingElement>(null);
  const gelesen = useRef(bis);

  // Beim Weiterlesen springt der Fokus auf den neuen Abschnitt, damit Tastatur und Vorleseprogramm dort weitermachen.
  useEffect(() => {
    if (bis === gelesen.current) return;
    gelesen.current = bis;
    neu.current?.focus();
  }, [bis]);

  return (
    <>
      <p className="mt-0 mb-6 max-w-prose text-lg">
        {termin
          ? 'Der Notar liest den Vertrag vor. Frag nach, sobald etwas unklar ist, dafür ist er da.'
          : `Unterschrieben im ${n.unterschrieben}. An diesen Vertrag seid ihr beide gebunden.`}
      </p>
      <ol className="m-0 list-none p-0">
        {n.abschnitte.slice(0, bis + 1).map((a, i) => (
          <Abschnitt key={a.id} nr={i + 1} a={a} titelRef={i === bis ? neu : undefined} />
        ))}
      </ol>
      {!fertig ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-control pt-5">
          <button type="button" className={knopfPrimaer} onClick={() => setBis(bis + 1)}>
            Weiter vorlesen
          </button>
          <button
            type="button"
            className={`${textLink} min-h-11 cursor-pointer border-0 bg-transparent p-0`}
            onClick={() => setBis(letzter)}
          >
            Alles auf einmal zeigen
          </button>
          <span className="text-sm text-muted">
            Abschnitt {bis + 1} von {n.abschnitte.length}
          </span>
        </div>
      ) : termin ? (
        <Unterschrift n={n} />
      ) : (
        <p className="m-0 border-t border-border-control pt-5">
          <KaufLink dealId={n.t.dealId} className={knopfUmriss}>
            Wie es jetzt weitergeht
          </KaufLink>
        </p>
      )}
    </>
  );
}

function Abschnitt({
  nr,
  a,
  titelRef,
}: {
  nr: number;
  a: VertragsAbschnitt;
  titelRef?: React.Ref<HTMLHeadingElement> | undefined;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-3 border-t border-border-decor py-5 erweitert:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div>
        <h2 ref={titelRef} tabIndex={-1} className="mt-0 mb-2 text-xl outline-none">
          <span className="text-muted">§ {nr}</span> {a.titel}
        </h2>
        {a.absaetze.map((x) => (
          <p key={x} className="mt-0 mb-2 max-w-prose">
            {x}
          </p>
        ))}
        {a.posten ? (
          <ul className="m-0 max-w-prose list-none p-0">
            {a.posten.map((p) => (
              <li
                key={p.text}
                className="flex justify-between gap-4 border-b border-border-decor py-1.5 first:border-t"
              >
                <span>{p.text}</span>
                <span className="tabular whitespace-nowrap">{euro(p.cent, true)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <details className="mt-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-primary underline hover:no-underline">
            {a.frage}
          </summary>
          <p className="mt-1 mb-0 max-w-prose border-l-2 border-primary pl-4">
            <span className="block text-sm text-muted">Der Notar antwortet:</span>„{a.antwort}“
          </p>
        </details>
      </div>
      {a.hinweis ? (
        <p className="m-0 text-sm text-muted erweitert:pt-1.5">
          <span className="block font-medium text-fg">Für dich</span>
          {a.hinweis}
        </p>
      ) : null}
    </li>
  );
}

function Unterschrift({ n }: { n: Notartermin }) {
  return (
    <section aria-labelledby="unterschrift-titel" className="border-t-2 border-border-control pt-5">
      <h2 id="unterschrift-titel" className="mt-0 mb-1 text-xl">
        Unterschreiben?
      </h2>
      <p className="mt-0 mb-3 max-w-prose">
        Mit deiner Unterschrift bist du gebunden, danach gibt es keinen Rückzieher mehr. Gehst du jetzt,
        kostet dich das im Spiel nichts, und der Termin bleibt bis zum Ende der Frist offen.
      </p>
      {n.t.risiken.length > 0 ? (
        <>
          <h3 className="mt-0 mb-1 text-base font-medium">Vorher bedenken</h3>
          <ul className="mt-0 mb-4 max-w-prose list-disc space-y-1 pl-5">
            {n.t.risiken.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {n.t.beurkundenMoeglich ? <Beurkundung dealId={n.t.dealId} /> : null}
        <KaufLink dealId={n.t.dealId} className={knopfUmriss}>
          Gehen, ohne zu unterschreiben
        </KaufLink>
      </div>
    </section>
  );
}
