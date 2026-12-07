import {
  type BefehlDaten,
  PERSOENLICHE_UNTERLAGEN,
  type Spielstand,
  type UnterlagenId,
} from '@immo/sim-core';
import { useForm, useStore } from '@tanstack/react-form';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';
import { fokusErstesFehlerfeld } from '../../komponenten/Formularfeld.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { trackerAnsicht } from '../kauf/ansicht.ts';
import {
  type AnfrageFormular,
  type AnfrageSuche,
  anfrageAnsicht,
  formularSchema,
  SCHRITTE,
  type SchrittNr,
  standardFormular,
  wunschAusFormular,
} from './ansicht.ts';
import { SchrittBanken } from './SchrittBanken.tsx';
import { SchrittEckdaten } from './SchrittEckdaten.tsx';
import { SchrittHaushalt } from './SchrittHaushalt.tsx';
import { SchrittUnterlagen } from './SchrittUnterlagen.tsx';

/** S-17 Finanzierungsanfrage in vier Schritten; Kauf und Schritt stehen in der URL (Deep-Link). */
export function Anfrage({ suche }: { suche: AnfrageSuche }) {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Finanzierung anfragen" laedt={ladezustand === 'laedt'} />;
  const dealId = suche.deal && stand.deals[suche.deal] ? suche.deal : null;
  if (!dealId) return <OhneKauf stand={stand} />;
  return (
    <AnfrageMitKauf
      stand={stand}
      dealId={dealId}
      schritt={suche.schritt ?? 1}
      darlehenEuro={suche.darlehen}
    />
  );
}

