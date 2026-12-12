import { type Rolle, type Spielstand, WAEHLBARE_ROLLEN, type Welt } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useId, useMemo, useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { ROLLE_NAME } from '../delegation/ansicht.ts';
import { auswahlText } from './ansicht.ts';
import { erhoehungVorschau, verwaltungVorschau } from './massenaktion.ts';

type Aktion = 'erhoehung' | 'verwaltung' | null;

/**
 * Massenaktionsleiste (S-20): erscheint mit der Auswahl als `toolbar` mit Anzahl. Jede Aktion zeigt erst ihre Folgen.
 * „Stresstest auf Portfolio“ führt ins Szenario-Labor.
 */
export function Massenaktionen({
  stand,
  welt,
  ausgewaehlt,
  onLeeren,
}: {
  stand: Spielstand;
  welt: Welt;
  ausgewaehlt: ReadonlySet<string>;
  onLeeren: () => void;
}) {
  const befehl = useBefehl();
  const [aktion, setAktion] = useState<Aktion>(null);
  const [rolle, setRolle] = useState<Rolle>('HAUSVERWALTUNG');
  const [meldung, setMeldung] = useState('');
  const rolleId = useId();
  const n = ausgewaehlt.size;
  const erhoehung = useMemo(
    () => (aktion === 'erhoehung' ? erhoehungVorschau(stand, welt, ausgewaehlt) : null),
    [aktion, stand, welt, ausgewaehlt],
  );
  const verwaltung = useMemo(
    () => (aktion === 'verwaltung' ? verwaltungVorschau(stand, ausgewaehlt, rolle) : null),
    [aktion, stand, ausgewaehlt, rolle],
  );

  if (n === 0) return null;

  const beauftragen = () => {
    if (!verwaltung) return;
    let ok = 0;
    let fehler = '';
    for (const objektId of verwaltung.objekte) {
      const r = befehl({ typ: 'delegieren', objektId, rolle });
      if (r.ok) ok += 1;
      else fehler = FEHLER_TEXTE[r.fehler.code];
    }
    setMeldung(
      `${formatZahl(ok)} von ${formatZahl(verwaltung.objekte.length)} Objekten beauftragt${fehler ? `. Bei den übrigen: ${fehler}` : '.'}`,
    );
    setAktion(null);
  };

  return (
    <section
      aria-label="Aktionen für die Auswahl"
      className="mb-4 rounded-blatt border border-border-control bg-surface p-3"
    >
      <div role="toolbar" aria-label="Massenaktionen" className="flex flex-wrap items-center gap-3">
        <strong aria-live="polite">{auswahlText(n)}</strong>
        <button type="button" className={knopfUmriss} onClick={() => setAktion('erhoehung')}>
          Mieterhöhung prüfen
        </button>
        <button type="button" className={knopfUmriss} onClick={() => setAktion('verwaltung')}>
          Verwaltung beauftragen
        </button>
        <Link to="/spiel/$spielId/labor" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
          Stresstest im Szenario-Labor
        </Link>
        <button type="button" className={textLink} onClick={onLeeren}>
          Auswahl aufheben
        </button>
      </div>
      <p className="mt-2 mb-0 text-sm text-muted">
        Der Stresstest rechnet dein ganzes Portfolio auf einer Kopie, ohne dein Spiel zu verändern.
      </p>
      {meldung ? (
        <p role="status" className="mt-2 mb-0">
          {meldung}
        </p>
      ) : null}
      {erhoehung ? (
        <div className="mt-3 border-t border-border-decor pt-3">
          <p className="mt-0 mb-2 max-w-prose">
            {erhoehung.einheiten === 0
              ? 'In deiner Auswahl ist im Moment keine Mieterhöhung zulässig. Prüfen kostet nichts und ändert nichts.'
              : `${formatZahl(erhoehung.einheiten)} ${erhoehung.einheiten === 1 ? 'Einheit' : 'Einheiten'} in ${formatZahl(erhoehung.objekte)} ${erhoehung.objekte === 1 ? 'Objekt' : 'Objekten'} dürfen jetzt erhöht werden, zusammen etwa ${euro(erhoehung.potenzialCent, true)} mehr Kaltmiete im Monat (Vergleichsmiete geschätzt). Es wird nichts verschickt: Du entscheidest je Einheit im Assistenten.`}
          </p>
          <Link
            to="/spiel/$spielId/bestand/einheiten"
            params={{ spielId: SPIEL_ID }}
            search={{ filter: 'erhoehung' } as never}
            className={knopfPrimaer}
          >
            Einheiten mit möglicher Erhöhung öffnen
          </Link>
        </div>
      ) : null}
      {verwaltung ? (
        <div className="mt-3 border-t border-border-decor pt-3">
          <label htmlFor={rolleId} className="mb-1 block text-sm font-medium">
            Wer soll die Verwaltung übernehmen?
          </label>
          <select
            id={rolleId}
            value={rolle}
            onChange={(e) => setRolle(e.target.value as Rolle)}
            className="mb-2 min-h-11 rounded-bedien border border-border-control bg-raised px-3"
          >
            {WAEHLBARE_ROLLEN.map((r) => (
              <option key={r} value={r}>
                {ROLLE_NAME[r]}
              </option>
            ))}
          </select>
          <p className="mt-0 mb-2 max-w-prose">
            {verwaltung.objekte.length === 0
              ? 'Alle ausgewählten Objekte haben diese Verwaltung schon.'
              : `${formatZahl(verwaltung.objekte.length)} ${verwaltung.objekte.length === 1 ? 'Objekt' : 'Objekte'} ${verwaltung.objekte.length === 1 ? 'wechselt' : 'wechseln'} zur ${ROLLE_NAME[rolle]}. Du zahlst ${euro(verwaltung.honorarCent, true)} im Monat Honorar und ${verwaltung.apFreiDelta >= 0 ? 'gewinnst' : 'verlierst'} ${formatZahl(Math.abs(verwaltung.apFreiDelta))} AP im Monat.${verwaltung.schonBeauftragt > 0 ? ` ${formatZahl(verwaltung.schonBeauftragt)} bleiben unverändert.` : ''}`}
          </p>
          <button
            type="button"
            className={knopfPrimaer}
            aria-disabled={verwaltung.objekte.length === 0}
            onClick={() => (verwaltung.objekte.length > 0 ? beauftragen() : undefined)}
          >
            {ROLLE_NAME[rolle]} für {formatZahl(verwaltung.objekte.length)}{' '}
            {verwaltung.objekte.length === 1 ? 'Objekt' : 'Objekte'} beauftragen
          </button>{' '}
          <button type="button" className={knopfUmriss} onClick={() => setAktion(null)}>
            Abbrechen
          </button>
        </div>
      ) : null}
    </section>
  );
}
