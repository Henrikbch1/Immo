import { textLinkZiel } from './knopf.ts';

/** Textknopf „Wie wurde das berechnet?“, der die Erklär-Karte (O-01) zu einer Zahl im Fließtext öffnet. */
export function ErklaerLink({ was, onClick }: { was: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`Wie wurde das berechnet? ${was}`}
      className={`${textLinkZiel} text-sm`}
      onClick={onClick}
    >
      Wie wurde das berechnet?
    </button>
  );
}
