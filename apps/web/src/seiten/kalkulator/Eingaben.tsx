import { ALLE_PARAMETER, BUNDESLAENDER, type Bundesland, grestParameter } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { type ReactNode, useId } from 'react';
import { StatusBadge } from '../../komponenten/StatusBadge.tsx';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { type Ansicht, type KalkulatorEingabe, LAENDER, P_MAKLER, P_ZINS } from './ansicht.ts';

/** Liefert den Setzer für ein Feld des Eingabestands. */
export type Setze = <K extends keyof KalkulatorEingabe>(feld: K) => (wert: KalkulatorEingabe[K]) => void;

const FORMULAR =
  'grid gap-x-6 gap-y-2 rounded-blatt border border-border-decor bg-surface p-4 mittel:grid-cols-2 gross:grid-cols-3';

function Auswahl({
  label,
  wert,
  onChange,
  children,
}: {
  label: string;
  wert: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        value={wert}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3 text-fg"
      >
        {children}
      </select>
      <div className="mt-1 min-h-5 text-sm text-muted">Satz am Tag des Erwerbs</div>
    </div>
  );
}

type Props = { eingabe: KalkulatorEingabe; ansicht: Ansicht; setze: Setze };

/** Formular „Objekt“: Kaufpreis, Fläche, Miete, Hausgeld, Bundesland. */
export function ObjektFormular({ eingabe: e, ansicht, setze }: Props) {
  return (
    <form aria-label="Objekt" onSubmit={(ev) => ev.preventDefault()} className={FORMULAR}>
      <Zahlenfeld
        label="Kaufpreis"
        einheit="€"
        wert={e.kaufpreis}
        onChange={setze('kaufpreis')}
        min={10_000}
        max={20_000_000}
      />
      <Zahlenfeld
        label="Wohnfläche"
        einheit="m²"
        wert={e.flaeche}
        onChange={setze('flaeche')}
        min={10}
        max={2_000}
      />
      <Zahlenfeld
        label="Kaltmiete pro Monat (Ist)"
        einheit="€"
        wert={e.miete}
        onChange={setze('miete')}
        min={50}
        max={100_000}
        hinweis="Nettokaltmiete laut Mietvertrag"
      />
      <Zahlenfeld
        label="Hausgeld pro Monat"
        einheit="€"
        wert={e.hausgeld}
        onChange={setze('hausgeld')}
        min={0}
        max={10_000}
        hinweis="Gesamtes Hausgeld an die WEG"
      />
      <Zahlenfeld
        label="davon nicht umlagefähig"
        einheit="€"
        wert={e.nichtUmlagefaehig}
        onChange={setze('nichtUmlagefaehig')}
        min={0}
        max={ansicht.nichtUmlagefaehigMax}
        hinweis="z. B. Verwaltung, Erhaltungsrücklage; trägst du selbst"
      />
      <Auswahl label="Bundesland" wert={e.land} onChange={(v) => setze('land')(v as Bundesland)}>
        {BUNDESLAENDER.map((l) => (
          <option key={l} value={l}>
            {LAENDER[l]}, Grunderwerbsteuer {formatProzentAusBp(ALLE_PARAMETER[grestParameter(l)].wert, 1)}
          </option>
        ))}
      </Auswahl>
    </form>
  );
}

/** Formular „Annahmen“: Baujahr, Finanzierung, Ausstattung, Makler. */
export function Annahmen({ eingabe: e, ansicht, setze }: Props) {
  return (
    <form aria-label="Annahmen" onSubmit={(ev) => ev.preventDefault()} className={`mt-4 ${FORMULAR}`}>
      <Zahlenfeld
        label="Baujahr"
        einheit=""
        wert={e.baujahr}
        onChange={setze('baujahr')}
        min={1800}
        max={2026}
        ganzzahl
        hinweis="bestimmt den Instandhaltungssatz"
      />
      <Zahlenfeld
        label="Eigenkapital"
        einheit="€"
        wert={e.eigenkapital}
        onChange={setze('eigenkapital')}
        min={0}
        max={20_000_000}
        hinweis="Rest finanziert die Bank"
      />
      <Zahlenfeld
        label="Sollzins pro Jahr"
        einheit="%"
        wert={e.zins}
        onChange={setze('zins')}
        min={0}
        max={15}
        hinweis={
          ansicht.zinsIstBeispiel ? (
            <span className="flex flex-wrap items-center gap-2">
              Beispielzins Ende 2026{' '}
              <StatusBadge status={P_ZINS.status} quelle={P_ZINS.quelle} stand={P_ZINS.stand} />
            </span>
          ) : (
            'Eigene Eingabe, Zinsbindung 10 Jahre'
          )
        }
      />
      <Zahlenfeld
        label="Anfängliche Tilgung pro Jahr"
        einheit="%"
        wert={e.tilgung}
        onChange={setze('tilgung')}
        min={0.5}
        max={20}
      />
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="text-sm font-medium">Ausstattung und Makler</legend>
        <label className="mt-2 flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={e.aufzug} onChange={(ev) => setze('aufzug')(ev.target.checked)} />
          Haus mit Aufzug
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={e.mitMakler}
            onChange={(ev) => setze('mitMakler')(ev.target.checked)}
          />
          Kauf über Makler
        </label>
      </fieldset>
      {e.mitMakler ? (
        <Zahlenfeld
          label="Maklerprovision (dein Anteil)"
          einheit="%"
          wert={e.maklerSatz}
          onChange={setze('maklerSatz')}
          min={0}
          max={10}
          hinweis={
            <span className="flex flex-wrap items-center gap-2">
              inkl. MwSt.{' '}
              <StatusBadge status={P_MAKLER.status} quelle={P_MAKLER.quelle} stand={P_MAKLER.stand} />
            </span>
          }
        />
      ) : null}
    </form>
  );
}
