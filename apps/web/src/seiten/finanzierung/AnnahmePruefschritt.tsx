import type { Spielstand } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { useState } from 'react';
import { Pruefschritt } from '../../komponenten/Pruefschritt.tsx';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { UNTERLAGEN_TEXT } from './ansicht.ts';
import { entscheidungAnsicht } from './entscheidungAnsicht.ts';

/**
 * Prüfschritt O-05 zur Annahme eines Bankangebots (AK-S17-5). Einziger Weg zur Annahme: die Bankentscheidung und der
 * Posteingang öffnen beide diesen Dialog, nie eine Annahme ohne Zusammenfassung und Vorher und Nachher.
 */
export function AnnahmePruefschritt({
  stand,
  dealId,
  antragId,
  onSchliessen,
  onAngenommen,
}: {
  stand: Spielstand;
  dealId: string;
  antragId: string;
  onSchliessen: () => void;
  onAngenommen?: () => void;
}) {
  const fuehreAus = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const karte = entscheidungAnsicht(stand, dealId).karten.find((k) => k.antragId === antragId);
  const daten = karte?.annehmen?.daten ?? null;
  const vorschau = useVorschau(daten);
  if (!karte?.annehmen || !karte.angebot || !daten) return null;
  const schliessen = () => {
    setFehler(null);
    onSchliessen();
  };
  return (
    <Pruefschritt
      offen
      onSchliessen={schliessen}
      frage={`Angebot der ${karte.bankName} annehmen?`}
      zusammenfassung={[
        `Darlehen: ${euro(karte.angebot.darlehenCent, true)}`,
        `Zins: ${formatProzentAusBp(karte.angebot.sollzinsBp, 2)} für ${karte.angebot.zinsbindungJahre} Jahre`,
        `Rate: ${euro(karte.angebot.rateCent)} im Monat`,
        'Die Auszahlung kommt erst bei Fälligkeit des Kaufpreises.',
      ]}
      vorschau={vorschau}
      offenePunkte={[
        ...karte.angebot.auflagen.map((text) => ({ text })),
        ...karte.fehlend.map((u) => ({ text: `${UNTERLAGEN_TEXT[u]} fehlt.` })),
      ]}
      aktionText={karte.annehmen.text}
      onBestaetigen={() => {
        const r = fuehreAus(daten);
        if (!r.ok) {
          setFehler(FEHLER_TEXTE[r.fehler.code]);
          return;
        }
        setFehler(null);
        onSchliessen();
        onAngenommen?.();
      }}
      fehler={fehler}
    />
  );
}
