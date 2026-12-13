import { KAPITEL, kapitelPerId } from '@immo/content';
import type { Kennzahl } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { useLernpfadFortschritt } from '../../lernpfad/fortschritt.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { frueherGesehen, musterloesungAnsicht } from './ansicht.ts';
import { Schritt } from './Schritt.tsx';

/**
 * Musterlösung eines Kapitels (01 §11): die Schritte eines Beispielwegs mit den echten Zahlen aus dem Kern. Aktionen, die du aus
 * früheren Kapiteln kennst, erscheinen verkürzt und dann eingeklappt (Fading, 03 §3.8.3); nach dem Abschluss ist immer alles da.
 */
export function Musterloesung({ kapitelId }: { kapitelId: string }) {
  const k = kapitelPerId(kapitelId);
  const f = useLernpfadFortschritt();
  const [alle, setAlle] = useState(false);
  const [erkl, setErkl] = useState<Record<string, Kennzahl>>({});
  const [offen, setOffen] = useState<string | null>(null);
  const fertig = Boolean(k && f.kapitel[k.id]?.abgeschlossen);
  const ansicht = useMemo(() => {
    if (!k) return null;
    const abgeschlossen = new Set(Object.keys(f.kapitel).filter((id) => f.kapitel[id]?.abgeschlossen));
    try {
      return musterloesungAnsicht(k, weltDerApp(), frueherGesehen(k, KAPITEL, abgeschlossen), alle || fertig);
    } catch (e) {
      return e instanceof Error ? e : new Error(String(e));
    }
  }, [k, f, alle, fertig]);

  if (!k) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Musterlösung {kapitelId}</h1>
        <p className="text-muted">Zu diesem Kapitel gibt es noch keine Musterlösung.</p>
        <Link to="/lernpfad" className={textLink}>
          Zum Lernpfad
        </Link>
      </div>
    );
  }
  return (
    <div className="max-w-3xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link to="/lernpfad" className={textLink}>
          Lernpfad
        </Link>{' '}
        /{' '}
        <Link to="/lernpfad/$kapitel" params={{ kapitel: k.id }} className={textLink}>
          {k.nummer}
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">Musterlösung {k.nummer}</h1>
      <p className="mt-0 max-w-prose text-lg text-muted">{k.titel}</p>
      {ansicht instanceof Error || ansicht === null ? (
        <p role="alert" className="text-critical">
          Die Musterlösung konnte nicht berechnet werden{ansicht ? `: ${ansicht.message}` : ''}.
        </p>
      ) : (
        <>
          <p className="max-w-prose border-l-3 border-info bg-info-tint p-3">{ansicht.annahmen}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={knopfUmriss}
              aria-pressed={alle || fertig}
              onClick={() => setAlle(!alle)}
            >
              {alle || fertig ? 'Verkürzte Ansicht' : 'Alle Schritte ausführlich zeigen'}
            </button>
            <span className="text-sm text-muted">
              Die Zahlen hat der Kern für den festen Start dieses Kapitels berechnet. Tippe eine Zahl an, um
              den Rechenweg zu sehen.
            </span>
          </div>
          <ol className="mt-4 list-none border-t border-border-decor p-0" aria-label="Schritte">
            {ansicht.schritte.map((s, i) => (
              <Schritt
                key={s.schritt.id}
                nr={i + 1}
                kapitel={k.id}
                a={s}
                onZahl={(kz) => {
                  setErkl((e) => ({ ...e, [kz.schluessel]: kz }));
                  setOffen(kz.schluessel);
                }}
              />
            ))}
          </ol>
        </>
      )}
      <ErklaerKarte kennzahlen={erkl} start={offen} onClose={() => setOffen(null)} />
    </div>
  );
}
