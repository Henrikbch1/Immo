import { Link } from '@tanstack/react-router';
import { Kontoauszug } from '../komponenten/Kontoauszug.tsx';
import { knopfPrimaer } from '../komponenten/knopf.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';
import { anzahlMonate, euro } from '../spiel/texte.ts';

const werkzeug =
  'grid gap-0.5 border-b border-border-decor py-3 text-fg no-underline hover:bg-surface erweitert:grid-cols-[14rem_minmax(0,1fr)] erweitert:gap-x-6';

/** Finanzen (Z5): vollständiger Kontoauszug des Girokontos; Kredite, Bank und Steuern folgen. */
export function Finanzen() {
  const { stand, ladezustand } = useSpiel();

  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 text-3xl">Finanzen</h1>
      <section aria-labelledby="alle-buchungen" className="mt-6">
        <h2 id="alle-buchungen" className="mt-0 mb-1 text-xl">
          Kontoauszug Girokonto
        </h2>
        {stand ? (
          <>
            <p className="mt-0 mb-3 text-muted">
              {stand.journal.length} Buchungen aus {anzahlMonate(stand.historie.length)}, neueste zuerst.
              Kontostand jetzt {euro(stand.konten.giroCent)}.
            </p>
            <Kontoauszug buchungen={stand.journal} titelId="alle-buchungen" />
          </>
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
        <p className="mt-4 mb-0 text-sm text-muted">
          Kredite, Bankgespräche und Steuern kommen in späteren Sprints dazu.
        </p>
      </section>

      <section aria-labelledby="werkzeuge" className="mt-10">
        <h2 id="werkzeuge" className="mt-0 mb-2 text-xl">
          Schon nutzbar
        </h2>
        <div className="border-t border-border-decor">
          <Link to="/spiel/$spielId/finanzen/anfrage" params={{ spielId: SPIEL_ID }} className={werkzeug}>
            <span className="font-medium">Finanzierung anfragen</span>
            <span className="text-muted">Bei mehreren Banken anfragen und die Angebote vergleichen</span>
          </Link>
          <Link to="/spiel/$spielId/markt/kaeufe" params={{ spielId: SPIEL_ID }} className={werkzeug}>
            <span className="font-medium">Deine Käufe</span>
            <span className="text-muted">Wo jeder Kauf steht und was du wann zahlst</span>
          </Link>
          <Link to="/rechner/darlehen" className={werkzeug}>
            <span className="font-medium">Darlehensrechner</span>
            <span className="text-muted">Rate, Tilgungsplan, Restschuld und Sondertilgung</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
