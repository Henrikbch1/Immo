import type { Kennzahl } from '@immo/sim-core';
import { useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { formatWert, ZEITBEZUG } from '../../texte/kennzahlen.ts';
import type { AnfrageAnsicht } from './ansicht.ts';

function wertText(k: Kennzahl): string {
  return `${formatWert(k.wert, k.einheit)} ${ZEITBEZUG[k.zeitbezug]}`;
}

/**
 * Schritt 2 (S-17): „Deine Rechnung“ und „So rechnet eine typische Bank“ nebeneinander, Zeile für Zeile.
 * Jede Zahl öffnet die Erklär-Karte (AK-S17-4). Die Bank nimmt den Prüfzins, nicht deinen Zins.
 */
export function SchrittHaushalt({ ansicht }: { ansicht: AnfrageAnsicht }) {
  const [offen, setOffen] = useState<{ spalte: 'deine' | 'bank'; key: string } | null>(null);
  const zelle = (spalte: 'deine' | 'bank', zeile: string, k: Kennzahl, titel: string) => (
    <td className="py-2 pr-4 align-top">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${zeile}, ${titel}: ${wertText(k)}. Wie wurde das berechnet?`}
        onClick={() => setOffen({ spalte, key: k.schluessel })}
        className="rounded-bedien text-left underline decoration-dotted underline-offset-4 hover:decoration-solid"
      >
        <span className="tabular font-display text-lg font-semibold">{wertText(k)}</span>
      </button>
    </td>
  );
  return (
    <div>
      <p className="mt-0 text-muted">
        Prüfzins ist nicht dein Zins: Die Bank testet, ob du die Rate auch nach der Zinsbindung trägst. Werte
        stammen aus deinem Profil.
      </p>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">
          Haushaltsrechnung: deine Rechnung gegen die Rechnung einer typischen Bank
        </caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Zeile
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Deine Rechnung
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              So rechnet eine typische Bank
            </th>
          </tr>
        </thead>
        <tbody>
          {ansicht.haushalt.map((z) => (
            <tr key={z.zeile} className="border-b border-border-decor">
              <th scope="row" className="py-2 pr-4 align-top font-medium">
                {z.zeile}
              </th>
              {zelle('deine', z.zeile, z.deine, 'deine Rechnung')}
              {zelle('bank', z.zeile, z.bank, 'Rechnung der Bank')}
            </tr>
          ))}
        </tbody>
      </table>
      <ErklaerKarte
        kennzahlen={offen ? ansicht.erklaerung[offen.spalte] : {}}
        start={offen?.key ?? null}
        onClose={() => setOffen(null)}
      />
    </div>
  );
}
