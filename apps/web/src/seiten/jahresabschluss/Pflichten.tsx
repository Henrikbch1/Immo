import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import type { PflichtZeile } from './ansicht.ts';

function ZielLink({ p }: { p: PflichtZeile }) {
  if (p.ziel.typ === 'abrechnung') {
    return (
      <Link
        to="/spiel/$spielId/bestand/$objektId/abrechnung/$jahr"
        params={{ spielId: SPIEL_ID, objektId: p.ziel.objektId, jahr: String(p.ziel.jahr) } as never}
        className={textLinkZiel}
      >
        {p.zielText}
        <span className="sr-only">: {p.titel}</span>
      </Link>
    );
  }
  return (
    <a href="#steuer" className={textLinkZiel}>
      {p.zielText}
      <span className="sr-only">: {p.titel}</span>
    </a>
  );
}

/** Pflichten des Jahres (03 §3.7.1 Phase C): beliebige Reihenfolge, jede mit Frist, Zustand und Folge bei Versäumnis. */
export function Pflichten({ pflichten }: { pflichten: PflichtZeile[] }) {
  if (pflichten.length === 0) {
    return (
      <p className="mt-0 mb-0 max-w-prose text-muted">
        In diesem Jahr gab es nichts abzurechnen und nichts zu erklären. Sobald du ein Objekt im Bestand hast,
        stehen hier jedes Jahr die Abrechnungen und die Steuererklärung.
      </p>
    );
  }
  return (
    <ul className="m-0 list-none p-0">
      {pflichten.map((p) => (
        <li
          key={p.id}
          className="grid gap-x-6 gap-y-1 border-b border-border-decor py-3 sm:grid-cols-[1fr_auto]"
        >
          <div>
            <p className="m-0 font-medium">{p.titel}</p>
            <p className="m-0 text-sm text-muted">{p.bezug}</p>
            {p.folgeText ? <p className="mt-1 mb-0 max-w-prose text-sm">{p.folgeText}</p> : null}
          </div>
          <div className="sm:text-right">
            <p className={`m-0 ${p.zustand === 'erledigt' ? 'text-muted' : 'font-medium'}`}>
              {p.zustandText}
            </p>
            <p className="m-0 text-sm text-muted">
              {p.zustand === 'erledigt' || p.zustand === 'versaeumt' ? 'Frist war' : 'Frist Ende'}{' '}
              {p.fristText}
            </p>
            <p className="mt-1 mb-0">
              <ZielLink p={p} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