function OhneKauf({ stand }: { stand: Spielstand }) {
  const laufend = Object.values(stand.deals).filter(
    (d) => d.status !== 'ABGELEHNT' && d.status !== 'VERLOREN',
  );
  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl">Finanzierung anfragen</h1>
      <div className="rounded-blatt border border-dashed border-border-control p-6">
        <p className="m-0 text-lg font-medium">Zu welchem Kauf?</p>
        {laufend.length === 0 ? (
          <p className="mt-1 mb-0 text-muted">
            Starte zuerst im Exposé eines Angebots einen Kauf. Dann fragst du hier die Finanzierung an.
          </p>
        ) : (
          <ul className="mt-2 mb-0 list-none p-0">
            {laufend.map((d) => (
              <li key={d.id}>
                <Link
                  to="/spiel/$spielId/finanzen/anfrage"
                  params={{ spielId: SPIEL_ID }}
                  search={{ deal: d.id, schritt: 1 }}
                  className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
                >
                  {trackerAnsicht(stand, d.id, weltDerApp())?.titel ?? `Kauf ${d.id}`} anfragen
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function AnfrageMitKauf({
  stand,
  dealId,
  schritt,
  darlehenEuro,
}: {
  stand: Spielstand;
  dealId: string;
  schritt: SchrittNr;
  darlehenEuro: number | undefined;
}) {
  const navigate = useNavigate();
  const fuehreAus = useBefehl();
  const formRef = useRef<HTMLDivElement>(null);
  const [unterlagen, setUnterlagen] = useState<UnterlagenId[]>([...PERSOENLICHE_UNTERLAGEN]);
  const [banken, setBanken] = useState<string[]>(() => Object.keys(stand.bank.banken).sort());
  const [fehlerText, setFehlerText] = useState<string | null>(null);

  const form = useForm({
    defaultValues: {
      ...standardFormular(stand, dealId),
      ...(darlehenEuro ? { darlehen: darlehenEuro.toLocaleString('de-DE') } : {}),
    } as AnfrageFormular,
    validators: { onChange: formularSchema },
  });
  const werte = useStore(form.store, (s) => s.values);
  const welt = weltDerApp();
  const titel = trackerAnsicht(stand, dealId, welt)?.titel ?? 'Dein Kauf';
  const ansicht = useMemo(
    () => anfrageAnsicht(stand, dealId, werte, unterlagen, banken, welt),
    [stand, dealId, werte, unterlagen, banken, welt],
  );
  const wunsch = wunschAusFormular(werte);
  const daten: BefehlDaten | null =
    wunsch && banken.length > 0
      ? { typ: 'kreditanfrage', dealId, bankIds: banken, wunsch, unterlagen: ansicht.vorhanden }
      : null;
  const vorschau = useVorschau(daten);

  const gehe = (nr: SchrittNr) => {
    void navigate({
      to: '/spiel/$spielId/finanzen/anfrage',
      params: { spielId: SPIEL_ID },
      search: { deal: dealId, schritt: nr },
    });
  };
  const weiter = async (nr: SchrittNr) => {
    if (schritt === 1) {
      await form.validateAllFields('submit');
      if (!formularSchema.safeParse(form.state.values).success) {
        form.setFieldMeta('darlehen', (m) => ({ ...m, isTouched: true }));
        form.setFieldMeta('tilgung', (m) => ({ ...m, isTouched: true }));
        requestAnimationFrame(() => fokusErstesFehlerfeld(formRef.current));
        return;
      }
    }
    gehe(nr);
  };
  const umschalten = <T,>(liste: T[], x: T): T[] =>
    liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x];

  const absenden = () => {
    if (!daten) return;
    const r = fuehreAus(daten);
    if (!r.ok) {
      setFehlerText(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    void navigate({
      to: '/spiel/$spielId/finanzen/finanzierung/$dealId',
      params: { spielId: SPIEL_ID, dealId } as never,
    });
  };

  const gewaehlteNamen = ansicht.banken.filter((b) => banken.includes(b.id));
  const knopfText = `Finanzierung bei ${gewaehlteNamen.length} ${gewaehlteNamen.length === 1 ? 'Bank' : 'Banken'} anfragen`;
  const vorschauFehler =
    vorschau && !vorschau.ok ? FEHLER_TEXTE[vorschau.fehler[0]?.code ?? 'WUNSCH_UNGUELTIG'] : null;

  return (
    <div className="max-w-4xl" ref={formRef}>
      <h1 className="mt-0 mb-1 text-3xl">Finanzierung anfragen</h1>
      <p className="mt-0 text-muted">{titel}. Du fragst, die Bank antwortet nach ein bis zwei Monaten.</p>
      <ol className="m-0 mb-6 flex list-none flex-wrap gap-2 p-0" aria-label="Schritte der Anfrage">
        {SCHRITTE.map((s) => (
          <li key={s.nr}>
            <Link
              to="/spiel/$spielId/finanzen/anfrage"
              params={{ spielId: SPIEL_ID }}
              search={{ deal: dealId, schritt: s.nr }}
              aria-current={s.nr === schritt ? 'step' : undefined}
              className={`inline-flex min-h-11 items-center rounded-bedien border px-3 no-underline ${s.nr === schritt ? 'border-primary font-semibold text-fg' : 'border-border-control text-muted hover:text-fg'}`}
            >
              {s.nr} {s.titel}
            </Link>
          </li>
        ))}
      </ol>

      <section aria-labelledby="schritt-titel">
        <h2 id="schritt-titel" className="mt-0 mb-3 text-xl">
          {SCHRITTE[schritt - 1]?.titel}
        </h2>
        {schritt === 1 ? <SchrittEckdaten Feld={form.Field} ansicht={ansicht} /> : null}
        {schritt === 2 ? <SchrittHaushalt ansicht={ansicht} /> : null}
        {schritt === 3 ? (
          <SchrittUnterlagen
            zeilen={ansicht.unterlagen}
            gewaehlt={unterlagen}
            onUmschalten={(id) => setUnterlagen((l) => umschalten(l, id))}
          />
        ) : null}
        {schritt === 4 ? (
          <SchrittBanken
            banken={ansicht.banken}
            gewaehlt={banken}
            onUmschalten={(id) => setBanken((l) => umschalten(l, id))}
          />
        ) : null}
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border-decor pt-4">
        {schritt > 1 ? (
          <button type="button" className={knopfUmriss} onClick={() => gehe((schritt - 1) as SchrittNr)}>
            Zurück
          </button>
        ) : null}
        {schritt < 4 ? (
          <button
            type="button"
            className={knopfPrimaer}
            onClick={() => void weiter((schritt + 1) as SchrittNr)}
          >
            Weiter zu {SCHRITTE.at(schritt)?.titel}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              className={knopfPrimaer}
              aria-disabled={daten && vorschau?.ok ? undefined : true}
              onClick={daten && vorschau?.ok ? absenden : undefined}
            >
              {knopfText}
            </button>
            <p className="m-0 text-sm text-muted" aria-live="polite">
              {daten
                ? `Antwort erwartet zwischen ${monatLang(ansicht.antwortZwischen[0])} und ${monatLang(ansicht.antwortZwischen[1])}.`
                : 'Wähle mindestens eine Bank und prüfe die Eckdaten in Schritt 1.'}
              {' Die Anfrage lässt sich nicht zurücknehmen.'}
            </p>
            {vorschauFehler || fehlerText ? (
              <p role="alert" className="m-0 text-sm font-medium text-critical">
                {fehlerText ?? vorschauFehler}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
