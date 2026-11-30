import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { SPIEL_ID } from '../shell/navigation.ts';
import type { PostFilter } from '../spiel/auswertung.ts';

/**
 * Link auf eine Nachricht im Posteingang. Die Bereichsrouten haben den Pfadtyp `/spiel/$spielId/${string}`,
 * der auch `post/$nachrichtId` überdeckt; deshalb hier einmal die Parameter ohne Typprüfung des Routers.
 */
export function NachrichtLink({
  nachrichtId,
  filter,
  className,
  aktuell = false,
  onClick,
  children,
}: {
  nachrichtId: string;
  filter?: PostFilter;
  className?: string;
  aktuell?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  const params = { spielId: SPIEL_ID, nachrichtId } as { spielId: string };
  return (
    <Link
      to="/spiel/$spielId/post/$nachrichtId"
      params={params}
      {...(filter ? { search: { filter } } : {})}
      {...(className ? { className } : {})}
      {...(onClick ? { onClick } : {})}
      aria-current={aktuell ? 'true' : undefined}
    >
      {children}
    </Link>
  );
}
