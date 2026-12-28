import { Link } from '@tanstack/react-router';
import { SPIEL_ID } from '../../shell/navigation.ts';

export function UnterlagenLink({ id, text, className }: { id: string; text: string; className: string }) {
  return (
    <Link
      to="/spiel/$spielId/markt/$angebotId/unterlagen"
      params={{ spielId: SPIEL_ID, angebotId: id } as { spielId: string; angebotId: string }}
      className={className}
    >
      {text}
    </Link>
  );
}
