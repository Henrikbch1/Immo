import type { BefehlDaten } from '@immo/sim-core';
import { useState } from 'react';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';

/** Befehl senden und den Fehlertext des Kerns für die Seite halten; bei Erfolg meldet `onFertig` den Satz. */
export function useBefehlMitFehler(onFertig: (t: string) => void) {
  const befehl = useBefehl();
  const [fehler, setFehler] = useState('');
  const los = (daten: BefehlDaten, ok: string) => {
    const r = befehl(daten);
    if (r.ok) {
      setFehler('');
      onFertig(ok);
    } else setFehler(FEHLER_TEXTE[r.fehler.code]);
  };
  return { los, fehler };
}

/** Fehlerzeile mit Wort statt Symbol allein. */
export function FehlerZeile({ fehler }: { fehler: string }) {
  if (!fehler) return null;
  return (
    <p role="alert" className="mt-0 mb-2 text-critical">
      Fehler: {fehler}
    </p>
  );
}
