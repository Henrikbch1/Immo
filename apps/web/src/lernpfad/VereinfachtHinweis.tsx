import { Link } from '@tanstack/react-router';
import { textLink } from '../komponenten/knopf.ts';
import { istVereinfacht, type KennzahlGruppe, vereinfachtText } from './modellStufe.ts';
import { useModellStufe } from './useModellStufe.ts';

/**
 * Hinweis für einen ganzen Bereich, der in der aktuellen Stufe des Lernpfads noch nicht erklärt ist (03 §3.11): die Werte bleiben
 * sichtbar, der Text nennt sie „pauschal geschätzt“ und verweist auf das Kapitel. Ohne Lernpfad-Stufe (Standard, Profi, freies Spiel) steht nichts da.
 */
export function VereinfachtHinweis({ gruppe }: { gruppe: KennzahlGruppe }) {
  const stufe = useModellStufe();
  if (!istVereinfacht(stufe, gruppe)) return null;
  const h = vereinfachtText(gruppe);
  return (
    <p role="note" className="mt-0 mb-4 max-w-prose border-l-3 border-info bg-info-tint p-3">
      {h.text}.{' '}
      <Link to="/lernpfad/$kapitel" params={{ kapitel: h.kapitel }} className={textLink}>
        Zum Kapitel {h.kapitel}
      </Link>
    </p>
  );
}
