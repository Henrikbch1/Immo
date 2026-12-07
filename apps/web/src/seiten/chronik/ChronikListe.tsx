import type { ChronikEintrag, MonatsGruppe } from './ansicht.ts';
import { TYP_NAME } from './ansicht.ts';

/** Liste je Monat mit Überschrift; der Typ steht als Wort, nie nur über Farbe. Keine Live-Region (03 S-10). */
export function ChronikListe({
  gruppen,
  gewaehlt,
  onWaehlen,
}: {
  gruppen: MonatsGruppe[];
  gewaehlt: string | null;
  onWaehlen: (e: ChronikEintrag) => void;
}) {
  return (
    <div>
      {gruppen.map((g) => (
        <section key={g.monat} aria-labelledby={`monat-${g.monat}`} className="mb-4">
          <h2 id={`monat-${g.monat}`} className="sticky top-0 z-10 m-0 bg-canvas py-1 text-lg">
            {g.monatText}
          </h2>
          <ul className="m-0 list-none p-0">
            {g.eintraege.map((e) => (
              <li key={e.id} className="border-b border-border-decor">
                <button
                  type="button"
                  onClick={() => onWaehlen(e)}
                  aria-current={gewaehlt === e.id ? 'true' : undefined}
                  className="block min-h-11 w-full py-2 text-left hover:bg-surface aria-[current=true]:bg-surface"
                >
                  <span className="block text-sm text-muted">{TYP_NAME[e.typ]}</span>
                  <span className="block font-medium">{e.titel}</span>
                  {e.detail ? <span className="block text-sm text-muted">{e.detail}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
