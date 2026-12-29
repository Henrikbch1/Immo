import type { Spielstand } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { bestaetigungsPruefer } from '../bank/pruefer.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { kaeufeAnsicht } from '../kauf/ansicht.ts';
import { offeneHinweiseAller } from '../kontakte/ansicht.ts';
import { AuftragSpeichern } from '../suchauftraege/AuftragSpeichern.tsx';
import { AnnahmenFelder } from '../vergleich/AnnahmenFelder.tsx';
import { annahmenZahlen, useAnnahmen } from '../vergleich/annahmen.ts';
import { AngebotLink, AngebotsListe } from './AngebotsListe.tsx';
import {
  ALLE_REGIONEN,
  leerZustand,
  type MarktSuche,
  marktListe,
  marktSucheAus,
  mitRegion,
  zeigeErklaerung,
} from './ansicht.ts';
import { Filter } from './Filter.tsx';
import type { KartenRegion } from './MarktKarte.tsx';
import { ueberschussRechner } from './ueberschuss.ts';
import { alleZeilen } from './zeilen.ts';

// Karte und Geodaten (d3-geo) erst laden, wenn der Markt geöffnet wird.
const MarktKarte = lazy(() => import('./MarktKarte.tsx'));

/** Wege neben dem Markt, 44 px hoch für den Finger. */
const WEG = 'inline-flex min-h-11 items-center text-primary underline hover:no-underline';

/** S-11 Markt (03 §2): Angebote als Liste mit Filter, daneben die Kreis-Karte mit der Zahl aktiver Angebote. */
export function Markt() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Markt" laedt={ladezustand === 'laedt'} />;
  return <MarktMitSpiel stand={stand} />;
}

