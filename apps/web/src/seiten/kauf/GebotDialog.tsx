import { gruppiereDeEingabe, parseDeZahl } from '@immo/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../../komponenten/Dialog.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { VorherNachher } from '../../komponenten/VorherNachher.tsx';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import type { GebotAnsicht } from './gebot.ts';

/**
 * Gebot S-18: Betragsfeld mit Höchstpreis daneben, Konkurrenz, Hebel, Folgenvorschau und ein Knopf, der Betrag
 * und Folge nennt. Das Gebot bindet nicht, erst der Notarvertrag.
 */
export function GebotDialog({
  offen,
  onSchliessen,
  dealId,
  a,
  onAbgegeben,
}: {
  offen: boolean;
  onSchliessen: () => void;
  dealId: string;
  a: GebotAnsicht;
  onAbgegeben: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [wert, setWert] = useState(() => gruppiereDeEingabe(String(Math.round(a.vorschlagCent / 100))));
  const [fehler, setFehler] = useState<string | null>(null);
  const euroWert = parseDeZahl(wert);
  const preisCent = euroWert !== null && Number.isInteger(euroWert) && euroWert > 0 ? euroWert * 100 : null;
  const vorschau = useVorschau(
    offen && preisCent !== null ? { typ: 'kaufangebot', dealId, preisCent } : null,
  );
  const ueberHoechst = a.hoechstpreisCent !== null && preisCent !== null && preisCent > a.hoechstpreisCent;
  const fehlerCode = vorschau && !vorschau.ok ? vorschau.fehler[0]?.code : undefined;
  // Grund für den deaktivierten Primärknopf, im Fuß direkt über dem Knopf (O-04).
  const grund =
    preisCent === null ? 'Gib einen Betrag in ganzen Euro ein.' : fehlerCode ? FEHLER_TEXTE[fehlerCode] : '';

  const abgeben = () => {
    if (preisCent === null) return;
    const r = fuehreAus({ typ: 'kaufangebot', dealId, preisCent });
    if (!r.ok) {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    setFehler(null);
    onSchliessen();
    onAbgegeben(`Gebot über ${euro(preisCent, true)} abgegeben. Der Verkäufer antwortet im nächsten Monat.`);
  };

  return (
    <Dialog
      offen={offen}
      onSchliessen={onSchliessen}
      titel="Gebot abgeben"
      fuss={
        <div className="flex flex-col gap-3">
          <p id="gebot-grund" role="status" className="m-0 min-h-0 font-medium empty:hidden">
            {grund}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" className={knopfUmriss} onClick={onSchliessen}>
              Abbrechen
            </button>
            <button
              type="button"
              className={knopfPrimaer}
              aria-disabled={preisCent === null || fehlerCode !== undefined}
              aria-describedby={grund ? 'gebot-grund' : undefined}
              onClick={preisCent !== null && fehlerCode === undefined ? abgeben : undefined}
            >
              {preisCent !== null
                ? `Gebot über ${euro(preisCent, true)} abgeben (bindet dich nicht, erst der Notarvertrag)`
                : 'Gebot abgeben'}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 mittel:grid-cols-2">
        <Zahlenfeld
          label="Dein Gebot"
          wert={wert}
          onChange={setWert}
          einheit="€"
          min={1}
          max={100_000_000}
          ganzzahl
          startfokus
          hinweis={`Angebotspreis ${euro(a.angebotspreisCent, true)}`}
        />
        <div>
          <p className="m-0 text-sm font-medium">Dein Höchstpreis</p>
          <p className="tabular mt-1 mb-0 text-2xl font-semibold">
            {a.hoechstpreisCent !== null ? euro(a.hoechstpreisCent, true) : 'nicht berechenbar'}
          </p>
          <p className="mt-1 mb-0 text-sm text-muted">
            Bis hierhin bleibt dein Überschuss nach Zins und Tilgung im Monat bei mindestens 0 €. Gerechnet
            mit {euro(a.eigenkapitalCent, true)} Eigenkapital über deiner Reserve und dem Beispielzins.
          </p>
        </div>
      </div>
      {ueberHoechst ? (
        <p className="mt-3 mb-0 flex items-start gap-2 font-medium">
          <TriangleAlert aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
          <span>Dieses Gebot liegt über deinem Höchstpreis. Du zahlst dann monatlich drauf.</span>
        </p>
      ) : null}
      {a.warnung ? (
        <p className="mt-3 mb-0 flex items-start gap-2 font-medium">
          <TriangleAlert aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
          <span>{a.warnung}</span>
        </p>
      ) : null}
      <p className="mt-3 mb-0 text-muted">{a.konkurrenz}</p>
      <ul className="mt-3 mb-4 list-disc space-y-1 pl-5">
        {a.hebel.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
      {vorschau?.ok ? <VorherNachher vorschau={vorschau} /> : null}
      {fehler ? (
        <p role="alert" className="mt-3 mb-0 font-medium text-critical">
          {fehler}
        </p>
      ) : null}
    </Dialog>
  );
}
