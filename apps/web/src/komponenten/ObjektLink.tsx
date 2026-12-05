import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { SPIEL_ID } from '../shell/navigation.ts';

/**
 * Link auf ein Objekt, optional mit Reiter, oder auf die Vermietung einer Einheit. Die Bereichsrouten haben den
 * Pfadtyp `/spiel/$spielId/${string}`, der auch `bestand/$objektId` überdeckt; deshalb hier einmal die Parameter
 * ohne Typprüfung des Routers (wie `NachrichtLink`).
 */
export function ObjektLink({
  objektId,
  einheitId,
  reiter,
  review,
  className,
  children,
}: {
  objektId: string;
  einheitId?: string;
  reiter?: string;
  review?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const params = { spielId: SPIEL_ID, objektId, ...(einheitId ? { einheitId } : {}) } as { spielId: string };
  const gemeinsam = { params, ...(className ? { className } : {}) };
  if (review)
    return (
      <Link to="/spiel/$spielId/bestand/$objektId/review" {...gemeinsam}>
        {children}
      </Link>
    );
  return einheitId ? (
    <Link to="/spiel/$spielId/bestand/$objektId/vermieten/$einheitId" {...gemeinsam}>
      {children}
    </Link>
  ) : (
    <Link
      to="/spiel/$spielId/bestand/$objektId"
      {...gemeinsam}
      {...(reiter ? { search: { reiter } as never } : {})}
    >
      {children}
    </Link>
  );
}
