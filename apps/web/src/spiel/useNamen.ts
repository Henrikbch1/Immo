import { useSpiel } from './app.ts';
import { einheitName, objektName } from './namen.ts';

/** Namen von Objekten und Einheiten für Bausteine, die den Spielstand nicht selbst bekommen. */
export function useNamen() {
  const { stand } = useSpiel();
  return {
    objekt: (id: string) => (stand ? objektName(stand, id) : 'Objekt'),
    einheit: (id: string) => (stand ? einheitName(stand, id) : 'Einheit'),
  };
}