function MarktMitSpiel({ stand }: { stand: Spielstand }) {
  const navigate = useNavigate();
  const inUrl = marktSucheAus(useSearch({ strict: false }) as Record<string, unknown>);
  const welt = weltDerApp();
  const pruefer = useMemo(() => bestaetigungsPruefer(stand, welt), [stand, welt]);
  // Ohne gültige Bestätigung filtert „Passt zu meiner Bestätigung“ nichts, statt eine leere Liste zu zeigen.
  const roh: MarktSuche = pruefer ? inUrl : { ...inUrl, bestaetigt: undefined };
  const hilfestufe = stand.einstellungen.hilfestufe;

  const alle = useMemo(() => alleZeilen(stand, welt, pruefer), [stand, welt, pruefer]);
  const annahmen = useAnnahmen(stand, welt);
  const { eigenkapital, zins, tilgung } = annahmen.text;
  const ueberschuss = useMemo(
    () => ueberschussRechner(stand, welt, annahmenZahlen({ eigenkapital, zins, tilgung })),
    [stand, welt, eigenkapital, zins, tilgung],
  );
  const optionen = useMemo<KartenRegion[]>(() => {
    const n = new Map<string, number>();
    for (const z of alle) n.set(z.regionId, (n.get(z.regionId) ?? 0) + 1);
    return welt.regionen.map((r) => ({
      id: r.id,
      name: r.name,
      land: r.land,
      anzahl: n.get(r.id) ?? 0,
      kreis: r.ars.slice(0, 5),
    }));
  }, [alle, welt]);

  const eigene = stand.spieler.regionId;
  const suche = mitRegion(roh, eigene, optionen.find((o) => o.id === eigene)?.anzahl ?? 0);
  const liste = useMemo(
    () => marktListe(alle, suche, ueberschuss),
    // `suche` entsteht bei jedem Aufbau neu, sein Inhalt entscheidet.
    [alle, ueberschuss, JSON.stringify(suche)],
  );
  const leer = leerZustand(alle, suche, ueberschuss);
  const laufend = kaeufeAnsicht(stand, welt).filter((z) => !z.beendet);

  const hinweise = useMemo(() => offeneHinweiseAller(stand, welt), [stand, welt]);

  const setze = (neu: MarktSuche) => {
    void navigate({ to: '.', search: neu as never, replace: true });
  };
  const monat = monatLang(stand.uhr.monat);
  const regionenMitAngeboten = optionen.filter((o) => o.anzahl > 0).length;

  // Auf breiten Fenstern steht die Karte offen neben der Liste, auf dem Handy bleibt die Liste oben.
  const [kartePunkt] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 840px)').matches,
  );

  return (
    <div className="max-w-6xl">
      <header className="mb-5">
        <h1 className="mt-0 mb-1 text-3xl">Markt</h1>
        <p className="m-0 text-muted">
          {alle.length === 0
            ? `Im ${monat} sind keine Angebote online.`
            : `${formatZahl(alle.length)} aktive Angebote in ${regionenMitAngeboten} Regionen, Spielmonat ${monat}.`}
        </p>
        <p className="mt-1 mb-0 flex flex-wrap gap-x-5">
          <Link to="/spiel/$spielId/markt/analyse" params={{ spielId: SPIEL_ID }} className={WEG}>
            Marktanalyse
          </Link>
          <Link to="/spiel/$spielId/markt/suchauftraege" params={{ spielId: SPIEL_ID }} className={WEG}>
            Suchaufträge
          </Link>
          <Link to="/spiel/$spielId/markt/merkliste" params={{ spielId: SPIEL_ID }} className={WEG}>
            Merkliste
          </Link>
          <Link to="/spiel/$spielId/markt/kaeufe" params={{ spielId: SPIEL_ID }} className={WEG}>
            Deine Käufe{laufend.length > 0 ? ` (${laufend.length} laufend)` : ''}
          </Link>
          <Link to="/spiel/$spielId/kontakte" params={{ spielId: SPIEL_ID }} className={WEG}>
            Kontakte
          </Link>
        </p>
      </header>

      {laufend.length > 0 ? (
        <section aria-labelledby="laufend-titel" className="mb-6 border-l-3 border-primary bg-surface p-4">
          <h2 id="laufend-titel" className="mt-0 mb-2 text-xl">
            Laufende Käufe
          </h2>
          <ul className="m-0 list-none space-y-2 p-0">
            {laufend.map((z) => (
              <li key={z.dealId}>
                <Link
                  to="/spiel/$spielId/markt/kaeufe/$dealId"
                  params={{ spielId: SPIEL_ID, dealId: z.dealId } as never}
                  className="font-medium text-primary underline hover:no-underline"
                >
                  {z.titel}
                </Link>
                <span className="block text-sm text-muted">Nächster Schritt: {z.naechster}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hinweise.length > 0 ? (
        <section aria-labelledby="hinweise-titel" className="mb-6 border-l-3 border-primary bg-surface p-4">
          <h2 id="hinweise-titel" className="mt-0 mb-2 text-xl">
            Über deine Kontakte
          </h2>
          <ul className="m-0 list-none space-y-2 p-0">
            {hinweise.map((h) => (
              <li key={h.angebotId}>
                <AngebotLink
                  angebotId={h.angebotId}
                  className="font-medium text-primary underline hover:no-underline"
                >
                  {h.text}
                </AngebotLink>
                <span className="block text-sm text-muted">{h.von}. Ohne Inserat, nur du siehst es.</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-x-10 gap-y-6 erweitert:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0">
          <Filter
            suche={suche}
            regionen={optionen}
            treffer={liste.length}
            gesamt={alle.length}
            // Ohne Region in der URL gilt die eigene; „alle Regionen“ muss deshalb dort stehen.
            onAendere={(neu) => setze({ ...neu, region: neu.region ?? ALLE_REGIONEN })}
            onZuruecksetzen={() => setze({})}
            aktion={<AuftragSpeichern stand={stand} suche={suche} />}
            mitBestaetigung={pruefer !== null}
            vorgabe={roh.region === undefined && suche.region !== undefined}
          />
          <div className="mt-1 border-t border-border-decor">
            <AnnahmenFelder titel="Deine Annahmen" annahmen={annahmen}>
              <p className="mt-0 mb-3 max-w-prose text-sm text-muted">
                Damit rechnet der Überschuss bei jedem Angebot: Miete minus Kosten, Zins, Tilgung,
                Instandhaltung und Mietausfall, vor Steuern. Reicht die Miete nicht, steht dort der Zuschuss,
                den du jeden Monat zahlst.
              </p>
            </AnnahmenFelder>
          </div>
          {zeigeErklaerung(hilfestufe) ? (
            <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
              {hilfestufe === 1
                ? 'Rendite und Faktor sind der Bierdeckel: Jahresmiete im Verhältnis zum Preis. Sie rechnen mit den Angaben im Exposé. Ob Miete, Fläche und Zustand stimmen, findest du erst mit Besichtigung und Unterlagen heraus.'
                : 'Rendite und Faktor rechnen mit den Angaben im Exposé. Geprüft ist davon noch nichts.'}
            </p>
          ) : null}

          <div className="mt-3 border-t border-border-decor">
            {leer.art === 'liste' ? (
              <AngebotsListe
                key={JSON.stringify(suche)}
                zeilen={liste}
                stand={stand}
                hilfestufe={hilfestufe}
                ueberschuss={ueberschuss}
                mietvergleich={suche.sort === 'mieteAbstand'}
              />
            ) : (
              <div className="mt-4 rounded-blatt border border-dashed border-border-control p-6">
                {leer.art === 'keinMarkt' ? (
                  <>
                    <p className="m-0 text-lg font-medium">Noch keine Angebote</p>
                    <p className="mt-1 mb-4 max-w-prose text-muted">
                      Neue Angebote erscheinen zum Monatswechsel. Schließe den Monat mit „Weiter“ ab. Bis
                      dahin kannst du im Kalkulator eine Wohnung durchrechnen.
                    </p>
                    <Link to="/rechner/kalkulator" className={knopfUmriss}>
                      Zum Kalkulator
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="m-0 text-lg font-medium">Keine Angebote mit diesen Filtern</p>
                    <p className="mt-1 mb-4 max-w-prose text-muted">{leer.hinweis}</p>
                    <button type="button" onClick={() => setze({})} className={knopfUmriss}>
                      Alle zurücksetzen
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <details open={kartePunkt} className="min-w-0 self-start erweitert:sticky erweitert:top-[96px]">
          <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">Karte und Regionen</summary>
          <Suspense fallback={<p role="status">Karte wird geladen.</p>}>
            <MarktKarte
              markt={alle}
              regionen={optionen}
              ausgewaehlt={suche.region}
              onWaehle={(region) => setze({ ...suche, region: region ?? ALLE_REGIONEN })}
              stand={monat}
            />
          </Suspense>
        </details>
      </div>
    </div>
  );
}
