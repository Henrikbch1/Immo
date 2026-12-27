import {
  type BefehlDaten,
  checklisteBereit,
  type RundgangSicht,
  type Spielstand,
  STATIONEN,
  type Station,
  type Stelle,
  type StelleSicht,
  spielerSicht,
} from '@immo/sim-core';
import { Link, useParams } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../../komponenten/Dialog.tsx';
import { planAus } from '../../komponenten/grundriss/PlanAnsicht.tsx';
import { knopfPrimaer, knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { STELLEN_NAME, stellenAufzaehlung } from '../../spiel/stellen.ts';
import { FEHLER_TEXTE, flaeche } from '../../spiel/texte.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { gruppen, mentorFrage, stelleText, strichAnsage, zaehler, zweiterBlick } from './ansicht.ts';
import { Ergebnis } from './Ergebnis.tsx';
import { RundgangPlan } from './RundgangPlan.tsx';
import { StellenListe, zeilenId } from './StellenListe.tsx';
import { STATION_NAME } from './texte.ts';

const WEITER: Readonly<Partial<Record<Station, string>>> = {
  DRAUSSEN: 'Weiter ins Haus',
  HAUS: 'Weiter in die Wohnung',
};

/** Rundgang (ZR T8): Du siehst dir das Objekt Stelle für Stelle an und streichst an, was dir auffällt. */
export function Rundgang() {
  const { stand, ladezustand } = useSpiel();
  const { angebotId = '' } = useParams({ strict: false }) as { angebotId?: string };
  if (!stand) return <OhneSpiel titel="Besichtigung" laedt={ladezustand === 'laedt'} />;
  const sicht = Object.hasOwn(stand.angebote, angebotId) ? spielerSicht(stand, angebotId) : null;
  if (!sicht?.rundgang)
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Besichtigung</h1>
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Hier hast du keinen Termin</p>
          <p className="mt-1 mb-0 text-muted">
            {sicht ? 'Buche die Besichtigung im Exposé.' : 'Dieses Angebot gibt es nicht.'}
          </p>
        </div>
        <p className="mt-4 mb-0">
          {sicht ? (
            <ExposeLink id={angebotId} />
          ) : (
            <Link
              to="/spiel/$spielId/markt"
              params={{ spielId: SPIEL_ID } as { spielId: string }}
              className={textLinkZiel}
            >
              Zum Markt
            </Link>
          )}
        </p>
      </div>
    );
  return <MitTermin key={angebotId} stand={stand} sicht={sicht} r={sicht.rundgang} />;
}

function ExposeLink({ id, text = 'Zum Exposé' }: { id: string; text?: string }) {
  return (
    <Link
      to="/spiel/$spielId/markt/$angebotId"
      params={{ spielId: SPIEL_ID, angebotId: id } as { spielId: string; angebotId: string }}
      className={textLinkZiel}
    >
      {text}
    </Link>
  );
}

