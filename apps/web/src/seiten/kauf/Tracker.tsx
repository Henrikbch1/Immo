import { Link, useParams } from '@tanstack/react-router';
import { Check, Circle, CircleDot, History, OctagonAlert, Slash } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Dialog } from '../../komponenten/Dialog.tsx';
import { knopfKritisch, knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { Pruefschritt } from '../../komponenten/Pruefschritt.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import {
  beurkundungsPruefung,
  type SchrittStatus,
  STATUS_TEXT,
  type TrackerAnsicht,
  type TrackerSchritt,
  trackerAnsicht,
} from './ansicht.ts';
import { Verhandlung } from './Verhandlung.tsx';
import { Zahlungsplan } from './Zahlungsplan.tsx';

const ICON: Readonly<Record<SchrittStatus, typeof Check>> = {
  ERLEDIGT: Check,
  AKTIV: CircleDot,
  WARTET: Circle,
  BLOCKIERT: OctagonAlert,
  ENTFAELLT: Slash,
};

/** S-19 Kaufabwicklungs-Tracker: neun Schritte als geordnete Liste, rechts der Zahlungsplan. */
export function Tracker() {
  const { stand, ladezustand } = useSpiel();
  const { dealId } = useParams({ strict: false }) as { dealId?: string };
  if (!stand) return <OhneSpiel titel="Kauf" laedt={ladezustand === 'laedt'} />;
  const t = trackerAnsicht(stand, dealId ?? '', weltDerApp());
  if (!t) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Kauf</h1>
        <p className="text-muted">Diesen Kauf gibt es in deinem Spiel nicht.</p>
        <Link to="/spiel/$spielId/markt/kaeufe" params={{ spielId: SPIEL_ID }} className={textLink}>
          Zu deinen Käufen
        </Link>
      </div>
    );
  }
  return <TrackerMitSpiel t={t} lernmodus={stand.einstellungen.hilfestufe === 1} />;
}

