import { jahrVon, type Spielstand } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { CalendarDays } from 'lucide-react';
import { textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { demnaechst, type Termin } from '../../spiel/auswertung.ts';
import { monatKurz, NACHRICHT_TEXTE } from '../../spiel/texte.ts';

function terminText(t: Termin, stand: Spielstand): string {
  const sp = stand.spieler;
  switch (t.art) {
    case 'MONATSABSCHLUSS':
      return sp.nettoSchwankungBp > 0
        ? `Monatsabschluss: Gehalt um ${formatEuro(sp.nettoMonatCent)} (schwankt), Lebenshaltung ${formatEuro(sp.lebenshaltungMonatCent)}`
        : `Monatsabschluss: Gehalt ${formatEuro(sp.nettoMonatCent)}, Lebenshaltung ${formatEuro(sp.lebenshaltungMonatCent)}`;
    case 'NEUES_JAHR':
      return `Das Jahr ${jahrVon(t.monat)} beginnt`;
    case 'FRIST': {
      const n = stand.posteingang[t.nachrichtId];
      return n ? `Frist: ${NACHRICHT_TEXTE[n.code].titel(n)}` : 'Frist';
    }
  }
}

export function Demnaechst({ stand }: { stand: Spielstand }) {
  const termine = demnaechst(stand);
  return (
    <section aria-labelledby="demnaechst-titel">
      <h2 id="demnaechst-titel" className="m-0 mb-1 text-xl">
        Demnächst
      </h2>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {termine.map((t) => (
          <li
            key={`${t.art}-${t.monat}`}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 border-b border-border-decor py-2"
          >
            <span className="tabular flex items-baseline gap-1.5 text-sm text-muted">
              <CalendarDays aria-hidden size={14} strokeWidth={1.75} className="shrink-0 self-center" />
              {monatKurz(t.monat)}
            </span>
            <span className="text-sm">{terminText(t, stand)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 mb-0 text-sm">
        <Link to="/spiel/$spielId/kalender" params={{ spielId: SPIEL_ID }} className={textLink}>
          Alle Fristen im Kalender
        </Link>
      </p>
    </section>
  );
}
