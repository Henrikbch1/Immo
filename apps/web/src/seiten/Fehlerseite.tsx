import { type ErrorComponentProps, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../komponenten/knopf.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { herunterladen } from '../spiel/herunterladen.ts';
import type { SpielZustand } from '../spiel/store.ts';

/** Was mit dem Spiel ist, in einem Satz; `null` ohne laufendes Spiel. */
function speicherText(z: SpielZustand): string | null {
  if (!z.stand) return null;
  if (z.speicherstatus === 'fehler' || z.speicherstatus === 'konflikt')
    return 'Dein letzter Stand ist nicht gespeichert. Sichere ihn als Datei, bevor du neu lädst.';
  if (z.speicherstatus === 'speichert') return 'Dein Spielstand wird gerade gespeichert.';
  return 'Dein Spielstand ist auf diesem Gerät gespeichert.';
}

function Inhalt({ titel, text, error }: { titel: string; text: string; error: unknown }) {
  const zustand = useSpiel();
  const [meldung, setMeldung] = useState('');
  const sichern = async () => {
    try {
      const { dateiname, exportiereLaufendes } = await import('../spiel/spielstaende.ts');
      const blob = await exportiereLaufendes(spielStore.get());
      if (!blob) return setMeldung('Es läuft kein Spiel, das du sichern könntest.');
      const name = dateiname('Immo-Sicherung');
      herunterladen(blob, name);
      setMeldung(
        `Dein Spielstand ist als ${name} heruntergeladen. Du kannst ihn unter „Spielstände“ importieren.`,
      );
    } catch (e) {
      setMeldung(
        `Die Datei ließ sich nicht erstellen. Meldung: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  };
  const gespeichert = speicherText(zustand);
  return (
    <div className="max-w-2xl">
      <div role="alert">
        <h1 className="mt-0 text-3xl">{titel}</h1>
        <p className="max-w-prose">{text}</p>
        {gespeichert ? <p className="mt-3 max-w-prose">{gespeichert}</p> : null}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className={knopfPrimaer} onClick={() => location.reload()}>
          Neu laden
        </button>
        <Link to="/spielstaende" className={knopfUmriss}>
          Zu den Spielständen
        </Link>
        <button type="button" className={knopfUmriss} onClick={() => void sichern()}>
          Spielstand als Datei sichern
        </button>
      </div>
      <p role="status" aria-live="polite" className="mt-3 mb-0 min-h-6 max-w-prose">
        {meldung}
      </p>
      <details className="mt-4 border-t border-border-decor pt-2 text-sm text-muted">
        <summary className="min-h-11 cursor-pointer py-2">Technische Meldung</summary>
        <p className="m-0 break-words">{error instanceof Error ? error.message : String(error)}</p>
      </details>
    </div>
  );
}

/** Fehler beim Anzeigen einer Seite (`defaultErrorComponent`): Der Rahmen mit Navigation und „Weiter“ bleibt stehen. */
export function Fehlerseite({ error }: ErrorComponentProps) {
  return (
    <Inhalt
      titel="Diese Seite lässt sich nicht anzeigen"
      text="Beim Anzeigen ist ein Fehler aufgetreten. Lade Immo neu oder wechsle auf eine andere Seite."
      error={error}
    />
  );
}

/** Fehler im Rahmen selbst (`errorComponent` der Wurzel): steht ohne Navigation auf eigenem Blatt. */
export function FehlerseiteOhneRahmen({ error }: ErrorComponentProps) {
  return (
    <div className="min-h-dvh bg-page p-4 text-fg mittel:p-10">
      <main className="mx-auto max-w-3xl rounded-blatt border border-border-decor bg-raised px-4 py-6 shadow-kante mittel:p-8">
        <Inhalt
          titel="Immo lässt sich gerade nicht anzeigen"
          text="Ein Fehler hat die ganze Seite angehalten. Lade Immo neu. Hilft das nicht, sichere deinen Spielstand als Datei."
          error={error}
        />
      </main>
    </div>
  );
}
