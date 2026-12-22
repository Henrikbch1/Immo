import { offeneEntscheidungen, type Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { CircleAlert } from 'lucide-react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { ungeleseneInfos } from '../../spiel/auswertung.ts';
import { useAbschlussAnzeige } from '../../spiel/postAnzeige.ts';
import { monatKurz, NACHRICHT_TEXTE } from '../../spiel/texte.ts';

export function ZuEntscheiden({ stand }: { stand: Spielstand }) {
  const offen = Object.values(stand.posteingang)
    .filter((n) => n.status === 'OFFEN')
    .sort(
      (a, b) =>
        (a.frist ?? Number.MAX_SAFE_INTEGER) - (b.frist ?? Number.MAX_SAFE_INTEGER) || a.monat - b.monat,
    );
  const blockiert = offeneEntscheidungen(stand).length;
  const neu = ungeleseneInfos(stand, useAbschlussAnzeige());

  return (
    <section aria-labelledby="entscheiden-titel">
      <h2 id="entscheiden-titel" className="m-0 mb-1 text-xl">
        Zu entscheiden{offen.length > 0 ? ` (${offen.length})` : ''}
      </h2>
      {offen.length === 0 ? (
        <p className="m-0 border-t border-border-decor pt-3">
          Nichts offen. Du kannst den Monat abschließen.
        </p>
      ) : (
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {offen.slice(0, 3).map((n) => (
            <li key={n.id} className="border-b border-border-decor">
              <NachrichtLink
                nachrichtId={n.id}
                className="flex items-start gap-3 py-3 text-fg no-underline hover:bg-surface"
              >
                <CircleAlert
                  aria-hidden
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-warning"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{NACHRICHT_TEXTE[n.code].titel(n)}</span>
                  <span className="block text-sm text-muted">
                    offen seit {monatKurz(n.monat)}
                    {n.frist !== undefined ? `, Frist ${monatKurz(n.frist)}` : ''}
                    {n.stoppt ? '. „Weiter“ wartet darauf.' : ''}
                  </span>
                </span>
              </NachrichtLink>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 mb-0 text-sm">
        <Link to="/spiel/$spielId/post" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
          {offen.length > 3 ? `Alle ${offen.length} im Posteingang` : 'Zum Posteingang'}
        </Link>
        {neu > 0 ? (
          <span className="text-muted">
            {' '}
            {neu === 1 ? 'Eine neue Nachricht' : `${neu} neue Nachrichten`} zum Lesen.
          </span>
        ) : null}
        {blockiert > 0 ? <span className="sr-only"> „Weiter“ ist angehalten.</span> : null}
      </p>
    </section>
  );
}
