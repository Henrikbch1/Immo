import { ZIEL_VORLAGEN } from '@immo/content';
import {
  aktiveZiele,
  type MonthIndex,
  type Spielstand,
  stresstestBestanden,
  zielPrognose,
  zielWert,
} from '@immo/sim-core';
import { parseDeZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { Check, Circle, X } from 'lucide-react';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import {
  auszeichnungZeilen,
  freieVorlagen,
  meilensteinZeilen,
  type PrognoseText,
  prognoseText,
  statistiken,
  type ZielZeile,
  zielAusVorlage,
  zielZeilen,
} from './ansicht.ts';

/** Balken: Ist im Verhältnis zum Ziel; die Prognose als Spanne darüber, der mittlere Pfad als Strich. Werte stehen im Text. */
function Fortschritt({ anteilBp, prognose }: { anteilBp: number; prognose: PrognoseText | null }) {
  const pct = (bp: number) => `${bp / 100}%`;
  return (
    <div aria-hidden className="relative mt-2 h-3 w-full max-w-md rounded-sm bg-border-decor">
      {prognose ? (
        <div
          className="absolute -top-1 h-5 rounded-sm bg-primary-tint ring-1 ring-primary"
          style={{ left: pct(prognose.vonBp), width: pct(Math.max(50, prognose.bisBp - prognose.vonBp)) }}
        />
      ) : null}
      <div className="absolute top-0 left-0 h-3 rounded-sm bg-primary" style={{ width: pct(anteilBp) }} />
      {prognose ? (
        <div className="absolute -top-1.5 h-6 w-0.5 bg-fg" style={{ left: pct(prognose.mitteBp) }} />
      ) : null}
      <div className="absolute -top-1 right-0 h-5 w-0.5 bg-fg" />
    </div>
  );
}

function ZielKarte({ z, stand }: { z: ZielZeile; stand: Spielstand }) {
  const befehl = useBefehl();
  const [wert, setWert] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);
  // Die Prognose gilt für den Monat, in dem sie gerechnet wurde; nach „Weiter“ verfällt sie.
  const [gerechnet, setPrognose] = useState<{ monat: number; text: PrognoseText } | null>(null);
  const prognose = gerechnet?.monat === stand.uhr.monat ? gerechnet.text : null;
  const ziel = aktiveZiele(stand).find((x) => x.id === z.id);
  const mitWert = z.art === 'CASHFLOW_MONAT' || z.art === 'NETTOVERMOEGEN' || z.art === 'PRUEFUNGEN';

  const rechne = () => {
    if (!ziel) return;
    const p = zielPrognose(stand, weltDerApp(), ziel);
    setPrognose(p ? { monat: stand.uhr.monat, text: prognoseText(z.art, p, zielWert(stand, ziel)) } : null);
  };
  const aendere = () => {
    const w = parseDeZahl(wert);
    if (w === null || w < 0) return setFehler('Gib den neuen Zielwert als Zahl ein.');
    const neu = z.art === 'PRUEFUNGEN' ? Math.round(w) : Math.round(w * 100);
    const r = befehl({ typ: 'zielAendern', zielId: z.id, wert: neu });
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
    if (r.ok) setPrognose(null);
  };
  // Zieldatum ein Jahr später, gerechnet ab dem alten Datum oder, wenn es vorbei ist, ab heute.
  const verschiebe = () => {
    if (ziel?.bis === undefined) return;
    const bis = (Math.max(ziel.bis, stand.uhr.monat) + 12) as MonthIndex;
    const r = befehl({ typ: 'zielAendern', zielId: z.id, bis });
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
    if (r.ok) setPrognose(null);
  };
  const aufgeben = () => {
    const r = befehl({ typ: 'zielAendern', zielId: z.id, aufgeben: true });
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
  };
  const Icon = z.zustand === 'erreicht' ? Check : z.zustand === 'verfehlt' ? X : Circle;
  return (
    <li className="border-b border-border-decor py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="m-0 text-lg">{z.titel}</h3>
        <p className="m-0 inline-flex items-center gap-1.5 text-sm">
          <Icon aria-hidden size={16} strokeWidth={1.75} />
          {z.zustand === 'erreicht' ? 'erreicht' : z.zustand === 'verfehlt' ? 'Datum vorbei' : 'offen'}
        </p>
      </div>
      <p className="mt-1 mb-0">
        Stand: <span className="tabular font-medium">{z.istText}</span>. Ziel:{' '}
        <span className="tabular font-medium">{z.zielText}</span>
        {z.bisText ? ` bis ${z.bisText}` : ''}.
      </p>
      <Fortschritt anteilBp={z.anteilBp} prognose={prognose} />
      <p className="mt-2 mb-0 max-w-prose text-muted">{z.satz}</p>
      {prognose ? <p className="mt-2 mb-0 max-w-prose">{prognose.satz}</p> : null}
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {z.mitPrognose && !prognose ? (
          <button type="button" className={knopfUmriss} onClick={rechne}>
            Prognose rechnen
          </button>
        ) : null}
        {mitWert ? (
          <label className="flex flex-col text-sm">
            Neuer Zielwert{z.art === 'PRUEFUNGEN' ? '' : ' in Euro'}
            <input
              inputMode="decimal"
              value={wert}
              onChange={(e) => setWert(e.target.value)}
              className="mt-1 min-h-11 w-40 rounded-bedien border border-border-control bg-surface px-2 text-base"
            />
          </label>
        ) : null}
        {mitWert ? (
          <button type="button" className={knopfUmriss} onClick={aendere}>
            Ziel ändern
          </button>
        ) : null}
        {ziel?.bis !== undefined ? (
          <button type="button" className={knopfUmriss} onClick={verschiebe}>
            Ein Jahr mehr Zeit
          </button>
        ) : null}
        <button type="button" className={knopfUmriss} onClick={aufgeben}>
          Ziel aufgeben
        </button>
      </div>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-critical">
          {fehler}
        </p>
      ) : null}
    </li>
  );
}

