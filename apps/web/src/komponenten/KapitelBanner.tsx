import { KAPITEL, kernLernziel } from '@immo/content';
import { szenarioPerId } from '@immo/data';
import { kapitelAbgeschlossen } from '@immo/sim-core';
import { Link, useRouterState } from '@tanstack/react-router';
import { setzeGesehenStufe, useLernpfadFortschritt } from '../lernpfad/fortschritt.ts';
import { stufenBanner } from '../lernpfad/modellStufe.ts';
import { useModellStufe } from '../lernpfad/useModellStufe.ts';
import { useSpiel } from '../spiel/app.ts';
import { ChallengeBanner } from './ChallengeBanner.tsx';
import { knopfUmriss } from './knopf.ts';

/**
 * Banner im Lernpfad: meldet, wenn das Kapitel geschafft ist (mit Weg zum Abschluss), und nennt beim Stufenwechsel der
 * Modell-Progression, was neu aufgeschlüsselt ist („Neu: …“, 03 §3.11). Die Navigation bleibt gleich. Z19: Im
 * historischen Szenario meldet es das Ende des Zeitraums mit Weg zur Auswertung. Z21: In einer Challenge nennt es Aufgabe
 * und Frist.
 */
export function KapitelBanner() {
  const { stand } = useSpiel();
  const pfad = useRouterState({ select: (s) => s.location.pathname });
  const f = useLernpfadFortschritt();
  const stufe = useModellStufe();
  const id = stand?.meta.szenario?.id;
  const kapitel = id ? KAPITEL.find((k) => k.szenario === id) : undefined;
  const fertig = Boolean(
    stand && kapitel && kapitelAbgeschlossen(stand, kapitel.lernziele.map(kernLernziel)),
  );
  const neu = stufenBanner(f.gesehenStufe, stufe);
  if (stand?.meta.challenge) return <ChallengeBanner stand={stand} pfad={pfad} />;
  if (!kapitel) {
    const sz = id ? szenarioPerId(id) : undefined;
    const ende = stand?.meta.szenario?.endeMonat;
    if (!sz || sz.modus === 'MODELL' || ende === undefined || !stand || stand.uhr.monat < ende) return null;
    if (pfad.endsWith('/ende')) return null;
    return (
      <section aria-label="Szenario" role="status" className="border-b border-positive bg-surface px-4 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <p className="m-0 font-medium">{sz.titel}: Du bist im letzten Monat des Zeitraums angekommen.</p>
          <Link to="/szenarien/$id/ende" params={{ id: sz.id }} className={knopfUmriss}>
            Zur Auswertung
          </Link>
        </div>
      </section>
    );
  }
  if (fertig && pfad.endsWith('/ende')) return null;
  if (fertig) {
    return (
      <section aria-label="Kapitel" role="status" className="border-b border-positive bg-surface px-4 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <p className="m-0 font-medium">
            Kapitel {kapitel.id}: Alle Lernziele sind erreicht oder die Zeit des Kapitels ist um.
          </p>
          <Link to="/lernpfad/$kapitel/ende" params={{ kapitel: kapitel.id }} className={knopfUmriss}>
            Zum Abschluss
          </Link>
        </div>
      </section>
    );
  }
  if (!neu || !stufe) return null;
  return (
    <section aria-label="Neu im Lernpfad" role="status" className="border-b border-info bg-surface px-4 py-2">
      <div className="flex flex-wrap items-center gap-3">
        <p className="m-0">{neu.text}</p>
        <Link to="/lernpfad/$kapitel" params={{ kapitel: neu.kapitel }} className={knopfUmriss}>
          Zum Kapitel {neu.kapitel}
        </Link>
        <button type="button" className={knopfUmriss} onClick={() => setzeGesehenStufe(stufe)}>
          Verstanden
        </button>
      </div>
    </section>
  );
}
