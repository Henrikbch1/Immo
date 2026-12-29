import { exposeSatz, LEKTION_TITEL } from '@immo/content';
import {
  EXPOSE_BAUSTEINE,
  type ExposeBlatt,
  type ExposeRunde,
  exposeRunde,
  exposeVariante,
  type RundenMuster,
  rundenErgebnis,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { KleinerPlan } from '../../komponenten/grundriss/KleinerPlan.tsx';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { mangelName } from '../../spiel/gewerk.ts';
import { neuerSeed } from '../../spiel/store.ts';
import { euro, flaeche } from '../../spiel/texte.ts';
import { weltFuerNeuesSpiel } from '../../spiel/welt.ts';
import { exposeUebung } from '../../uebung/fortschritt.ts';
import { uebungStand } from './ansicht.ts';
import { LektionLink, UebungsRahmen } from './UebungsRahmen.tsx';

/** Übung „Zehn Exposés“ (Z26 T4): zehn kurze Blicke, dann die Auflösung mit deinem Muster. */
export function ExposeUebung() {
  useSeitentitel('Zehn Exposés, Übung');
  const [seed, setSeed] = useState(neuerSeed);
  const [antworten, setAntworten] = useState<readonly boolean[]>([]);
  const { letzte } = exposeUebung.speicher.use();
  const stand = uebungStand(letzte, 'Exposés');
  const runde = useMemo(() => exposeRunde(seed, weltFuerNeuesSpiel()), [seed]);
  const titel = useRef<HTMLHeadingElement>(null);
  const n = antworten.length;
  const fertig = n === runde.blaetter.length;
  const angefangen = useRef(false);

  // Nach jeder Entscheidung steht oben ein neues Blatt oder die Auflösung: Der Fokus folgt.
  useEffect(() => {
    if (angefangen.current) titel.current?.focus();
  }, [n, seed]);

  const entscheide = (ansehen: boolean) => {
    angefangen.current = true;
    const neu = [...antworten, ansehen];
    setAntworten(neu);
    if (neu.length === runde.blaetter.length)
      exposeUebung.melde(...runde.blaetter.map((b, i) => b.lohnt === neu[i]));
  };
  const blatt = runde.blaetter[n];
  return (
    <UebungsRahmen
      titel="Zehn Exposés"
      text="Du blätterst durch zehn Wohnungen in einer Stadt. Bei jeder entscheidest du mit einem kurzen Blick, ob du sie dir ansiehst oder weglegst."
      {...(stand && !fertig ? { stand } : {})}
      fuss="Alle Wohnungen sind erfunden und haben mit deinem Spiel nichts zu tun. Preise und Mieten kommen aus demselben Markt wie im Spiel und sind zum Teil geschätzt."
    >
      {blatt ? (
        <>
          <Regel runde={runde} />
          <section aria-labelledby="expose-titel" className="mt-6">
            <h2 id="expose-titel" ref={titel} tabIndex={-1} className="mt-0 mb-2 text-xl outline-none">
              Exposé {n + 1} von {runde.blaetter.length}
            </h2>
            <Blatt b={blatt} seed={seed} />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={`${knopfUmriss} min-w-32`} onClick={() => entscheide(true)}>
                Ansehen
              </button>
              <button type="button" className={`${knopfUmriss} min-w-32`} onClick={() => entscheide(false)}>
                Weglegen
              </button>
              {n > 0 ? (
                <button
                  type="button"
                  className={`${textLinkZiel} border-0 bg-transparent`}
                  onClick={() => setAntworten(antworten.slice(0, -1))}
                >
                  Letzte Entscheidung zurücknehmen
                </button>
              ) : null}
            </div>
          </section>
        </>
      ) : (
        <Aufloesung
          runde={runde}
          antworten={antworten}
          titel={titel}
          onNeu={() => {
            setSeed(neuerSeed());
            setAntworten([]);
          }}
        />
      )}
    </UebungsRahmen>
  );
}

function Regel({ runde }: { runde: ExposeRunde }) {
  return (
    <div className="mt-4 max-w-prose border-l-3 border-l-primary pl-3">
      <p className="m-0">
        Du suchst in <strong className="font-semibold">{runde.region.name}</strong>. Dort lohnt sich ein
        Termin, wenn der Preis höchstens{' '}
        <strong className="tabular font-semibold">{runde.grenze}&nbsp;Monatsmieten</strong> beträgt.
      </p>
      <p className="mt-1 mb-0 text-muted">
        Überschlagen genügt: 500&nbsp;€ Miete tragen einen Preis bis {euro(50_000 * runde.grenze, true)}.
        Keine Wohnung liegt knapp an der Grenze.
      </p>
    </div>
  );
}

function Blatt({ b, seed }: { b: ExposeBlatt; seed: string }) {
  const e = b.angebot.expose;
  const saetze = EXPOSE_BAUSTEINE.filter((x) => e.textBausteine.includes(x));
  return (
    <div className="max-w-2xl rounded-blatt border border-border-control bg-raised p-4 shadow-kante">
      <div className="flex gap-5">
        <KleinerPlan seed={seed} angebot={b.angebot} />
        <div className="min-w-0 grow">
          <p className="m-0 text-lg font-semibold">Eigentumswohnung, {flaeche(e.flaecheM2x100)}</p>
          <p className="tabular m-0 font-display text-2xl font-semibold">{euro(b.angebot.preisCent, true)}</p>
          <dl className="mt-2 mb-0 grid grid-cols-[max-content_1fr] gap-x-5 gap-y-1">
            <dt className="text-muted">Miete im Monat</dt>
            <dd className="tabular m-0">{euro(e.istMieteCent, true)}</dd>
            <dt className="text-muted">Preis je m²</dt>
            <dd className="tabular m-0">{euro(b.jeM2Cent, true)}</dd>
            <dt className="text-muted">Baujahr</dt>
            <dd className="tabular m-0">{e.baujahr}</dd>
          </dl>
        </div>
      </div>
      {saetze.map((x) => (
        <p key={x} className="mt-3 mb-0">
          <q lang="de" className="italic">
            {exposeSatz(x, exposeVariante(seed, b.angebot.id, x))}
          </q>
        </p>
      ))}
    </div>
  );
}

const MUSTER: Readonly<Record<RundenMuster, string>> = {
  ALLES_RICHTIG: 'Du hast dich weder vom Preis noch vom Text ablenken lassen.',
  BILLIG_JE_M2:
    'Ein niedriger Quadratmeterpreis hat dich angelockt. Billig je m² hilft nicht, wenn auch die Miete niedrig ist.',
  TEUER_JE_M2:
    'Ein hoher Quadratmeterpreis hat dich abgeschreckt. Er ist in Ordnung, wenn die Miete dazu passt.',
  ZU_GROSSZUEGIG: 'Du siehst dir eher zu viel an. Jeder Termin kostet Zeit, die dir bei den guten fehlt.',
  ZU_STRENG: 'Du legst eher zu schnell weg. Rechne kurz nach, bevor du eine Wohnung aussortierst.',
  KEINS: 'Ein Muster zeigen deine Fehler nicht.',
};

const zahlwort = [
  'keiner',
  'einer',
  'zwei',
  'drei',
  'vier',
  'fünf',
  'sechs',
  'sieben',
  'acht',
  'neun',
  'allen',
];

export function verdecktText(runde: ExposeRunde): string {
  const mit = runde.blaetter.filter((b) => b.verdeckt.length > 0);
  if (mit.length === 0) return 'In dieser Runde hat kein Verkäufer etwas verschwiegen. Das ist selten.';
  const namen = [...new Set(mit.flatMap((b) => b.verdeckt))].map((c) =>
    c === 'GEWERK' ? 'Reparaturstau' : mangelName(c).split(',')[0],
  );
  return `Bei ${zahlwort[mit.length]} der zehn Wohnungen steht etwas nicht im Exposé: ${namen.join(', ')}. Das siehst du erst bei der Besichtigung und in den Unterlagen.`;
}

function Aufloesung({
  runde,
  antworten,
  titel,
  onNeu,
}: {
  runde: ExposeRunde;
  antworten: readonly boolean[];
  titel: React.RefObject<HTMLHeadingElement | null>;
  onNeu: () => void;
}) {
  const e = rundenErgebnis(runde, antworten);
  const zeilen = runde.blaetter
    .map((b, i) => ({ b, nr: i + 1, ansehen: antworten[i] === true }))
    .sort((x, y) => x.b.monatsmieten - y.b.monatsmieten);
  const erste = zeilen.findIndex((z) => !z.b.lohnt);
  return (
    <section aria-labelledby="aufloesung-titel" className="mt-6">
      <h2 id="aufloesung-titel" ref={titel} tabIndex={-1} className="mt-0 mb-1 text-2xl outline-none">
        {e.richtig === runde.blaetter.length ? 'Alle zehn' : `${e.richtig} von ${runde.blaetter.length}`}{' '}
        richtig einsortiert
      </h2>
      <p className="mt-0 max-w-prose text-lg">{MUSTER[e.muster]}</p>
      <table className="mt-4 w-full max-w-2xl border-collapse">
        <caption className="mb-1 text-left text-muted">
          Sortiert nach Preis in Monatsmieten, die günstigsten zuerst
        </caption>
        <thead>
          <tr className="border-b border-border-control text-left text-sm">
            <th scope="col" className="py-2 pr-2 font-semibold">
              Exposé
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              Monatsmieten
            </th>
            <th scope="col" className="hidden px-2 py-2 text-right font-semibold mittel:table-cell">
              Preis je m²
            </th>
            <th scope="col" className="hidden px-2 py-2 text-right font-semibold mittel:table-cell">
              Bruttorendite
            </th>
            <th scope="col" className="py-2 pl-4 font-semibold">
              Du
            </th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z, i) => (
            <Fragment key={z.nr}>
              {i === erste ? (
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={5}
                    className="border-y-2 border-y-fg py-1.5 text-left text-sm font-semibold"
                  >
                    Grenze: {runde.grenze}&nbsp;Monatsmieten. Was danach kommt, ist für seine Miete zu teuer.
                  </th>
                </tr>
              ) : null}
              <tr className="border-b border-border-decor align-baseline">
                <th scope="row" className="py-2 pr-2 text-left font-normal">
                  Nr.&nbsp;{z.nr}, {flaeche(z.b.angebot.expose.flaecheM2x100)}
                </th>
                <td className="tabular px-2 py-2 text-right">{Math.round(z.b.monatsmieten)}</td>
                <td className="tabular hidden px-2 py-2 text-right mittel:table-cell">
                  {euro(z.b.jeM2Cent, true)}
                </td>
                <td className="tabular hidden px-2 py-2 text-right mittel:table-cell">
                  {formatProzentAusBp(z.b.renditeBp, 1)}
                </td>
                <td className={`py-2 pl-4 ${z.ansehen === z.b.lohnt ? '' : 'font-semibold text-critical'}`}>
                  {z.ansehen ? 'angesehen' : 'weggelegt'}
                  {z.ansehen === z.b.lohnt ? '' : z.b.lohnt ? ', hätte gepasst' : ', passt nicht'}
                </td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
      <h3 className="mt-6 mb-1 text-lg">Was kein Exposé verrät</h3>
      <p className="mt-0 mb-3 max-w-prose">{verdecktText(runde)}</p>
      <p className="mt-0 mb-5 max-w-prose">
        Der schnelle Blick sagt dir nur, ob Miete und Preis zusammenpassen. Wie es weitergeht, zeigt die
        Lektion <LektionLink id="l02" titel={LEKTION_TITEL.l02 ?? 'Zweimal Bierdeckel'} />.
      </p>
      <button type="button" className={knopfPrimaer} onClick={onNeu}>
        Neue Runde
      </button>
    </section>
  );
}
