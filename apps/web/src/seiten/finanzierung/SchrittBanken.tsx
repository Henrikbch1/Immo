import { monatLang } from '../../spiel/texte.ts';
import type { BankKarte } from './ansicht.ts';

/** Schritt 4 (S-17): Banken wählen. Mindestens drei Angebote mit gleichen Eckdaten sind der Tipp. */
export function SchrittBanken({
  banken,
  gewaehlt,
  onUmschalten,
}: {
  banken: BankKarte[];
  gewaehlt: readonly string[];
  onUmschalten: (id: string) => void;
}) {
  return (
    <div>
      <p className="mt-0 text-muted">
        Frag möglichst mehrere Banken mit denselben Eckdaten an und vergleiche.
      </p>
      <ul className="m-0 grid list-none gap-4 p-0 erweitert:grid-cols-3">
        {banken.map((b) => (
          <li key={b.id} className="rounded-blatt border border-border-decor p-4">
            <label className="flex items-center gap-3 font-medium">
              <input
                type="checkbox"
                checked={gewaehlt.includes(b.id)}
                onChange={() => onUmschalten(b.id)}
                className="size-5"
              />
              {b.name}
            </label>
            <ul className="mt-2 mb-2 list-disc pl-5 text-sm text-muted">
              {b.profilHinweise.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <p className="m-0 text-sm">
              Antwort zwischen {monatLang(b.antwortZwischen[0])} und {monatLang(b.antwortZwischen[1])}
            </p>
          </li>
        ))}
        <li className="rounded-blatt border border-dashed border-border-control p-4 text-muted">
          <p className="m-0 font-medium text-fg">Vermittler</p>
          <p className="m-0 text-sm">Fragt mehrere Banken auf einmal an. Das gibt es erst später im Spiel.</p>
        </li>
      </ul>
    </div>
  );
}
