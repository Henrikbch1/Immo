import { offenesGegenangebot, type Spielstand } from '@immo/sim-core';
import { useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';

/**
 * Gegenangebot direkt in der Verhandlung annehmen (S-18 Aktion „Gegenangebot annehmen“). Der Knopf nennt Betrag und Folge:
 * Annehmen bindet dich nicht, erst der Notarvertrag; der Verkäufer setzt danach den Vertragsentwurf auf. Bis zum Termin kannst du
 * den Kauf abbrechen.
 */
export function GegenangebotAnnehmen({
  stand,
  dealId,
  onAngenommen,
}: {
  stand: Spielstand;
  dealId: string;
  onAngenommen: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const deal = stand.deals[dealId];
  const g = deal ? offenesGegenangebot(deal, stand.uhr.monat) : null;
  if (!g) return null;
  const annehmen = () => {
    const r = fuehreAus({ typ: 'gegenangebotAnnehmen', dealId });
    if (!r.ok) {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    setFehler(null);
    onAngenommen(
      `Gegenangebot über ${euro(g.preisCent, true)} angenommen. Der Notar bereitet den Vertragsentwurf vor.`,
    );
  };
  return (
    <div className="mb-3">
      <p className="mt-0 mb-2 max-w-prose">
        Der Verkäufer verlangt {euro(g.preisCent, true)}. Das Angebot gilt bis {monatLang(g.gueltigBis)}.
      </p>
      <button type="button" className={knopfPrimaer} onClick={annehmen}>
        {`Gegenangebot über ${euro(g.preisCent, true)} annehmen (bindet dich nicht, erst der Notarvertrag)`}
      </button>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-critical">
          {fehler}
        </p>
      ) : null}
    </div>
  );
}
