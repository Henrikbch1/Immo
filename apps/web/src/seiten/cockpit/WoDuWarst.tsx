import type { Spielstand } from '@immo/sim-core';
import { useState } from 'react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { useSpiel } from '../../spiel/app.ts';
import { monatLang } from '../../spiel/texte.ts';
import { pauseSeit, rueckkehrZeilen } from './rueckkehr.ts';
import { rueckkehrSpeicher } from './rueckkehrSpeicher.ts';

/** Nach einer Pause: deine letzten Entscheidungen in drei Zeilen. Verschwindet mit deiner ersten Handlung. */
export function WoDuWarst({ stand }: { stand: Spielstand }) {
  const { zuletztGespielt } = useSpiel();
  const { an } = rueckkehrSpeicher.use();
  const [zu, setZu] = useState(false);
  const seit = an && !zu ? pauseSeit(zuletztGespielt, new Date()) : null;
  const zeilen = seit ? rueckkehrZeilen(stand) : [];
  if (zeilen.length === 0) return null;
  return (
    <section aria-labelledby="rueckkehr-titel" className="mb-8 border-l-2 border-border-control pl-4">
      <h2 id="rueckkehr-titel" className="m-0 text-xl">
        Wo du warst
      </h2>
      <p className="mt-1 mb-2 max-w-prose text-muted">
        Du hast zuletzt am {seit} gespielt. Im Spiel ist es {monatLang(stand.uhr.monat)}. Das hast du zuletzt
        entschieden:
      </p>
      <ul className="m-0 list-none p-0">
        {zeilen.map((z) => (
          <li key={z.id} className="grid gap-x-4 py-0.5 mittel:grid-cols-[9rem_minmax(0,1fr)]">
            <span className="tabular text-sm text-muted mittel:pt-0.5">{z.monatText}</span>
            <span>{z.text}</span>
          </li>
        ))}
      </ul>
      <button type="button" className={`${textLinkZiel} mt-1`} onClick={() => setZu(true)}>
        Ausblenden
      </button>
    </section>
  );
}
