import { jahrVon, lebenshaltungCent, nettoNachLageCent, type Spielstand } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { CalendarDays } from 'lucide-react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { demnaechst, type Termin } from '../../spiel/auswertung.ts';
import { lageText } from '../../spiel/leben.ts';
import { monatKurz, NACHRICHT_TEXTE } from '../../spiel/texte.ts';

function terminText(t: Termin, stand: Spielstand): string {
  const sp = stand.spieler;
  switch (t.art) {
    case 'MONATSABSCHLUSS': {
      const netto = nettoNachLageCent(stand, t.monat);
      const gehalt =
        sp.nettoSchwankungBp > 0
          ? `Gehalt um ${formatEuro(netto)} (schwankt)`
          : `Gehalt ${formatEuro(netto)}`;
      const objekte = Object.keys(stand.objekte).length;
      const raten = Object.values(stand.darlehen).some((d) => d.status === 'AUSGEZAHLT') ? ', Raten' : '';
      const dazu =
        objekte > 0
          ? `, dazu Mieten${raten} und Kosten ${objekte === 1 ? 'deines Objekts' : `deiner ${objekte} Objekte`}`
          : '';
      return `Monatsabschluss: ${gehalt}, Lebenshaltung ${formatEuro(lebenshaltungCent(stand))}${dazu}`;
    }
    case 'NEUES_JAHR':
      return `Das Jahr ${jahrVon(t.monat)} beginnt`;
    case 'LAGE':
      return lageText(stand, t.lage);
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
            key={`${t.art}-${t.monat}-${t.art === 'LAGE' ? t.lage.art : ''}`}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 border-b border-border-decor py-2"
          >
            <span className="tabular flex items-start gap-1.5 text-sm text-muted">
              <CalendarDays aria-hidden size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 self-start" />
              {monatKurz(t.monat)}
            </span>
            <span className="text-sm">{terminText(t, stand)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 mb-0 text-sm">
        <Link to="/spiel/$spielId/kalender" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
          Alle Fristen im Kalender
        </Link>
      </p>
    </section>
  );
}