function TrackerMitSpiel({ t, lernmodus }: { t: TrackerAnsicht; lernmodus: boolean }) {
  const { stand } = useSpiel();
  const fuehreAus = useBefehl();
  const [pruefOffen, setPruefOffen] = useState(false);
  const [abbruchOffen, setAbbruchOffen] = useState(false);
  const [erwartung, setErwartung] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);
  const pruefung = stand ? beurkundungsPruefung(stand, t.dealId, weltDerApp()) : null;
  const vorschau = useVorschau(
    pruefOffen
      ? {
          typ: 'beurkunden',
          dealId: t.dealId,
          ...(erwartung.trim() ? { erwartungText: erwartung.trim() } : {}),
        }
      : null,
  );
  const beendet = t.phase === 'ABGEBROCHEN' || t.phase === 'VERLOREN';

  const beurkunden = () => {
    const r = fuehreAus({
      typ: 'beurkunden',
      dealId: t.dealId,
      ...(erwartung.trim() ? { erwartungText: erwartung.trim() } : {}),
    });
    if (!r.ok) setFehler(FEHLER_TEXTE[r.fehler.code]);
    else {
      setFehler(null);
      setPruefOffen(false);
      setErwartung('');
    }
  };
  const abbrechen = () => {
    const r = fuehreAus({ typ: 'dealAbbrechen', dealId: t.dealId });
    if (!r.ok) setFehler(FEHLER_TEXTE[r.fehler.code]);
    else {
      setFehler(null);
      setAbbruchOffen(false);
    }
  };
  const jetzt = t.schritte.find((x) => x.id === t.aktiv);
  const jetztAktion =
    t.aktiv === 'BEURKUNDUNG' && t.beurkundenMoeglich ? (
      <button
        type="button"
        className={knopfPrimaer}
        onClick={() => {
          setFehler(null);
          setPruefOffen(true);
        }}
      >
        {pruefung?.aktionText ?? 'Kaufvertrag beurkunden'}
      </button>
    ) : null;
  const zusageStatus = t.schritte.find((x) => x.id === 'ZUSAGE')?.status;
  const zusageAktion =
    zusageStatus !== 'ERLEDIGT' && !beendet ? (
      <Link
        to="/spiel/$spielId/finanzen/anfrage"
        params={{ spielId: SPIEL_ID }}
        search={{ deal: t.dealId, schritt: 1 }}
        className={knopfUmriss}
      >
        Finanzierung anfragen
      </Link>
    ) : null;
  const beurkundenFehler = vorschau && !vorschau.ok ? vorschau.fehler[0] : undefined;

  return (
    <div className="max-w-6xl">
      <Link
        to="/spiel/$spielId/markt/kaeufe"
        params={{ spielId: SPIEL_ID }}
        className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
      >
        Zu deinen Käufen
      </Link>
      <header className="mb-5">
        <h1 className="mt-0 mb-1 text-3xl">Kauf: {t.titel}</h1>
        <p role="status" className="m-0 text-lg">
          {t.statusZeile}
        </p>
        {t.miete && !beendet ? <p className="mt-2 mb-0 max-w-prose text-muted">{t.miete}</p> : null}
      </header>

      {t.phase === 'VERHANDLUNG' && stand ? (
        <Verhandlung stand={stand} t={t} />
      ) : jetzt && !beendet ? (
        <section
          aria-labelledby="jetzt-titel"
          className="mb-6 rounded-blatt border-2 border-primary bg-surface p-4"
        >
          <h2 id="jetzt-titel" className="mt-0 mb-1 text-xl">
            Jetzt dran: {jetzt.titel}
          </h2>
          <p className="tabular mt-0 mb-1 text-sm text-muted">
            Status: aktiv. Erwartet: {jetzt.zeit}. Akteur: {jetzt.akteur}.
          </p>
          <p className="tabular mt-0 mb-0 max-w-prose">{jetzt.stand}</p>
          {jetztAktion ? <div className="mt-3">{jetztAktion}</div> : null}
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 erweitert:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="schritte-titel" className="min-w-0">
          <h2 id="schritte-titel" className="mt-0 mb-3 text-xl">
            Schritte
          </h2>
          <ol aria-labelledby="schritte-titel" className="m-0 list-none space-y-2 p-0">
            {t.schritte.map((x, i) => (
              <Schritt
                key={x.id}
                nr={i + 1}
                x={x}
                aktiv={t.phase !== 'VERHANDLUNG' && t.aktiv === x.id}
                lernmodus={lernmodus}
                aktion={x.id === 'ZUSAGE' ? zusageAktion : null}
              />
            ))}
          </ol>
          {fehler && !pruefOffen && !abbruchOffen ? (
            <p role="alert" className="mt-3 mb-0 font-medium text-critical">
              {fehler}
            </p>
          ) : null}
        </section>

        <aside className="min-w-0 space-y-6" aria-label="Zahlungen, Risiken und Rücktritt">
          <Zahlungsplan t={t} />
          {t.risiken.length > 0 ? (
            <section aria-labelledby="risiken-titel">
              <h2 id="risiken-titel" className="mt-0 mb-2 text-xl">
                Risiken
              </h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {t.risiken.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {!beendet && t.phase !== 'BESTAND' ? (
            <section aria-labelledby="ruecktritt-titel">
              <h2 id="ruecktritt-titel" className="mt-0 mb-2 text-xl">
                Zurücktreten
              </h2>
              <p className="mt-0 mb-3 text-muted">{t.abbrechenGrund}</p>
              {t.abbrechenMoeglich ? (
                <button
                  type="button"
                  className={knopfUmriss}
                  onClick={() => {
                    setFehler(null);
                    setAbbruchOffen(true);
                  }}
                >
                  Vom Kauf zurücktreten
                </button>
              ) : null}
            </section>
          ) : null}
        </aside>
      </div>

      <Pruefschritt
        offen={pruefOffen}
        onSchliessen={() => setPruefOffen(false)}
        frage={pruefung?.frage ?? 'Kaufvertrag beurkunden?'}
        zusammenfassung={pruefung?.zusammenfassung ?? []}
        vorschau={vorschau}
        offenePunkte={[
          ...(pruefung?.offenePunkte.map((text) => ({ text })) ?? []),
          ...(beurkundenFehler ? [{ text: FEHLER_TEXTE[beurkundenFehler.code] }] : []),
        ]}
        aktionText={pruefung?.aktionText ?? 'Kaufvertrag beurkunden'}
        onBestaetigen={beurkunden}
        fehler={fehler}
        erwartung={{ wert: erwartung, onChange: setErwartung }}
      />

      <Dialog
        offen={abbruchOffen}
        onSchliessen={() => setAbbruchOffen(false)}
        titel="Vom Kauf zurücktreten?"
        fuss={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-startfokus
              className={knopfUmriss}
              onClick={() => setAbbruchOffen(false)}
            >
              Den Kauf behalten
            </button>
            <button type="button" className={knopfKritisch} onClick={abbrechen}>
              Kauf abbrechen
            </button>
          </div>
        }
      >
        <p className="mt-0">
          Du trittst vom Kauf zurück. Das kostet dich nichts, aber das Angebot kann danach weg sein.
        </p>
        {fehler ? (
          <p role="alert" className="mb-0 font-medium text-critical">
            {fehler}
          </p>
        ) : null}
      </Dialog>
    </div>
  );
}

function Schritt({
  nr,
  x,
  aktiv,
  lernmodus,
  aktion,
}: {
  nr: number;
  x: TrackerSchritt;
  aktiv: boolean;
  lernmodus: boolean;
  aktion: ReactNode;
}) {
  const Icon = ICON[x.status];
  // Aktive oder blockierte Schritte stehen aufgeklappt, alle anderen sind eine Zeile mit Details auf Wunsch.
  const offen = aktiv || x.status === 'BLOCKIERT';
  const kopf = (
    <span className="flex min-w-0 flex-1 items-start gap-3">
      <Icon aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {nr}. {x.titel}
        </span>
        <span className="tabular block text-sm text-muted">
          <span className="sr-only">Status: </span>
          {STATUS_TEXT[x.status]}
          <span className="sr-only">. {x.status === 'ERLEDIGT' ? 'Stand' : 'Erwartet'}: </span>
          <span aria-hidden>, </span>
          {x.zeit}
        </span>
        {x.abweichung ? (
          <span className="mt-1 flex items-start gap-1 text-sm font-normal">
            <History aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
            <span>Änderung: {x.abweichung}</span>
          </span>
        ) : null}
      </span>
    </span>
  );
  const koerper = (
    <div className="mt-2 ml-8">
      <p className="m-0 text-sm text-muted">Akteur: {x.akteur}</p>
      <p className="tabular mt-1 mb-0">{x.stand}</p>
      {x.kosten ? <p className="tabular mt-1 mb-0 text-sm">Kosten: {x.kosten}</p> : null}
      <details className="mt-2 text-sm" open={lernmodus}>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-primary underline">
          Was passiert hier?
        </summary>
        <p className="mt-1 mb-0 max-w-prose text-muted">{x.warum}</p>
      </details>
      {aktion ? <div className="mt-2">{aktion}</div> : null}
    </div>
  );
  return (
    <li
      aria-current={aktiv ? 'step' : undefined}
      className={`rounded-blatt border p-3 ${aktiv ? 'border-primary bg-surface' : 'border-border-decor'}`}
    >
      {offen ? (
        <>
          <div className="flex items-start gap-3">{kopf}</div>
          {aktiv ? null : koerper}
        </>
      ) : (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-start gap-3">
            {kopf}
            <span className="shrink-0 text-sm text-primary underline">Details</span>
          </summary>
          {koerper}
        </details>
      )}
    </li>
  );
}
