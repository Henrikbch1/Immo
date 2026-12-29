import { CircleAlert, Info, X } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../komponenten/Dialog.tsx';
import { knopfPrimaer, knopfUmriss } from '../komponenten/knopf.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { monatLang } from '../spiel/texte.ts';

/**
 * Zwei Tabs, ein Spielstand (B-04). Normalfall: eine Zeile, dass dieser Tab den neueren Stand übernommen hat. Haben beide
 * Tabs gespeichert, entscheidest du; der andere Stand bleibt als eigener Spielstand erhalten.
 */
export function TabAbgleich() {
  const { stand, konflikt, uebernommen, anderswoGeloescht, speicherfehler } = useSpiel();
  const [zu, setZu] = useState(false);
  const [zeileZu, setZeileZu] = useState<number | 'geloescht' | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  if (!konflikt || !stand) {
    if (zu) setZu(false);
    const zeile = anderswoGeloescht ? ('geloescht' as const) : uebernommen;
    if (zeile === null) {
      if (zeileZu !== null) setZeileZu(null);
      return null;
    }
    if (zeileZu === zeile) return null;
    return (
      <div className="mt-2 flex items-start gap-2 border-l-3 border-info bg-info-tint py-2 pr-1 pl-3 text-sm text-fg">
        <Info aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-info" />
        <p role="status" className="m-0 flex-1 py-0.5">
          {zeile === 'geloescht'
            ? 'Du hast dieses Spiel in einem anderen Tab gelöscht. Hier läuft deshalb auch kein Spiel mehr.'
            : `In einem anderen Tab ging es weiter. Dieser Tab zeigt jetzt denselben Stand, ${monatLang(zeile)}.`}
        </p>
        <button
          type="button"
          onClick={() => setZeileZu(zeile)}
          className="flex size-8 shrink-0 items-center justify-center rounded-bedien text-muted hover:bg-raised hover:text-fg"
        >
          <X aria-hidden size={16} />
          <span className="sr-only">Meldung schließen</span>
        </button>
      </div>
    );
  }

  const dort = monatLang(konflikt.monat);
  const hier = monatLang(stand.uhr.monat);
  const gleicherMonat = dort === hier;
  const waehle = async (wahl: 'ANDERER' | 'DIESER') => {
    if (laeuft) return;
    setLaeuft(true);
    await spielStore.loeseKonflikt(
      wahl,
      wahl === 'ANDERER' ? `Aus dem zweiten Tab: ${hier}` : `Aus dem anderen Tab: ${dort}`,
    );
    setLaeuft(false);
  };

  return (
    <>
      <div
        role="alert"
        className="mt-2 flex flex-wrap items-start gap-3 border-l-3 border-critical bg-critical-tint p-3"
      >
        <CircleAlert aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-critical" />
        <div className="min-w-0 flex-1">
          <p className="m-0 font-medium">Nicht gespeichert</p>
          <p className="m-0 mt-1 text-sm">
            In einem anderen Tab wurde weitergespielt. Wähle, welcher Stand gilt, vorher speichert dieser Tab
            nicht.
          </p>
          <button type="button" className={`${knopfUmriss} mt-2`} onClick={() => setZu(false)}>
            Stand wählen
          </button>
        </div>
      </div>
      <Dialog
        offen={!zu}
        onSchliessen={() => setZu(true)}
        titel="In einem anderen Tab weitergespielt"
        fuss={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              data-startfokus
              className={knopfPrimaer}
              aria-disabled={laeuft || undefined}
              onClick={() => void waehle('ANDERER')}
            >
              {gleicherMonat ? 'Stand aus dem anderen Tab übernehmen' : `Stand ${dort} übernehmen`}
            </button>
            <button
              type="button"
              className={knopfUmriss}
              aria-disabled={laeuft || undefined}
              onClick={() => void waehle('DIESER')}
            >
              {gleicherMonat ? 'Mit diesem Stand weiterspielen' : `Mit ${hier} weiterspielen`}
            </button>
          </div>
        }
      >
        <p className="mt-0 mb-3 max-w-prose">
          Immo ist in zwei Tabs offen, und beide haben weitergespielt. Der andere Tab steht im {dort} und ist
          gespeichert. Dieser Tab steht im {hier} und ist noch nicht gespeichert.
        </p>
        <p className="m-0 max-w-prose">
          Wähle, mit welchem Stand du weiterspielst. Der andere bleibt unter „Spielstände“ erhalten.
        </p>
        {speicherfehler ? (
          <p role="alert" className="mt-3 mb-0 max-w-prose text-critical">
            Das hat nicht geklappt, beide Stände sind unverändert. Meldung: {speicherfehler}
          </p>
        ) : null}
      </Dialog>
    </>
  );
}
