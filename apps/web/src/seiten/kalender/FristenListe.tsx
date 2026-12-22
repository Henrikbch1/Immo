import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import type { FristZeile, MonatsGruppe, Ziel } from './ansicht.ts';

function ZielLink({ ziel, text }: { ziel: Ziel; text: string }) {
  if (ziel.typ === 'abrechnung') {
    return (
      <Link
        to="/spiel/$spielId/bestand/$objektId/abrechnung/$jahr"
        params={{ spielId: SPIEL_ID, objektId: ziel.objektId, jahr: String(ziel.jahr) } as never}
        className={textLinkZiel}
      >
        {text}
      </Link>
    );
  }
  if (ziel.typ === 'steuern') {
    return (
      <Link
        to="/spiel/$spielId/steuern"
        params={{ spielId: SPIEL_ID }}
        search={{ jahr: ziel.jahr } as never}
        className={textLinkZiel}
      >
        {text}
      </Link>
    );
  }
  if (ziel.typ === 'jahresabschluss') {
    return (
      <Link
        to="/spiel/$spielId/jahresabschluss"
        params={{ spielId: SPIEL_ID }}
        search={{ jahr: ziel.jahr } as never}
        className={textLinkZiel}
      >
        {text}
      </Link>
    );
  }
  if (ziel.typ === 'anschluss') {
    return (
      <Link
        to="/spiel/$spielId/finanzen/kredit/$darlehenId/anschluss"
        params={{ spielId: SPIEL_ID, darlehenId: ziel.darlehenId } as never}
        className={textLinkZiel}
      >
        {text}
      </Link>
    );
  }
  if (ziel.typ === 'einheit') {
    return (
      <Link
        to="/spiel/$spielId/bestand/$objektId/einheit/$einheitId"
        params={{ spielId: SPIEL_ID, objektId: ziel.objektId, einheitId: ziel.einheitId } as never}
        className={textLinkZiel}
      >
        {text}
      </Link>
    );
  }
  return (
    <ObjektLink objektId={ziel.objektId} reiter={ziel.reiter} className={textLinkZiel}>
      {text}
    </ObjektLink>
  );
}

function Eintrag({ f }: { f: FristZeile }) {
  const namen = useNamen();
  return (
    <li className="border-b border-border-decor py-3">
      <p className="m-0 font-medium">{f.titel}</p>
      <p className="mt-1 mb-1 max-w-prose">{f.text}</p>
      <p className="m-0 flex flex-wrap items-center gap-x-4 text-sm text-muted">
        <span>{f.artText}</span>
        {f.objektId ? (
          <span>{f.einheitId ? namen.einheit(f.einheitId) : namen.objekt(f.objektId)}</span>
        ) : null}
        <span>{f.sicherheit}</span>
        {f.ziel ? <ZielLink ziel={f.ziel} text={f.zielText} /> : null}
      </p>
    </li>
  );
}

/** Listenansicht: ein Abschnitt je Monat, darin die Fristen. Das ist die Standardansicht (Screenreader gleichwertig). */
export function FristenListe({ gruppen }: { gruppen: readonly MonatsGruppe[] }) {
  return (
    <div>
      {gruppen.map((g) => (
        <section key={g.monat} aria-labelledby={`monat-${g.monat}`} className="mt-6">
          <h2 id={`monat-${g.monat}`} className="mt-0 mb-1 text-xl">
            {g.titel}
          </h2>
          <ul className="m-0 list-none border-t border-border-decor p-0">
            {g.eintraege.map((f) => (
              <Eintrag key={f.id} f={f} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
