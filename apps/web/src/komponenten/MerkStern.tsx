import { Star } from 'lucide-react';
import { useBefehl, useSpielAuswahl } from '../spiel/hooks.ts';

/**
 * Stern zum Merken (03 S-16): Umschaltknopf mit gleichbleibendem Namen (sichtbarer Text steckt im Namen, WCAG 2.5.3); der Zustand steht in `aria-pressed` und als ausgefüllter Stern. Ein Befehl je
 * Klick, den der Rückgängig-Hinweis der Shell zurücknimmt.
 */
export function MerkStern({ angebotId, titel }: { angebotId: string; titel: string }) {
  const gemerkt = useSpielAuswahl((z) => z.stand !== null && Object.hasOwn(z.stand.merkliste, angebotId));
  const fuehreAus = useBefehl();
  return (
    <button
      type="button"
      aria-pressed={gemerkt}
      aria-label={`Merken: ${titel}`}
      onClick={() => fuehreAus({ typ: gemerkt ? 'entmerken' : 'merken', angebotId })}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-bedien px-2 text-sm text-primary hover:bg-surface"
    >
      <Star
        aria-hidden
        size={18}
        strokeWidth={1.75}
        className={gemerkt ? 'fill-primary text-primary' : 'text-muted'}
      />
      <span>Merken</span>
    </button>
  );
}
