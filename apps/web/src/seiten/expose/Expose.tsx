import {
  type AngebotSicht,
  ausweisVomAngebot,
  dokumenteSicht,
  type MangelCode,
  offenerDealZu,
  type Spielstand,
  spielerSicht,
} from '@immo/sim-core';
import { Link, useParams, useRouter } from '@tanstack/react-router';
import { useMemo } from 'react';
import { AusweisBereich } from '../../komponenten/energie/AusweisBereich.tsx';
import { PlanAnsicht, planAus } from '../../komponenten/grundriss/PlanAnsicht.tsx';
import { knopfPrimaer, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { mangelName } from '../../spiel/gewerk.ts';
import { euro, flaeche, monatLang } from '../../spiel/texte.ts';
import { belege } from '../../spiel/unterlagen.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { bestaetigungSatz, bestaetigungsPruefer } from '../bank/pruefer.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { fruehereGebote } from '../kauf/gebot.ts';
import { KaufBereich } from '../kauf/KaufBereich.tsx';
import { holeMarktPosition } from '../markt/rueckkehr.ts';
import { BesichtigungsBereich } from '../rundgang/BesichtigungsBereich.tsx';
import { UnterlagenBereich } from '../unterlagen/UnterlagenBereich.tsx';
import { ausweisSichtbar, geprueftAnzahl, wissensZeilen } from './ansicht.ts';
import { EinheitenListe } from './EinheitenListe.tsx';
import { ExposeKopf } from './ExposeKopf.tsx';
import { ExposeText } from './ExposeText.tsx';
import { MarktEinordnung } from './MarktEinordnung.tsx';
import { PruefSchritte } from './PruefSchritte.tsx';
import { Wissensangabe } from './Wissensangabe.tsx';

/** S-13 Exposé: der Parteivortrag des Verkäufers neben dem, was du geprüft hast. */
export function Expose() {
  const { stand, ladezustand } = useSpiel();
  const { angebotId } = useParams({ strict: false }) as { angebotId?: string };
  if (!stand) return <OhneSpiel titel="Exposé" laedt={ladezustand === 'laedt'} />;
  return <ExposeMitSpiel stand={stand} angebotId={angebotId ?? ''} />;
}

function sichtVon(stand: Spielstand, id: string): AngebotSicht | null {
  try {
    return spielerSicht(stand, id);
  } catch {
    return null;
  }
}

function ZurueckLink() {
  const router = useRouter();
  const params = { spielId: SPIEL_ID } as { spielId: string };
  return (
    <Link
      to="/spiel/$spielId/markt"
      params={params}
      className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
      onClick={(e) => {
        // Kam man aus der Liste, geht „zurück“ in dieselbe Ansicht mit Filtern.
        if (holeMarktPosition() && !e.defaultPrevented) {
          e.preventDefault();
          router.history.back();
        }
      }}
    >
      Zurück zum Markt
    </Link>
  );
}

function ExposeMitSpiel({ stand, angebotId }: { stand: Spielstand; angebotId: string }) {
  const sicht = sichtVon(stand, angebotId);
  const hilfestufe = stand.einstellungen.hilfestufe;
  const welt = weltDerApp();
  const frueher = fruehereGebote(stand, angebotId);
  const seed = stand.meta.seed;
  // Nur Angaben aus dem Exposé: Die Zeichnung verrät nichts, was erst eine Prüfung zeigt.
  const plan = useMemo(() => (sicht ? planAus(seed, sicht) : null), [seed, sicht?.id]);

  const bestaetigung = useMemo(() => {
    const angebot = stand.angebote[angebotId];
    const x = angebot ? bestaetigungsPruefer(stand, welt)?.(angebot, angebot.preisCent) : null;
    return x ? { passt: x.passt, satz: bestaetigungSatz('Der Angebotspreis', x) } : null;
  }, [stand, welt, angebotId]);

  if (!sicht) {
    return (
      <div className="max-w-2xl">
        <ZurueckLink />
        <h1 className="mt-0 text-3xl">Exposé</h1>
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Dieses Angebot gibt es nicht</p>
          <p className="mt-1 mb-0 text-muted">Such dir in der Liste ein anderes aus.</p>
        </div>
      </div>
    );
  }

  const region = welt.regionen.find((r) => r.id === sicht.regionId)?.name ?? sicht.regionId;
  const { geprueft, gesamt } = geprueftAnzahl(sicht);
  const zeilen = wissensZeilen(sicht, hilfestufe);
  const befunde = Object.entries(sicht.befunde).filter(
    ([, kosten]) => kosten !== undefined && kosten > 0,
  ) as [MangelCode, number][];
  // Belege liefern nur Unterlagen und Gutachter; die Besichtigung gibt einen Eindruck.
  // Ein Stapel, den noch niemand gelesen hat, belegt nichts, auch nicht, dass alles in Ordnung ist (Z25).
  const papiere = dokumenteSicht(stand, sicht.id);
  const ungelesen = papiere?.offen === true;
  const fundstellen = belege(papiere, sicht.objektart === 'MFH');
  const gutachten = sicht.erledigt.some((e) => e.art === 'GUTACHTER' && e.ergebnis === 'FERTIG');
  const belegDa = sicht.erledigt.some(
    (e) => e.ergebnis === 'FERTIG' && e.art !== 'BESICHTIGUNG' && !(e.art === 'UNTERLAGEN' && ungelesen),
  );
  const summe = befunde.reduce((n, [, k]) => n + k, 0);
  const kalkulatorSuche = { spiel: SPIEL_ID, angebot: sicht.id };
  const haus = sicht.objektart === 'MFH';
  const objektName = haus
    ? `Mehrfamilienhaus mit ${sicht.einheiten?.length ?? 0} Einheiten und ${flaeche(sicht.expose.flaecheM2x100)}`
    : `Eigentumswohnung mit ${flaeche(sicht.expose.flaecheM2x100)}`;

  return (
    <div className="max-w-4xl">
      <ZurueckLink />
      <ExposeKopf
        sicht={sicht}
        region={region}
        haus={haus}
        objektName={objektName}
        bestaetigung={bestaetigung}
      />

      {sicht.status !== 'AKTIV' ? (
        <p
          role="status"
          className="mb-5 rounded-blatt border border-border-control bg-surface p-4 font-medium"
        >
          {sicht.status === 'WEGGEKAUFT'
            ? 'Ein anderer Käufer hat den Zuschlag bekommen. Du siehst, was du geprüft hast, kannst aber nichts mehr buchen.'
            : 'Der Verkäufer hat das Angebot zurückgezogen. Du siehst, was du geprüft hast, kannst aber nichts mehr buchen.'}
        </p>
      ) : null}

      <BesichtigungsBereich stand={stand} sicht={sicht} />
      {papiere ? <UnterlagenBereich stand={stand} sicht={sicht} d={papiere} /> : null}

      {sicht.status === 'AKTIV' ? (
        <MarktEinordnung stand={stand} sicht={sicht} hilfestufe={hilfestufe} />
      ) : null}

      {plan ? (
        <PlanAnsicht
          plan={plan}
          bewohnt={(nr) => (sicht.einheiten?.[nr - 1]?.exposeMieteCent ?? sicht.expose.istMieteCent) > 0}
          erklaeren={hilfestufe === 1}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 erweitert:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="wissen-titel">
            <h2 id="wissen-titel" className="mt-0 mb-1 text-xl">
              Was du weißt
            </h2>
            <p className="mt-0 mb-3 text-muted">
              {geprueft} von {gesamt} Merkmalen geprüft.
              {hilfestufe === 1 ? ' Alles andere sind Angaben des Verkäufers oder unbekannt.' : ''}
            </p>
            <Wissensangabe zeilen={zeilen} haus={haus} />
          </section>

          {sicht.einheiten ? <EinheitenListe einheiten={sicht.einheiten} /> : null}

          {befunde.length > 0 || belegDa ? (
            <section aria-labelledby="befunde-titel">
              <h2 id="befunde-titel" className="mt-0 mb-2 text-xl">
                Belegte Mängel
              </h2>
              {befunde.length === 0 ? (
                <p className="m-0 max-w-prose text-muted">
                  {papiere?.selbst && !gutachten
                    ? 'Du hast in den Unterlagen keinen Mangel angestrichen. Ob einer darin steht, ist damit offen.'
                    : 'Bisher ist kein Mangel belegt.'}
                </p>
              ) : (
                <>
                  <ul className="m-0 list-none p-0">
                    {befunde.map(([code, kosten]) => (
                      <li
                        key={code}
                        className="flex items-baseline justify-between gap-4 border-b border-border-decor py-2"
                      >
                        <span>
                          {mangelName(code, sicht.befundBauteile[code])}
                          {fundstellen[code] ? (
                            <span className="block text-sm text-muted">{fundstellen[code]}</span>
                          ) : null}
                        </span>
                        <span className="tabular shrink-0 font-medium">{euro(kosten, true)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="tabular mt-2 mb-0 flex justify-between gap-4 font-semibold">
                    <span>Zusammen</span>
                    <span>{euro(summe, true)}</span>
                  </p>
                </>
              )}
            </section>
          ) : null}

          <PruefSchritte stand={stand} sicht={sicht} hilfestufe={hilfestufe} />
          {sicht.status === 'AKTIV' || offenerDealZu(stand, sicht.id) ? (
            <KaufBereich stand={stand} angebotId={sicht.id} />
          ) : null}
          {frueher.length > 0 ? (
            <section aria-labelledby="frueher-titel">
              <h2 id="frueher-titel" className="mt-0 mb-1 text-xl">
                Deine früheren Gebote
              </h2>
              <ol aria-label="Frühere Gebote" className="m-0 list-none space-y-1 p-0">
                {frueher.map((z, i) => (
                  <li key={`${i}-${z}`} className="tabular">
                    {z}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-6" aria-label="Exposé und Rechnen">
          <ExposeText sicht={sicht} haus={haus} hilfestufe={hilfestufe} seed={seed} />
          <AusweisBereich
            a={ausweisSichtbar(stand, sicht) ? ausweisVomAngebot(stand, sicht.id) : null}
            flaecheM2x100={sicht.expose.flaecheM2x100}
          />

          <section aria-labelledby="rechnen-titel">
            <h2 id="rechnen-titel" className="mt-0 mb-2 text-xl">
              Durchrechnen
            </h2>
            <p className="mt-0 mb-3 text-muted">
              Der Kalkulator rechnet mit deinem besten Wissen: Geprüftes vor Spanne vor Exposé.
            </p>
            <Link to="/rechner/kalkulator" search={kalkulatorSuche as never} className={knopfPrimaer}>
              Im Kalkulator rechnen
            </Link>
            <p className="mt-3 mb-0">
              <Link
                to="/spiel/$spielId/markt/$angebotId/muster"
                params={{ spielId: SPIEL_ID, angebotId: sicht.id } as { spielId: string; angebotId: string }}
                search={{ stufe: 1 } as never}
                className={textLink}
              >
                Geführte Prüfung in fünf Schritten
              </Link>
            </p>
          </section>
          <p className="m-0 text-sm text-muted">Stand: {monatLang(stand.uhr.monat)}.</p>
        </aside>
      </div>
    </div>
  );
}
