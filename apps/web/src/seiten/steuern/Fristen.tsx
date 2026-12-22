import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { useNamen } from '../../spiel/useNamen.ts';
import type { FensterZeile } from './ansicht.ts';

/**
 * 15-%-Grenze je Objekt als Balken mit Text (S-30): Der Balken ist nur Anschauung (für Hilfstechnik verborgen), der Text darunter nennt den Stand
 * in Worten und Zahlen. Die Füllung wechselt bei Überschreitung zur Warnfarbe; das Wort „überschritten“ steht immer dabei.
 */
export function Fristen({ fenster }: { fenster: FensterZeile[] }) {
  const namen = useNamen();
  if (fenster.length === 0) return null;
  return (
    <ul className="m-0 list-none p-0">
      {fenster.map((f) => (
        <li key={f.objektId} className="border-b border-border-decor py-3">
          <p className="m-0 font-medium">
            <ObjektLink objektId={f.objektId} reiter="kosten" className={textLinkZiel}>
              {namen.objekt(f.objektId)}
            </ObjektLink>
          </p>
          <div aria-hidden className="my-2 h-2 w-full overflow-hidden rounded-blatt bg-surface">
            <div
              className={`h-full ${f.ueberschritten ? 'bg-critical' : 'bg-primary'}`}
              style={{ width: `${f.prozent}%` }}
            />
          </div>
          <p className="m-0 text-sm">{f.prozentText}.</p>
          <p className="mt-1 mb-0 max-w-prose text-sm text-muted">{f.text}</p>
        </li>
      ))}
    </ul>
  );
}
