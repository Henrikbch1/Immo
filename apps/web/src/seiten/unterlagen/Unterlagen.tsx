import {
  type AngebotSicht,
  type BefehlDaten,
  type DokumenteSicht,
  type DokumentSicht,
  dokumenteSicht,
  type Spielstand,
  type StelleImBlatt,
  spielerSicht,
  stapelChecklisteBereit,
} from '@immo/sim-core';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../../komponenten/Dialog.tsx';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE, flaeche } from '../../spiel/texte.ts';
import { dokumentName } from '../../spiel/unterlagen.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { anstriche, eintragText, naechstes, stapelZaehler, stellenName } from './ansicht.ts';
import { Bilanz } from './Bilanz.tsx';
import { Blatt } from './Blatt.tsx';
import { inAdresse, type UnterlagenSuche } from './suche.ts';

/** Unterlagen lesen (S-13c, Z25 T7): Du gehst den Stapel durch und streichst an, was für deinen Kauf zählt. */
export function Unterlagen({ suche }: { suche: UnterlagenSuche }) {
  const { stand, ladezustand } = useSpiel();
  const { angebotId = '' } = useParams({ strict: false }) as { angebotId?: string };
  if (!stand) return <OhneSpiel titel="Unterlagen" laedt={ladezustand === 'laedt'} />;
  const sicht = Object.hasOwn(stand.angebote, angebotId) ? spielerSicht(stand, angebotId) : null;
  const d = sicht ? dokumenteSicht(stand, angebotId) : null;
  if (!sicht || !d)
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Unterlagen</h1>
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Hier liegen keine Unterlagen</p>
          <p className="mt-1 mb-0 text-muted">
            {sicht ? 'Fordere sie im Exposé an.' : 'Dieses Angebot gibt es nicht.'}
          </p>
        </div>
        <p className="mt-4 mb-0">
          {sicht ? (
            <ExposeLink id={angebotId} text="Zum Exposé" />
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
  return <MitStapel key={angebotId} stand={stand} sicht={sicht} d={d} suche={suche} />;
}

function ExposeLink({ id, text }: { id: string; text: string }) {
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

function einleitung(d: DokumenteSicht, haus: boolean): string {
  if (!d.selbst)
    return `Deine Checkliste ist die Unterlagen durchgegangen. Was sie belegt, steht im Exposé. ${
      haus ? 'Die laufenden Kosten' : 'Hausgeld, Rücklage und die letzte Mieterhöhung'
    } findet nur, wer selbst liest.`;
  if (!d.offen) return 'Der Stapel ist abgeschlossen. Was du angestrichen hast, steht jetzt in deiner Akte.';
  const zweck = 'Streiche an, was für deinen Kauf zählt. Nur Angestrichenes kommt in deine Akte.';
  return d.dokumente.some((x) => x.gelesen)
    ? `${zweck} Der Stapel bleibt liegen, bis du ihn abschließt.`
    : `${zweck} Öffnest du bis zum Monatsende kein Dokument, geht deine Checkliste die Unterlagen durch.`;
}

const eintragId = (art: string) => `dokument-${inAdresse(art)}`;

function MitStapel({
  stand,
  sicht,
  d,
  suche,
}: {
  stand: Spielstand;
  sicht: AngebotSicht;
  d: DokumenteSicht;
  suche: UnterlagenSuche;
}) {
  const befehl = useBefehl();
  const navigate = useNavigate();
  const [fehler, setFehler] = useState<string | null>(null);
  const [frage, setFrage] = useState(false);
  const [strich, setStrich] = useState<{ id: string; ansage: string } | null>(null);
  const kopf = useRef<HTMLHeadingElement>(null);
  const titel = useRef<HTMLHeadingElement>(null);
  const seite = useRef<HTMLDivElement>(null);
  /** Wohin der Fokus geht, sobald die neue Ansicht steht: aufs Blatt oder zurück auf den Eintrag im Stapel. */
  const ziel = useRef<'blatt' | string | null>(null);

  const id = sicht.id;
  const haus = sicht.objektart === 'MFH';
  const lernmodus = stand.einstellungen.hilfestufe === 1;
  // Ein Dokument aus der Adresse, das du noch nicht geöffnet hast, bleibt zu: Öffnen ist deine Entscheidung.
  const aktiv = d.dokumente.find((x) => inAdresse(x.art) === suche.dokument && x.blatt) ?? null;
  const ungeoeffnet = d.dokumente.filter((x) => !x.gelesen);
  const begonnen = ungeoeffnet.length < d.dokumente.length;
  const folgt = aktiv ? naechstes(d, aktiv.art) : null;
  const zahl = d.dokumente.reduce((n, x) => n + anstriche(x).length, 0);

  useEffect(() => {
    const z = ziel.current;
    if (!z) return;
    ziel.current = null;
    if (z === 'blatt') {
      titel.current?.focus({ preventScroll: true });
      seite.current?.scrollIntoView?.({ block: 'start' });
    } else document.getElementById(z)?.focus();
  }, [aktiv?.art]);

  const los = (daten: BefehlDaten): boolean => {
    const e = befehl(daten);
    setFehler(e.ok ? null : FEHLER_TEXTE[e.fehler.code]);
    return e.ok;
  };
  const zeige = (dokument?: string) =>
    navigate({
      to: '/spiel/$spielId/markt/$angebotId/unterlagen',
      params: { spielId: SPIEL_ID, angebotId: id } as { spielId: string; angebotId: string },
      search: dokument ? { dokument } : {},
      resetScroll: false,
    });
  const oeffne = (x: DokumentSicht) => {
    if (!x.blatt && !los({ typ: 'dokumentLesen', angebotId: id, art: x.art })) return;
    setStrich(null);
    ziel.current = 'blatt';
    void zeige(inAdresse(x.art));
  };
  const streicheAn = (s: StelleImBlatt, an: boolean) => {
    if (!aktiv || !los({ typ: 'dokumentAnstreichen', angebotId: id, stelle: s.id, an })) return;
    setStrich({
      id: an ? s.id : '',
      ansage: `${stellenName(aktiv, s)}: ${an ? 'angestrichen' : 'Anstrich entfernt'}.`,
    });
  };
  const schliesseAb = (checkliste = false) => {
    if (!los({ typ: 'dokumenteAbschliessen', angebotId: id, ...(checkliste ? { checkliste: true } : {}) }))
      return;
    setFrage(false);
    setStrich(null);
    void zeige();
    window.scrollTo?.({ top: 0 });
    // Der Dialog gibt den Fokus an den Knopf zurück, den es nicht mehr gibt.
    setTimeout(() => kopf.current?.focus({ preventScroll: true }), 0);
  };

  return (
    <div className="max-w-6xl">
      <ExposeLink id={id} text="Zurück zum Exposé" />
      <h1 ref={kopf} tabIndex={-1} className="mt-3 mb-1 text-3xl">
        {d.offen ? 'Unterlagen' : 'Deine Unterlagen'}, {haus ? 'Mehrfamilienhaus' : 'Eigentumswohnung'} mit{' '}
        {flaeche(sicht.expose.flaecheM2x100)}
      </h1>
      <p className={`mt-0 mb-5 max-w-prose text-muted ${aktiv ? 'hidden erweitert:block' : ''}`}>
        {einleitung(d, haus)}
      </p>
      <p className="sr-only" role="status">
        {strich?.ansage}
      </p>
      {fehler ? (
        <p role="alert" className="mt-0 mb-4 font-medium text-critical">
          {fehler}
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-x-10 gap-y-8 erweitert:grid-cols-[17rem_minmax(0,1fr)]">
        <section
          aria-labelledby="stapel-titel"
          className={`min-w-0 erweitert:sticky erweitert:top-24 ${
            aktiv ? 'hidden erweitert:block' : d.offen ? '' : 'order-2 erweitert:order-none'
          }`}
        >
          <h2 id="stapel-titel" className="mt-0 mb-1 text-xl">
            Der Stapel
          </h2>
          {d.selbst ? <p className="tabular mt-0 mb-3 text-muted">{stapelZaehler(d)}</p> : null}
          <ul className="m-0 list-none border-t border-border-decor p-0">
            {d.dokumente.map((x) => {
              const an = aktiv?.art === x.art;
              const inhalt = (
                <>
                  <span className={`block ${an ? 'font-semibold' : 'font-medium'}`}>
                    {dokumentName(x.art, haus)}
                  </span>
                  <span className="block text-sm font-normal text-muted">{eintragText(x, d)}</span>
                </>
              );
              return (
                <li key={x.art} className="border-b border-border-decor">
                  {d.offen || x.blatt ? (
                    <button
                      type="button"
                      id={eintragId(x.art)}
                      aria-current={an ? 'page' : undefined}
                      onClick={() => oeffne(x)}
                      className={`block min-h-14 w-full cursor-pointer border-0 border-l-4 bg-transparent py-2 pl-3 text-left hover:bg-surface ${
                        an ? 'border-l-primary bg-surface' : 'border-l-transparent'
                      }`}
                    >
                      {inhalt}
                    </button>
                  ) : (
                    <div className="border-l-4 border-l-transparent py-2 pl-3">{inhalt}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {d.offen ? (
            <div className="mt-4 flex flex-wrap gap-3">
              {begonnen ? (
                <button
                  type="button"
                  className={ungeoeffnet.length === 0 ? knopfPrimaer : knopfUmriss}
                  onClick={() => setFrage(true)}
                >
                  Stapel abschließen
                </button>
              ) : stapelChecklisteBereit(stand) ? (
                <button type="button" className={knopfUmriss} onClick={() => schliesseAb(true)}>
                  Nach meiner Checkliste abarbeiten
                </button>
              ) : null}
            </div>
          ) : null}
        </section>

        <div ref={seite} className="min-w-0 scroll-mt-20">
          {aktiv ? (
            <>
              <p className="mt-0 mb-3 erweitert:hidden">
                <button
                  type="button"
                  className={`${textLinkZiel} cursor-pointer border-0 bg-transparent p-0`}
                  onClick={() => {
                    ziel.current = eintragId(aktiv.art);
                    void zeige();
                  }}
                >
                  Zurück zum Stapel
                </button>
              </p>
              <Blatt
                key={aktiv.art}
                d={aktiv}
                stand={stand}
                angebotId={id}
                haus={haus}
                flaecheM2x100={sicht.expose.flaecheM2x100}
                titelRef={titel}
                neu={strich?.id ?? null}
                {...(d.offen ? { onAnstreichen: streicheAn } : {})}
              />
              <div className="mt-5 flex flex-wrap gap-3">
                {folgt ? (
                  <button
                    type="button"
                    className={d.offen && ungeoeffnet.length > 0 ? knopfPrimaer : knopfUmriss}
                    onClick={() => oeffne(folgt)}
                  >
                    Nächstes Dokument
                  </button>
                ) : null}
                {d.offen && ungeoeffnet.length === 0 ? (
                  <button
                    type="button"
                    className={`${knopfPrimaer} erweitert:hidden`}
                    onClick={() => setFrage(true)}
                  >
                    Stapel abschließen
                  </button>
                ) : null}
                {d.offen ? null : (
                  <button type="button" className={knopfUmriss} onClick={() => void zeige()}>
                    Zur Auflösung
                  </button>
                )}
              </div>
            </>
          ) : d.offen ? (
            <div className="hidden border border-dashed border-border-control p-8 erweitert:block">
              <p className="m-0 text-lg font-medium">Noch liegt kein Dokument offen</p>
              <p className="mt-1 mb-0 max-w-prose text-muted">
                Such dir links eines aus. Sobald du es öffnest, liest du selbst, und deine Checkliste springt
                nicht mehr ein.
              </p>
            </div>
          ) : d.selbst ? (
            <Bilanz d={d} haus={haus} entschieden={d.dokumente.some((x) => x.blatt && !x.gelesen)} />
          ) : null}
        </div>
      </div>

      <Dialog
        offen={frage}
        onSchliessen={() => setFrage(false)}
        titel="Stapel abschließen?"
        fuss={
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className={knopfUmriss} onClick={() => setFrage(false)}>
              Weiter lesen
            </button>
            <button type="button" className={knopfPrimaer} onClick={() => schliesseAb()}>
              Stapel abschließen
            </button>
          </div>
        }
      >
        {ungeoeffnet.length > 0 ? (
          <>
            <p className="mt-0 mb-1 text-lg font-medium">
              {ungeoeffnet.length === 1
                ? 'Ein Dokument hast du nicht geöffnet:'
                : `${ungeoeffnet.length} Dokumente hast du nicht geöffnet:`}
            </p>
            <ul className="mt-0 mb-4 list-disc pl-5">
              {ungeoeffnet.map((x) => (
                <li key={x.art}>{dokumentName(x.art, haus)}</li>
              ))}
            </ul>
          </>
        ) : null}
        <p className="mt-0 mb-3 max-w-prose">
          {zahl === 0
            ? 'Du hast nichts angestrichen. In deiner Akte steht dann nur, dass du gelesen hast.'
            : `${zahl === 1 ? 'Dein Anstrich kommt' : `Deine ${zahl} Anstriche kommen`} in deine Akte, alles andere nicht.`}
        </p>
        <p className="m-0 max-w-prose">
          {zahl > 0
            ? 'Danach siehst du, was sie wert sind, und kannst nichts mehr ändern.'
            : 'Danach kannst du nichts mehr anstreichen.'}{' '}
          {lernmodus
            ? 'Wichtige Stellen, die du überlesen hast, siehst du dann auch. Im Lernmodus kommen sie trotzdem in deine Akte.'
            : 'Was du überlesen hast, erfährst du erst nach dem Kauf oder wenn das Angebot weg ist.'}
        </p>
      </Dialog>
    </div>
  );
}
