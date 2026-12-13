import { useEffect } from 'react';

/** Setzt den Dokumenttitel der Seite („Lernpfad, Immo“), damit Screenreader und Tab-Leiste den Seitenwechsel erkennen (WCAG 2.4.2). */
export function useSeitentitel(titel: string) {
  useEffect(() => {
    const alt = document.title;
    document.title = `${titel}, Immo`;
    return () => {
      document.title = alt;
    };
  }, [titel]);
}