function MitTermin({
  stand,
  sicht,
  r,
}: {
  stand: Spielstand;
  sicht: ReturnType<typeof spielerSicht>;
  r: RundgangSicht;
}) {
  const befehl = useBefehl();
  const seed = stand.meta.seed;
  const plan = useMemo(() => planAus(seed, sicht), [seed, sicht.id]);
  const [station, setStation] = useState<Station>('DRAUSSEN');
  const [gewaehlt, setGewaehlt] = useState<Stelle | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [frage, setFrage] = useState(false);
  const [ansage, setAnsage] = useState<Stelle | null>(null);
  /** Die letzte Aktion war ein Anstrich: Angesagt wird dann die neue Kostenspanne. */
  const [strich, setStrich] = useState(false);
  const fokus = useRef<string | null>(null);
  const stationTitel = useRef<HTMLHeadingElement>(null);
  const kopf = useRef<HTMLHeadingElement>(null);
  const raster = useRef<HTMLDivElement>(null);

  // Nach jedem Blick bleibt der Fokus auf der Stelle, auch wenn der Knopf „Ansehen“ verschwunden ist.
  useEffect(() => {
    if (!fokus.current) return;
    const el = document.getElementById(fokus.current);
    fokus.current = null;
    el?.focus();
  });

  const los = (daten: BefehlDaten): boolean => {
    const e = befehl(daten);
    setFehler(e.ok ? null : FEHLER_TEXTE[e.fehler.code]);
    return e.ok;
  };
  const id = sicht.id;
  const lernmodus = stand.einstellungen.hilfestufe === 1;
  const art = sicht.objektart;
  const haus = art === 'MFH';

  const zeige = (stelle: Stelle) => {
    setStrich(false);
    setGewaehlt(stelle);
    setAnsage(stelle);
    fokus.current = zeilenId(stelle);
  };
  const ansehen = (s: StelleSicht) => {
    if (s.blick || !r.offen || los({ typ: 'stelleAnsehen', angebotId: id, stelle: s.stelle }))
      zeige(s.stelle);
  };
  const aktionen = {
    ansehen,
    genauer: (s: StelleSicht) => {
      if (los({ typ: 'genauerHinsehen', angebotId: id, stelle: s.stelle })) zeige(s.stelle);
    },
    anstreichen: (s: StelleSicht, an: boolean) => {
      if (los({ typ: 'stelleAnstreichen', angebotId: id, stelle: s.stelle, an })) {
        setGewaehlt(s.stelle);
        setAnsage(s.stelle);
        setStrich(true);
      }
    },
  };
  const beenden = (checkliste = false) => {
    if (!los({ typ: 'rundgangBeenden', angebotId: id, ...(checkliste ? { checkliste: true as const } : {}) }))
      return;
    setFrage(false);
    setGewaehlt(null);
    window.scrollTo?.({ top: 0 });
    // Der Dialog gibt den Fokus an den Knopf zurück, den es nicht mehr gibt.
    setTimeout(() => kopf.current?.focus({ preventScroll: true }), 0);
  };

  const alle = gruppen(r);
  const jetzt = alle.find((g) => g.station === station);
  const naechste = STATIONEN[STATIONEN.indexOf(station) + 1];
  const fehlt = r.stellen.filter((s) => !s.blick);
  const angesagt = r.stellen.find((s) => s.stelle === ansage && s.blick);
  const mentor = lernmodus ? mentorFrage(r) : null;

  return (
    <div className="max-w-6xl">
      <ExposeLink id={id} text="Zurück zum Exposé" />
      <h1 ref={kopf} tabIndex={-1} className="mt-3 mb-1 text-3xl">
        {r.offen ? 'Besichtigung' : 'Deine Besichtigung'}, {haus ? 'Mehrfamilienhaus' : 'Eigentumswohnung'}{' '}
        mit {flaeche(sicht.expose.flaecheM2x100)}
      </h1>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        {r.offen
          ? 'Sieh dir die Stellen an und streiche an, was dir Sorgen macht. Nur Angestrichenes zählt in deine Kostenspanne. Der Termin gilt bis zum Monatsende.'
          : r.selbst
            ? 'Der Termin ist vorbei. Das hast du gesehen und angestrichen.'
            : 'Der Termin ist vorbei. Du bist nach deiner Checkliste gegangen: Jedes Zeichen ist angestrichen, auch die harmlosen.'}
      </p>
      <p className="tabular mt-0 mb-4 text-lg font-medium">{zaehler(r)}</p>
      <p className="sr-only" role="status">
        {angesagt && strich
          ? strichAnsage(angesagt, r, sicht)
          : angesagt
            ? `${STELLEN_NAME[angesagt.stelle]}: ${zweiterBlick(angesagt, art) ?? stelleText(angesagt, sicht)} ${zaehler(r)}.`
            : ''}
      </p>
      {fehler ? (
        <p role="alert" className="mt-0 mb-4 font-medium text-critical">
          {fehler}
        </p>
      ) : null}
      {r.offen && r.gesehen === 0 && checklisteBereit(stand) ? (
        <p className="mt-0 mb-4">
          <button type="button" className={knopfUmriss} onClick={() => beenden(true)}>
            Nach meiner Checkliste besichtigen
          </button>
        </p>
      ) : null}

      <fieldset className="mb-5 flex flex-wrap gap-2 border-0 p-0">
        <legend className="sr-only">Station</legend>
        {alle.map((g) => {
          const n = g.stellen.filter((s) => s.blick).length;
          const an = g.station === station;
          return (
            <button
              key={g.station}
              type="button"
              aria-pressed={an}
              onClick={() => {
                setStation(g.station);
                setGewaehlt(null);
              }}
              className={`min-h-11 flex-1 rounded-bedien border px-3 py-1 mittel:flex-none mittel:px-5 ${
                an
                  ? 'border-primary bg-primary font-semibold text-on-primary'
                  : 'border-border-control bg-raised hover:bg-surface'
              }`}
            >
              {STATION_NAME[g.station]}
              <span className="tabular block text-sm font-normal">
                {n} von {g.stellen.length}
              </span>
            </button>
          );
        })}
      </fieldset>

      <div
        ref={raster}
        className="grid scroll-mt-20 grid-cols-1 items-start gap-6 erweitert:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div className="min-w-0 erweitert:sticky erweitert:top-24">
          <RundgangPlan
            plan={plan}
            r={r}
            station={station}
            gewaehlt={gewaehlt}
            waehle={(stelle) => {
              const s = r.stellen.find((x) => x.stelle === stelle);
              if (s) ansehen(s);
            }}
            sicht={sicht}
          />
        </div>
        <div className="min-w-0">
          <h2 ref={stationTitel} tabIndex={-1} className="mt-0 mb-2 text-xl">
            {STATION_NAME[station]}
          </h2>
          <StellenListe
            stellen={jetzt?.stellen ?? []}
            sicht={sicht}
            erklaeren={lernmodus}
            gewaehlt={gewaehlt}
            {...(r.offen ? { aktionen } : {})}
          />
          <div className="mt-4 flex flex-wrap gap-3">
            {naechste ? (
              <button
                type="button"
                className={r.offen ? knopfPrimaer : knopfUmriss}
                onClick={() => {
                  setStation(naechste);
                  setGewaehlt(null);
                  // Fokus auf die neue Station, aber die neue Zeichnung bleibt im Bild.
                  setTimeout(() => {
                    stationTitel.current?.focus({ preventScroll: true });
                    raster.current?.scrollIntoView?.({ block: 'start' });
                  }, 0);
                }}
              >
                {WEITER[station]}
              </button>
            ) : null}
            {r.offen ? (
              <button
                type="button"
                className={naechste ? knopfUmriss : knopfPrimaer}
                onClick={() => (fehlt.length > 0 ? setFrage(true) : beenden())}
              >
                Rundgang beenden
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <section aria-labelledby="ergebnis-titel" className="mt-8">
        <h2 id="ergebnis-titel" className="mt-0 mb-2 text-xl">
          Mögliche Kosten
        </h2>
        <Ergebnis r={r} sicht={sicht} />
        <p className="mt-3 mb-0">
          <Link to="/lektion/$id" params={{ id: 'l29' }} className={textLink}>
            Lektion: Erst die teuren Gewerke, dann die Wandfarbe
          </Link>
        </p>
      </section>

      <Dialog
        offen={frage}
        onSchliessen={() => setFrage(false)}
        titel="Rundgang beenden?"
        fuss={
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className={knopfUmriss} onClick={() => setFrage(false)}>
              Weiter ansehen
            </button>
            <button type="button" className={knopfPrimaer} onClick={() => beenden()}>
              Rundgang beenden
            </button>
          </div>
        }
      >
        {mentor ? <p className="mt-0 text-lg font-medium">{mentor}</p> : null}
        <p className="m-0 max-w-prose">
          Noch nicht angesehen: {stellenAufzaehlung(fehlt.map((s) => s.stelle).join(','))}. Einen zweiten
          Termin gibt es nicht.
        </p>
      </Dialog>
    </div>
  );
}
