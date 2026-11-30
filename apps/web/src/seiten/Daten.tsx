import { Database } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type LadeErgebnis, ladeDatenpaket } from '../daten/lade.ts';
import { DatenAnsicht } from '../komponenten/DatenAnsicht.tsx';

/** Demo-Seite „Daten“ (Z3): Qualität, Regeln, Quellen und Zeitreihen des geladenen Datenpakets. */
export function Daten() {
  const [stand, setStand] = useState<LadeErgebnis | 'laedt'>('laedt');

  useEffect(() => {
    let aktiv = true;
    ladeDatenpaket(import.meta.env.BASE_URL).then((e) => {
      if (aktiv) setStand(e);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 text-3xl font-semibold">Daten</h1>
      {stand === 'laedt' ? <p role="status">Datenpaket wird geladen.</p> : null}
      {stand !== 'laedt' && stand.art === 'ok' ? <DatenAnsicht paket={stand.paket} /> : null}
      {stand !== 'laedt' && stand.art === 'leer' ? (
        <div className="mt-6 rounded-blatt border border-dashed border-border-control p-8 text-center">
          <Database aria-hidden size={40} strokeWidth={1.5} className="mx-auto text-muted" />
          <p className="mb-1 text-lg font-semibold">Noch keine Daten</p>
          <p className="mt-0 text-muted">
            Hier erscheinen Qualität, Regeln, Quellen und Zeitreihen der Spieldaten.
          </p>
          <p className="text-muted">Echte Daten folgen mit dem IC-Export (Sprint Z3).</p>
        </div>
      ) : null}
      {stand !== 'laedt' && stand.art === 'fehler' ? (
        <p role="alert" className="rounded-blatt border border-critical p-4">
          Das Datenpaket konnte nicht gelesen werden. {stand.meldung}
        </p>
      ) : null}
    </div>
  );
}
