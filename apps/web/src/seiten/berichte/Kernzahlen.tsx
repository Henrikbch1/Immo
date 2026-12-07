import type { KernZeile } from './ansicht.ts';

/** Vier Kernkennzahlen als Zahlenreihe: Wert groß, Veränderung darunter in Worten (Vorzeichen im Text, nicht nur Farbe). */
export function Kernzahlen({
  zeilen,
  onErklaerung,
}: {
  zeilen: KernZeile[];
  onErklaerung: (schluessel: string) => void;
}) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-5 mittel:grid-cols-4">
      {zeilen.map((k) => (
        <div key={k.id} className="min-w-0 border-t border-border-decor pt-2">
          <dt className="text-sm text-muted">{k.titel}</dt>
          <dd className="m-0">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Wie wurde das berechnet? ${k.titel}: ${k.wertText}`}
              onClick={() => onErklaerung(k.schluessel)}
              className="tabular font-display min-h-6 rounded-bedien text-2xl font-semibold underline decoration-dotted underline-offset-4 hover:decoration-solid"
            >
              {k.wertText}
            </button>
            <span className="block text-sm text-muted">
              {k.deltaText ?? 'Noch kein Vorjahr zum Vergleichen'}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
