import { Link, useNavigate } from '@tanstack/react-router';
import { knopfPrimaer } from '../komponenten/knopf.ts';
import { Reiterleiste } from '../komponenten/Reiterleiste.tsx';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';
import { Liquiditaet } from './finanzen/Liquiditaet.tsx';
import { FINANZEN_REITER, type FinanzenReiter, type FinanzenSuche } from './finanzen/suche.ts';
import { Kredite } from './kredite/Kredite.tsx';

const werkzeug =
  'grid gap-0.5 border-b border-border-decor py-3 text-fg no-underline hover:bg-surface erweitert:grid-cols-[14rem_minmax(0,1fr)] erweitert:gap-x-6';

/** Finanzen (S-27, S-28): Liquidität mit Kontoauszug, Kredite, Werkzeuge. Der Reiter steht in der URL. */
export function Finanzen({ suche }: { suche: FinanzenSuche }) {
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const reiter = suche.reiter ?? 'liquiditaet';
  const waehle = (r: FinanzenReiter) =>
    void navigate({
      to: '/spiel/$spielId/finanzen',
      params: { spielId: SPIEL_ID },
      search: { reiter: r } as never,
      replace: true,
    });

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 text-3xl">Finanzen</h1>
      <Reiterleiste
        label="Bereiche der Finanzen"
        reiter={FINANZEN_REITER}
        aktiv={reiter}
        onWaehlen={waehle}
        idPrefix="fin"
      >
        {reiter === 'werkzeuge' ? (
          <div className="border-t border-border-decor">
            <Link to="/spiel/$spielId/finanzen/anfrage" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Finanzierung anfragen</span>
              <span className="text-muted">Bei mehreren Banken anfragen und die Angebote vergleichen</span>
            </Link>
            <Link to="/spiel/$spielId/bank" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Bank</span>
              <span className="text-muted">Kreditrahmen, Beleihung und wie dein Bestand zählt</span>
            </Link>
            <Link to="/spiel/$spielId/markt/kaeufe" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Deine Käufe</span>
              <span className="text-muted">Wo jeder Kauf steht und was du wann zahlst</span>
            </Link>
            <Link to="/spiel/$spielId/steuern" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Steuern</span>
              <span className="text-muted">
                Ergebnis aus Vermietung, Steuerwirkung, Abschreibung und Bescheide
              </span>
            </Link>
            <Link to="/spiel/$spielId/jahresabschluss" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Jahresabschluss</span>
              <span className="text-muted">Pflichten des Jahres, Steuererklärung und Rückblick</span>
            </Link>
            <Link to="/spiel/$spielId/labor" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Szenario-Labor</span>
              <span className="text-muted">
                Zins, Leerstand, Ausfälle und Sonderlasten durchspielen, ohne dein Spiel zu verändern
              </span>
            </Link>
            <Link to="/spiel/$spielId/krise" params={{ spielId: SPIEL_ID }} className={werkzeug}>
              <span className="font-medium">Krise</span>
              <span className="text-muted">
                Stufe, Optionen, Zahlungsreihenfolge und was die Bank als Nächstes tut
              </span>
            </Link>
            <Link to="/rechner/darlehen" className={werkzeug}>
              <span className="font-medium">Darlehensrechner</span>
              <span className="text-muted">Rate, Tilgungsplan, Restschuld und Sondertilgung</span>
            </Link>
            <Link to="/rechner/rechtsform" className={werkzeug}>
              <span className="font-medium">Privat oder GmbH</span>
              <span className="text-muted">Steuern und Kosten einer GmbH oder Holding im Vergleich</span>
            </Link>
          </div>
        ) : stand ? (
          reiter === 'kredite' ? (
            <Kredite stand={stand} />
          ) : (
            <Liquiditaet stand={stand} />
          )
        ) : ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Noch keine Buchungen</p>
            <p className="mt-1 text-muted">
              Mit einem neuen Spiel bekommst du ein Girokonto mit Startkapital.
            </p>
            <Link to="/neu" className={knopfPrimaer}>
              Neues Spiel starten
            </Link>
          </div>
        )}
      </Reiterleiste>
    </div>
  );
}
