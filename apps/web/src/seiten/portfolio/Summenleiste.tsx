import type { Kennzahl as KennzahlTyp, Summenleiste as SummeTyp } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { Kennzahl } from '../../komponenten/Kennzahl.tsx';
import { euro } from '../../spiel/texte.ts';
import { formatWert, titelVon } from '../../texte/kennzahlen.ts';

/**
 * Summenleiste (S-20): oben im Register, bevor die Zeilen beginnen. Jeder Wert ist die Summe der Zeilen darunter und
 * öffnet seine Erklär-Karte mit dem Rechenweg (AK-S20-2). Die Anzahl der Objekte und Einheiten stehen als Text.
 */
export function Summenleiste({ summe, ersterMonat = false }: { summe: SummeTyp; ersterMonat?: boolean }) {
  const [start, setStart] = useState<string | null>(null);
  const werte: KennzahlTyp[] = [
    summe.marktwert,
    summe.restschuld,
    summe.beleihung,
    summe.cashflowNachFinanzierung,
    summe.cashflowNachSteuern,
    summe.leerstandskosten,
  ];
  const kennzahlen = Object.fromEntries(werte.map((k) => [k.schluessel, k]));
  return (
    <section aria-labelledby="summe-titel" className="mb-6">
      <h2 id="summe-titel" className="mt-0 mb-1 text-xl">
        Dein Bestand im Überblick
      </h2>
      <p className="mt-0 mb-3 text-muted">
        {formatZahl(summe.objekte)} {summe.objekte === 1 ? 'Objekt' : 'Objekte'} mit{' '}
        {formatZahl(summe.einheiten)} {summe.einheiten === 1 ? 'Einheit' : 'Einheiten'}:{' '}
        {formatZahl(summe.vermietet)} vermietet, {formatZahl(summe.leer)} leer.
        {ersterMonat ? ' Der erste Monat läuft noch, bis zum Abschluss steht der Cashflow auf 0 €.' : null}
      </p>
      <dl className="m-0 grid gap-x-6 gap-y-2 mittel:grid-cols-2 gross:grid-cols-3">
        {werte.map((k) => (
          <Kennzahl
            key={k.schluessel}
            titel={titelVon(k.schluessel)}
            wert={`${k.einheit === 'EUR' ? euro(k.wert, true) : formatWert(k.wert, k.einheit)}${k.zeitbezug === 'MONAT' ? ' im Monat' : ''}`}
            status={k.status}
            onErklaeren={() => setStart(k.schluessel)}
          />
        ))}
      </dl>
      <ErklaerKarte kennzahlen={kennzahlen} start={start} onClose={() => setStart(null)} />
    </section>
  );
}