/**
 * Ziele, Meilensteine, Statistiken (S-37, Z21 T4): „Komme ich voran, und was folgt daraus?“ Ziele mit Ist, Zieldatum und
 * Prognose-Band auf Abruf; Meilensteine mit Wissen zum Weiterlesen; Auszeichnungen nur für Sorgfalt; jede Statistik mit
 * einem Satz. Keine Streaks, keine Rangliste.
 */
export function Ziele() {
  useSeitentitel('Ziele und Meilensteine');
  const { stand } = useSpiel();
  const befehl = useBefehl();
  // Wie die Prognose gilt der Stresstest nur für den Monat, in dem er gerechnet wurde.
  const [stressGerechnet, setStress] = useState<{ monat: number; bestanden: boolean } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!stand) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Ziele und Meilensteine</h1>
        <p>Starte ein Spiel, dann setzt du hier Ziele und siehst, was du erreicht hast.</p>
        <Link to="/neu" className={knopfPrimaer}>
          Neues Spiel starten
        </Link>
      </div>
    );
  }
  const welt = weltDerApp();
  const stress = stressGerechnet?.monat === stand.uhr.monat ? stressGerechnet.bestanden : null;
  const ziele = zielZeilen(stand, welt, stress);
  const vorlagen = freieVorlagen(stand);
  const anlegen = (id: string) => {
    const v = ZIEL_VORLAGEN.find((x) => x.id === id);
    if (!v) return;
    const r = befehl(zielAusVorlage(v, stand.uhr.monat as MonthIndex));
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
  };
  const mitStress = ziele.some((z) => z.art === 'STRESSTEST');
  const meilensteine = meilensteinZeilen(stand);
  const erreicht = meilensteine.filter((m) => m.erreichtText);
  const offen = meilensteine.filter((m) => !m.erreichtText);
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Ziele und Meilensteine</h1>
      <p className="mt-0 max-w-prose text-lg text-muted">Komme ich voran, und was folgt daraus?</p>

      <section aria-labelledby="ziele-aktiv" className="mt-6 border-t border-border-decor pt-3">
        <h2 id="ziele-aktiv" className="mt-0 mb-1 text-2xl">
          Deine Ziele
        </h2>
        {ziele.length === 0 ? (
          <p className="mt-1 max-w-prose">
            Noch kein Ziel. Wähle unten eine Vorlage; Wert und Datum kannst du danach ändern.
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {ziele.map((z) => (
              <ZielKarte key={z.id} z={z} stand={stand} />
            ))}
          </ul>
        )}
        {mitStress && stress === null ? (
          <button
            type="button"
            className={`${knopfUmriss} mt-3`}
            onClick={() => setStress({ monat: stand.uhr.monat, bestanden: stresstestBestanden(stand, welt) })}
          >
            Stresstest rechnen
          </button>
        ) : null}
        {vorlagen.length > 0 ? (
          <>
            <h3 className="mt-6 mb-1 text-lg">Ziel anlegen</h3>
            <ul className="m-0 list-none p-0">
              {vorlagen.map((v) => (
                <li
                  key={v.id}
                  className="grid items-center gap-x-4 gap-y-1 border-b border-border-decor py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <div>
                    <p className="m-0 font-medium">{v.titel}</p>
                    <p className="m-0 max-w-prose text-sm text-muted">
                      {v.text}
                      {v.jahre ? ` Zieldatum in ${v.jahre} Jahren.` : ''}
                    </p>
                  </div>
                  <button type="button" className={knopfUmriss} onClick={() => anlegen(v.id)}>
                    Ziel anlegen
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {fehler ? (
          <p role="alert" className="mt-2 text-critical">
            {fehler}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="statistiken" className="mt-8 border-t border-border-decor pt-3">
        <h2 id="statistiken" className="mt-0 mb-2 text-2xl">
          Statistiken
        </h2>
        <dl className="m-0 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {statistiken(stand, welt).map((st) => (
            <div key={st.id} className="border-t border-border-decor pt-2">
              <dt className="text-sm text-muted">{st.titel}</dt>
              <dd className="m-0">
                <span className="tabular block font-display text-xl font-semibold">{st.wert}</span>
                <span className="block max-w-prose">Was folgt daraus? {st.satz}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="meilensteine" className="mt-8 border-t border-border-decor pt-3">
        <h2 id="meilensteine" className="mt-0 mb-2 text-2xl">
          Meilensteine
        </h2>
        {erreicht.length === 0 ? (
          <p className="mt-0 max-w-prose text-muted">
            Noch keiner erreicht. Jeder misst etwas, das im echten Bestand zählt.
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {erreicht.map((m) => (
              <li
                key={m.id}
                className="grid gap-x-6 gap-y-1 border-b border-border-decor py-3 erweitert:grid-cols-[minmax(0,1fr)_12rem]"
              >
                <div>
                  <p className="m-0 font-medium">{m.titel}</p>
                  <p className="m-0 max-w-prose text-muted">{m.text}</p>
                  {m.begriff || m.lektion ? (
                    <p className="mt-1 mb-0 flex flex-wrap gap-x-4 text-sm">
                      {m.begriff ? (
                        <Link to="/glossar/$begriff" params={{ begriff: m.begriff }} className={textLinkZiel}>
                          Im Glossar
                        </Link>
                      ) : null}
                      {m.lektion ? (
                        <Link to="/lektion/$id" params={{ id: m.lektion.id }} className={textLinkZiel}>
                          Lektion: {m.lektion.titel}
                        </Link>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                <p className="m-0 inline-flex items-start gap-1.5 text-sm erweitert:justify-end">
                  {m.erreichtText ? <Check aria-hidden size={16} className="mt-0.5 shrink-0" /> : null}
                  {m.erreichtText ?? 'offen'}
                </p>
              </li>
            ))}
          </ul>
        )}
        <details className="mt-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">
            {offen.length === 1
              ? '1 weiterer Meilenstein offen'
              : `${offen.length} weitere Meilensteine offen`}
          </summary>
          <ul className="m-0 list-none p-0">
            {offen.map((m) => (
              <li
                key={m.id}
                className="grid gap-x-6 gap-y-1 border-b border-border-decor py-3 erweitert:grid-cols-[minmax(0,1fr)_12rem]"
              >
                <div>
                  <p className="m-0 font-medium">{m.titel}</p>
                  <p className="m-0 max-w-prose text-muted">{m.text}</p>
                  {m.begriff || m.lektion ? (
                    <p className="mt-1 mb-0 flex flex-wrap gap-x-4 text-sm">
                      {m.begriff ? (
                        <Link to="/glossar/$begriff" params={{ begriff: m.begriff }} className={textLinkZiel}>
                          Im Glossar
                        </Link>
                      ) : null}
                      {m.lektion ? (
                        <Link to="/lektion/$id" params={{ id: m.lektion.id }} className={textLinkZiel}>
                          Lektion: {m.lektion.titel}
                        </Link>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                <p className="m-0 inline-flex items-start gap-1.5 text-sm erweitert:justify-end">
                  {m.erreichtText ? <Check aria-hidden size={16} className="mt-0.5 shrink-0" /> : null}
                  {m.erreichtText ?? 'offen'}
                </p>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section aria-labelledby="sorgfalt" className="mt-8 border-t border-border-decor pt-3">
        <h2 id="sorgfalt" className="mt-0 mb-2 text-2xl">
          Sorgfalt
        </h2>
        <ul className="m-0 list-none p-0">
          {auszeichnungZeilen(stand).map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-border-decor py-2"
            >
              <span>
                <span className="font-medium">{a.titel}.</span> <span className="text-muted">{a.text}</span>
              </span>
              <span className="tabular inline-flex items-center gap-1.5 text-sm">
                {a.erreicht ? <Check aria-hidden size={16} /> : null}
                {a.erreicht ? 'erreicht' : a.fortschritt}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
