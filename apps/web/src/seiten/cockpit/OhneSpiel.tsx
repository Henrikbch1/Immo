import { Link } from '@tanstack/react-router';
import { knopfPrimaer } from '../../komponenten/knopf.ts';

/** Leer- und Ladezustand, gemeinsam für alle Seiten, die ein laufendes Spiel brauchen. */
export function OhneSpiel({ titel, laedt }: { titel: string; laedt: boolean }) {
  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl">{titel}</h1>
      {laedt ? (
        <p className="text-muted" aria-busy="true">
          Dein Spielstand wird geladen.
        </p>
      ) : (
        <div className="mt-6 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch kein Spiel</p>
          <p className="mt-1 text-muted">
            Wähle ein Startprofil und beginne im November 2026. Das dauert weniger als eine Minute.
          </p>
          <Link to="/neu" className={knopfPrimaer}>
            Neues Spiel starten
          </Link>
        </div>
      )}
    </div>
  );
}
