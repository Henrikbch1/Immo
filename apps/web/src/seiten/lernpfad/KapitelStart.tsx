import { kapitelPerId, kapitelSpiel } from '@immo/content';
import { szenarioPerId } from '@immo/data';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfKritisch, knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { meldeKapitelStart, useLernpfadFortschritt } from '../../lernpfad/fortschritt.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { schalteHinweise } from '../../onboarding/fortschritt.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { spielStore, useSpiel } from '../../spiel/app.ts';
import { seedFuerNeuesSpiel } from '../../spiel/maschine.ts';
import { weltFuerNeuesSpiel } from '../../spiel/welt.ts';
import { dauerText, GEPLANT_TEXT, GEPLANTE_KAPITEL, kapitelStatus } from './ansicht.ts';

/** Kapitel-Start (S-33): nennt vorher die Lernziele, die Dauer und was dich erwartet, dann beginnt das Spiel. */
export function KapitelStart({ kapitelId }: { kapitelId: string }) {
  const k = kapitelPerId(kapitelId);
  useSeitentitel(k ? `${k.nummer}: ${k.titel}` : `Kapitel ${kapitelId}`);
  const { stand, ladezustand } = useSpiel();
  const f = useLernpfadFortschritt();
  const navigate = useNavigate();
  const [frage, setFrage] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!k) {
    const geplant = GEPLANTE_KAPITEL.find((g) => g.id === kapitelId);
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">
          {geplant ? `${kapitelId}: ${geplant.titel}` : `Kapitel ${kapitelId}`}
        </h1>
        <p className="text-muted">
          {geplant
            ? `${geplant.titel}: ${geplant.beschreibung} ${GEPLANT_TEXT}`
            : 'Dieses Kapitel gibt es nicht.'}{' '}
          Du findest alle Kapitel im Lernpfad.
        </p>
        <Link to="/lernpfad" className={textLink}>
          Zum Lernpfad
        </Link>
      </div>
    );
  }
  const laeuftHier = stand?.meta.szenario?.id === k.szenario;
  const status = kapitelStatus(k, f, laeuftHier ? k.id : null);
  const offen = k.voraussetzungen.filter((v) => !f.kapitel[v]?.abgeschlossen);

  const starte = () => {
    try {
      const sz = szenarioPerId(k.szenario);
      const neu = kapitelSpiel(k, weltFuerNeuesSpiel(), sz?.seedFix ?? seedFuerNeuesSpiel());
      if (!spielStore.ersetzeSpiel(neu, neu, [], [])) return;
      meldeKapitelStart(k.id);
      if (k.id === 'K2') schalteHinweise(neu.meta.seed, false);
      void navigate({ to: '/spiel/$spielId/cockpit', params: { spielId: SPIEL_ID } });
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="max-w-3xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/lernpfad"
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Lernpfad
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">
        {k.nummer}: {k.titel}
      </h1>
      <p className="mt-0 max-w-prose text-lg text-muted">{k.beschreibung}</p>

      <section aria-labelledby="ziele" className="mt-6 border-t border-border-decor pt-3">
        <h2 id="ziele" className="mt-0 mb-2 text-xl">
          Das lernst du
        </h2>
        <ul className="m-0 list-none p-0">
          {k.lernziele.map((z) => (
            <li key={z.id} className="border-b border-border-decor py-2">
              <p className="m-0 font-medium">{z.titel}</p>
              <p className="mt-0.5 mb-0 text-muted">{z.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 mb-0 text-muted">
          Dauer: {dauerText(k.dauerMinuten)}. Ob du die Ziele erreicht hast, siehst du am Ende, mit Begründung
          aus deinem Spielverlauf.
        </p>
      </section>

      {status === 'gesperrt' ? (
        <p className="mt-4 mb-0 border-l-3 border-info bg-info-tint p-3">
          Dieses Kapitel baut auf {offen.join(' und ')} auf. Du kannst trotzdem beginnen; dann fehlt dir das
          Vorwissen.
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {laeuftHier ? (
          <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
            Weiterspielen
          </Link>
        ) : null}
        <button
          type="button"
          className={laeuftHier ? knopfUmriss : knopfPrimaer}
          disabled={ladezustand === 'laedt'}
          aria-expanded={stand ? frage : undefined}
          onClick={() => (stand ? setFrage(!frage) : starte())}
        >
          {laeuftHier
            ? 'Kapitel neu beginnen'
            : status === 'abgeschlossen'
              ? 'Kapitel wiederholen'
              : 'Kapitel beginnen'}
        </button>
        <Link to="/lernpfad/$kapitel/loesung" params={{ kapitel: k.id }} className={knopfUmriss}>
          Musterlösung ansehen
        </Link>
      </div>
      {frage ? (
        <div className="mt-4 border-l-3 border-critical bg-critical-tint p-3" role="alert">
          <p className="m-0">
            Dein laufendes Spiel wird durch das Kapitel ersetzt. Speichere es vorher unter{' '}
            <Link to="/spielstaende" className={textLink}>
              Spielstände
            </Link>
            , wenn du es behalten willst.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={knopfKritisch} onClick={starte}>
              Laufendes Spiel ersetzen und beginnen
            </button>
            <button type="button" className={knopfUmriss} onClick={() => setFrage(false)}>
              Abbrechen
            </button>
          </div>
        </div>
      ) : null}
      {fehler ? (
        <p role="alert" className="mt-4 text-critical">
          Das Kapitel konnte nicht gestartet werden: {fehler}
        </p>
      ) : null}
    </div>
  );
}
