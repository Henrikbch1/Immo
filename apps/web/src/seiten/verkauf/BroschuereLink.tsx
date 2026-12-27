import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';

export function BroschuereLink({ objektId }: { objektId: string }) {
  return (
    <Link
      to="/spiel/$spielId/bestand/$objektId/broschuere"
      params={{ spielId: SPIEL_ID, objektId } as never}
      className={textLinkZiel}
    >
      Käuferbroschüre ansehen
    </Link>
  );
}
