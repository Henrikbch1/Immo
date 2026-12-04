import { spielerSicht } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpielAuswahl } from '../../spiel/hooks.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { Kalkulator } from './Kalkulator.tsx';
import { vorbelegungAusSicht } from './vorbelegung.ts';

/** Suchparameter der Route `/rechner/kalkulator`: Spiel-Id und Angebots-Id, beide optional. */
export interface KalkulatorSuche {
  spiel?: string;
  angebot?: string;
}

/** Eigene Validierung ohne zusätzliche Abhängigkeit: nur nicht leere Texte bleiben erhalten. */
export function kalkulatorSucheAus(s: Record<string, unknown>): KalkulatorSuche {
  const text = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v : undefined);
  const spiel = text(s.spiel);
  const angebot = text(s.angebot);
  return { ...(spiel ? { spiel } : {}), ...(angebot ? { angebot } : {}) };
}

function Leer({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl font-semibold">Bierdeckel &amp; Kalkulator</h1>
      <section className="rounded-blatt border border-border-decor bg-surface p-4">
        <h2 className="m-0 text-lg font-semibold">{titel}</h2>
        <p className="mb-0 text-muted">{children}</p>
      </section>
    </div>
  );
}

/**
 * Route-Komponente: ohne Suchparameter der Kalkulator wie bisher (Beispielobjekt). Mit `angebot` werden die Felder aus
 * der Spielersicht vorbelegt. Passt das Spiel nicht oder fehlt das Angebot, gibt es einen Hinweis statt eines Fehlers.
 */
export function KalkulatorSeite({ suche }: { suche: KalkulatorSuche }) {
  const stand = useSpielAuswahl((z) => z.stand);
  const lade = useSpielAuswahl((z) => z.ladezustand);
  const hilfe = stand?.einstellungen.hilfestufe ?? 2;
  const angebotId = suche.angebot;

  const belegt = useMemo(() => {
    if (!angebotId || !stand || !Object.hasOwn(stand.angebote, angebotId)) return null;
    const sicht = spielerSicht(stand, angebotId);
    const region = weltDerApp().regionen.find((r) => r.id === sicht.regionId);
    return vorbelegungAusSicht(sicht, region);
  }, [stand, angebotId]);

  if (suche.spiel && suche.spiel !== SPIEL_ID) {
    return (
      <Leer titel="Dieses Spiel ist nicht geladen">
        Der Link gehört zu einem anderen Spiel. Öffne den Kalkulator ohne Angebot oder wähle ein Angebot im{' '}
        <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={textLink}>
          Markt
        </Link>
        .
      </Leer>
    );
  }
  if (angebotId && !belegt) {
    if (lade === 'laedt') return <Leer titel="Spielstand wird geladen">Einen Moment bitte.</Leer>;
    return (
      <Leer titel={stand ? 'Dieses Angebot gibt es nicht mehr' : 'Kein Spiel geladen'}>
        {stand ? (
          <>
            Das Angebot ist in deinem Spiel nicht vorhanden. Wähle ein anderes im{' '}
            <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={textLink}>
              Markt
            </Link>
            .
          </>
        ) : (
          <>
            Starte zuerst ein Spiel, dann kannst du Angebote hier durchrechnen.{' '}
            <Link to="/neu" className={textLink}>
              Neues Spiel starten
            </Link>
          </>
        )}
      </Leer>
    );
  }
  return belegt ? (
    <Kalkulator key={angebotId} vorbelegung={belegt.eingabe} herkunft={belegt.herkunft} hilfe={hilfe} />
  ) : (
    <Kalkulator hilfe={hilfe} />
  );
}
