import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { Pruefschritt } from '../../komponenten/Pruefschritt.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { beurkundungsPruefung } from './ansicht.ts';

/** Knopf „Kaufvertrag über … beurkunden“ samt Prüfschritt, für die Kaufseite und den Notartermin. */
export function Beurkundung({ dealId }: { dealId: string }) {
  const { stand } = useSpiel();
  const fuehreAus = useBefehl();
  const [offen, setOffen] = useState(false);
  const [erwartung, setErwartung] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);
  const pruefung = stand ? beurkundungsPruefung(stand, dealId, weltDerApp()) : null;
  const daten = {
    typ: 'beurkunden' as const,
    dealId,
    ...(erwartung.trim() ? { erwartungText: erwartung.trim() } : {}),
  };
  const vorschau = useVorschau(offen ? daten : null);
  const vorschauFehler = vorschau && !vorschau.ok ? vorschau.fehler[0] : undefined;
  const aktionText = pruefung?.aktionText ?? 'Kaufvertrag beurkunden';

  const beurkunden = () => {
    const r = fuehreAus(daten);
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
    if (r.ok) setOffen(false);
  };

  return (
    <>
      <button
        type="button"
        className={knopfPrimaer}
        onClick={() => {
          setFehler(null);
          setOffen(true);
        }}
      >
        {aktionText}
      </button>
      <Pruefschritt
        offen={offen}
        onSchliessen={() => setOffen(false)}
        frage={pruefung?.frage ?? 'Kaufvertrag beurkunden?'}
        zusammenfassung={pruefung?.zusammenfassung ?? []}
        vorschau={vorschau}
        offenePunkte={[
          ...(pruefung?.offenePunkte.map((text) => ({ text })) ?? []),
          ...(vorschauFehler ? [{ text: FEHLER_TEXTE[vorschauFehler.code] }] : []),
        ]}
        aktionText={aktionText}
        onBestaetigen={beurkunden}
        fehler={fehler}
        erwartung={{ wert: erwartung, onChange: setErwartung }}
      />
    </>
  );
}

/** Weg zu einem Kauf oder seinem Notartermin (Pfadparameter ohne Typprüfung des Routers, wie `ObjektLink`). */
export function KaufLink({
  dealId,
  notar,
  className,
  children,
}: {
  dealId: string;
  notar?: boolean;
  className: string;
  children: ReactNode;
}) {
  const params = { spielId: SPIEL_ID, dealId } as never;
  return notar ? (
    <Link to="/spiel/$spielId/markt/kaeufe/$dealId/notar" params={params} className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/spiel/$spielId/markt/kaeufe/$dealId" params={params} className={className}>
      {children}
    </Link>
  );
}
