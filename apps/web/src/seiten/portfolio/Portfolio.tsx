import { portfolio, regionSicht } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { eintraege } from './ansicht.ts';
import { Klumpen } from './Klumpen.tsx';
import { LinsenTabelle } from './LinsenTabelle.tsx';
import { Massenaktionen } from './Massenaktionen.tsx';
import { PortfolioKarten } from './PortfolioKarten.tsx';
import { Summenleiste } from './Summenleiste.tsx';
import { GRUPPEN_IDS, type GruppeId, LINSEN_IDS, type PortfolioSuche, STANDARD_SUCHE } from './suche.ts';
import { GRUPPE_TITEL, LINSE_FRAGE, LINSE_TITEL, SORT_TITEL } from './texte.ts';

const feld = 'min-h-11 rounded-bedien border border-border-control bg-raised px-3 text-base font-normal';

/** Auf schmalen Fenstern wird die Tabelle zu Karten (unter 600 px, 03 S-20 Layout mobil). */
function istSchmal(): boolean {
  return typeof window.matchMedia === 'function' && !window.matchMedia('(min-width: 600px)').matches;
}

/**
 * S-20 Portfolio-Übersicht: Summenleiste, Klumpen und das Register aller Objekte mit fünf Linsen. Die Projektion wird
 * einmal je Spielstand berechnet; Linse, Sortierung und Gruppierung ordnen nur um, sie rechnen nichts neu.
 */
export function Portfolio({
  suche = {},
  onSuche,
}: {
  suche?: Partial<PortfolioSuche>;
  onSuche: (neu: Partial<PortfolioSuche>) => void;
}) {
  const { stand, ladezustand } = useSpiel();
  const welt = weltDerApp();
  const s: PortfolioSuche = { ...STANDARD_SUCHE, ...suche };
  const [ausgewaehlt, setAusgewaehlt] = useState<ReadonlySet<string>>(new Set());
  const [schmal] = useState(istSchmal);

  const p = useMemo(() => (stand ? portfolio(stand, welt) : null), [stand, welt]);
  const regionName = useCallback(
    (id: string) => (stand ? (regionSicht(stand, welt, id)?.name ?? id) : id),
    [stand, welt],
  );
  const liste = useMemo(
    () => (p ? eintraege(p, s.linse, s.sort, s.gruppe, regionName) : []),
    [p, s.linse, s.sort, s.gruppe, regionName],
  );

  const waehle = useCallback((id: string, an: boolean) => {
    setAusgewaehlt((alt) => {
      const neu = new Set(alt);
      if (an) neu.add(id);
      else neu.delete(id);
      return neu;
    });
  }, []);
  const alle = useCallback(
    (an: boolean) => setAusgewaehlt(new Set(an && p ? p.zeilen.map((z) => z.objekt) : [])),
    [p],
  );

  if (!stand || !p || p.zeilen.length === 0)
    return (
      <div className="max-w-5xl">
        <h1 className="mt-0 text-3xl">Portfolio</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Noch kein Objekt</p>
            <p className="mt-1 text-muted">Im Markt findest du Angebote, die zu deinem Rahmen passen.</p>
            <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Markt
            </Link>
          </div>
        )}
      </div>
    );

  const alsKarten = s.ansicht === 'karten' || schmal;
  return (
    <div className="max-w-7xl">
      <p className="mt-0 mb-1 text-sm">
        <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
          Bestand
        </Link>
      </p>
      <h1 className="mt-0 mb-4 text-3xl">Portfolio</h1>
      <Summenleiste summe={p.summe} />
      <Klumpen klumpen={p.klumpen} regionName={regionName} />

      <section aria-labelledby="register-titel">
        <h2 id="register-titel" className="mt-0 mb-1 text-xl">
          Objekte
        </h2>
        <nav aria-label="Linse" className="mb-1 flex flex-wrap gap-x-5 gap-y-1">
          {LINSEN_IDS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={s.linse === l}
              onClick={() => onSuche({ ...suche, linse: l })}
              className={`min-h-11 border-b-2 px-1 text-base ${s.linse === l ? 'border-primary font-semibold' : 'border-transparent text-primary underline hover:no-underline'}`}
            >
              {LINSE_TITEL[l]}
            </button>
          ))}
        </nav>
        <p className="mt-0 mb-3 text-muted">{LINSE_FRAGE[s.linse]}</p>
        <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-2">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Gruppieren
            <select
              value={s.gruppe}
              onChange={(e) => onSuche({ ...suche, gruppe: e.target.value as GruppeId })}
              className={feld}
            >
              {GRUPPEN_IDS.map((g) => (
                <option key={g} value={g}>
                  {GRUPPE_TITEL[g]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Sortieren nach
            <select
              value={s.sort}
              onChange={(e) => onSuche({ ...suche, sort: e.target.value as PortfolioSuche['sort'] })}
              className={feld}
            >
              {Object.entries(SORT_TITEL).map(([id, t]) => (
                <option key={id} value={id}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {!schmal ? (
            <label className="flex flex-col gap-1 text-sm font-medium">
              Ansicht
              <select
                value={s.ansicht}
                onChange={(e) => onSuche({ ...suche, ansicht: e.target.value as PortfolioSuche['ansicht'] })}
                className={feld}
              >
                <option value="tabelle">Tabelle</option>
                <option value="karten">Karten</option>
              </select>
            </label>
          ) : null}
        </div>
        <Massenaktionen
          stand={stand}
          welt={welt}
          ausgewaehlt={ausgewaehlt}
          onLeeren={() => setAusgewaehlt(new Set())}
        />
        {alsKarten ? (
          <PortfolioKarten
            eintraege={liste}
            linse={s.linse}
            ausgewaehlt={ausgewaehlt}
            onWaehle={waehle}
            regionName={regionName}
          />
        ) : (
          <LinsenTabelle
            eintraege={liste}
            linse={s.linse}
            ausgewaehlt={ausgewaehlt}
            onWaehle={waehle}
            onAlle={alle}
            regionName={regionName}
          />
        )}
        <p className="mt-4 mb-0 text-sm text-muted">
          Marktwerte sind die Mitte eines Modellbands, kein Gutachten. Die Karten-Ansicht mit Kreisen auf der
          Karte kommt in einem späteren Sprint.
        </p>
      </section>
    </div>
  );
}
