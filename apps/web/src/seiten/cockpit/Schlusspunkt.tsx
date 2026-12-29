import type { Spielstand } from '@immo/sim-core';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { schlusspunkt } from './rueckkehr.ts';
import { rueckkehrSpeicher } from './rueckkehrSpeicher.ts';

/** „Hier kannst du gut aufhören“ (Z26 T6): nur an echten Haltepunkten, mit dem nächsten Schritt für später. */
export function Schlusspunkt({ stand }: { stand: Spielstand }) {
  const { an } = rueckkehrSpeicher.use();
  const { speicherstatus } = useSpiel();
  const danach = an ? schlusspunkt(stand, weltDerApp()) : null;
  if (danach === null || speicherstatus === 'fehler' || speicherstatus === 'konflikt') return null;
  return (
    <p className="my-4 max-w-prose border-l-2 border-border-control pl-4">
      <strong className="font-semibold">Hier kannst du gut aufhören.</strong> Dein Spiel ist gespeichert. Beim
      nächsten Mal steht an: {danach}.
    </p>
  );
}
