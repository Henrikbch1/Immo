import { type ReactNode, useState } from 'react';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { RESERVE_MONATE } from '../kauf/ansicht.ts';
import { GRENZEN, type MeineAnnahmen } from './annahmen.ts';

const NBSP = '\u00a0';

/** Eigenkapital, Zins und Tilgung zum Auf- und Zuklappen; dieselben Werte gelten in Markt und Vergleich. */
export function AnnahmenFelder({
  titel,
  annahmen,
  offen: anfangsOffen = false,
  einspaltig = false,
  children,
}: {
  titel: string;
  annahmen: MeineAnnahmen;
  offen?: boolean;
  /** Für schmale Spalten: die Felder untereinander. */
  einspaltig?: boolean;
  /** Wofür die Annahmen hier gelten, über den Feldern. */
  children?: ReactNode;
}) {
  const [offen] = useState(anfangsOffen);
  const { text, setze } = annahmen;
  return (
    <details open={offen}>
      <summary className="min-h-11 cursor-pointer py-2 font-medium">
        {titel}: {text.eigenkapital}
        {NBSP}€ Eigenkapital, {text.zins}
        {NBSP}% Zins, {text.tilgung}
        {NBSP}% Tilgung
      </summary>
      {children}
      <div className={`grid grid-cols-1 gap-4 ${einspaltig ? '' : 'mittel:grid-cols-3'}`}>
        <Zahlenfeld
          label="Eigenkapital"
          hinweis={`Vorbelegt mit deinem Konto ohne Reserve für ${RESERVE_MONATE} Monate und ohne Geld für laufende Käufe.`}
          einheit="€"
          wert={text.eigenkapital}
          onChange={(v) => setze('eigenkapital', v)}
          min={GRENZEN.eigenkapital[0]}
          max={GRENZEN.eigenkapital[1]}
        />
        <Zahlenfeld
          label="Sollzins"
          hinweis="Geschätzt. Folgt dem Bauzins im Spiel, bis du ihn änderst."
          einheit="%"
          wert={text.zins}
          onChange={(v) => setze('zins', v)}
          min={GRENZEN.zins[0]}
          max={GRENZEN.zins[1]}
        />
        <Zahlenfeld
          label="Tilgung im ersten Jahr"
          einheit="%"
          wert={text.tilgung}
          onChange={(v) => setze('tilgung', v)}
          min={GRENZEN.tilgung[0]}
          max={GRENZEN.tilgung[1]}
        />
      </div>
      {annahmen.geaendert ? (
        <button type="button" className={`${knopfUmriss} mt-3 text-sm`} onClick={annahmen.zuruecksetzen}>
          Annahmen zurücksetzen
        </button>
      ) : null}
    </details>
  );
}
