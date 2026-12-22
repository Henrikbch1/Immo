import { KAPITEL } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { textLink } from '../komponenten/knopf.ts';
import { SPIEL_ID } from '../shell/navigation.ts';

/** Link zurück ins laufende Kapitel; nichts, wenn das Szenario zu keinem Kapitel gehört. */
export default function LaufendesKapitel({ szenario }: { szenario: string }) {
  const kapitel = KAPITEL.find((k) => k.szenario === szenario);
  if (!kapitel) return null;
  return (
    <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={textLink}>
      Zum laufenden Kapitel {kapitel.nummer}
    </Link>
  );
}
