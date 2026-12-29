import {
  ALLE_PARAMETER,
  BUNDESLAENDER,
  type Bundesland,
  grestParameter,
  type Hilfestufe,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { type ReactNode, useId } from 'react';
import { StatusBadge } from '../../komponenten/StatusBadge.tsx';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { LAENDER } from '../../regionen/laender.ts';
import { type Ansicht, type KalkulatorEingabe, P_MAKLER, P_ZINS } from './ansicht.ts';
import type { Herkunft } from './vorbelegung.ts';

/** Liefert den Setzer für ein Feld des Eingabestands. */
export type Setze = <K extends keyof KalkulatorEingabe>(feld: K) => (wert: KalkulatorEingabe[K]) => void;

const FORMULAR =
  'grid gap-x-6 gap-y-2 rounded-blatt border border-border-decor bg-surface p-4 mittel:grid-cols-2 gross:grid-cols-3';

function Auswahl({
  label,
  wert,
  onChange,
  herkunft,
  children,
}: {
  label: string;
  wert: string;
  onChange: (v: string) => void;
  herkunft?: string | undefined;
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
      <div className="mt-1 min-h-5 text-sm text-muted">
        {herkunft ? `Herkunft: ${herkunft}` : 'Satz am Tag des Erwerbs'}
      </div>
    </div>
  );
}

type Props = {
  eingabe: KalkulatorEingabe;
  ansicht: Ansicht;
  setze: Setze;
  /** Hilfestufe 1 Lernmodus (zusätzliche Erklärung), 2 Standard, 3 Profi (nur Herkunft). */
  hilfe?: Hilfestufe;
  /** Herkunft vorbelegter Felder, als Text unter dem Feld. */
  herkunft?: Herkunft;
};

/**
 * Hinweis unter einem Feld: Standardtext ab Stufe 2, Lernerklärung nur in Stufe 1, Herkunft immer (wenn bekannt).
 * Rein, damit der Rendertest den Stufenwechsel prüfen kann.
 */
function hinweis(
  hilfe: Hilfestufe,
  herkunft: string | undefined,
  standard: ReactNode,
  lern?: string,
): ReactNode {
  const teile: ReactNode[] = [];
  if (hilfe <= 2 && standard) teile.push(<span key="s">{standard}</span>);
  if (hilfe === 1 && lern) teile.push(<span key="l">{lern}</span>);
  if (herkunft) teile.push(<span key="h">Herkunft: {herkunft}</span>);
  return teile.length ? <span className="flex flex-col gap-0.5">{teile}</span> : undefined;
}

/** Formular „Objekt“: Kaufpreis, Fläche, Miete, Hausgeld, Bundesland. */
export function ObjektFormular({ eingabe: e, ansicht, setze, hilfe = 2, herkunft = {} }: Props) {
  return (
    <form aria-label="Objekt" onSubmit={(ev) => ev.preventDefault()} className={FORMULAR}>
      <Zahlenfeld
        label="Kaufpreis"
        einheit="€"
        wert={e.kaufpreis}
        onChange={setze('kaufpreis')}
        min={10_000}
        max={20_000_000}
        hinweis={hinweis(
          hilfe,
          herkunft.kaufpreis,
          undefined,
          'Der Preis ohne Kaufnebenkosten. Sie kommen unten dazu.',
        )}
      />
      <Zahlenfeld
        label="Wohnfläche"
        einheit="m²"
        wert={e.flaeche}
        onChange={setze('flaeche')}
        min={10}
        max={2_000}
        hinweis={hinweis(
          hilfe,
          herkunft.flaeche,
          undefined,
          'Die Fläche im Exposé kann von der echten abweichen. Ein Aufmaß schafft Sicherheit.',
        )}
      />
      <Zahlenfeld
        label="Kaltmiete pro Monat (Ist)"
        einheit="€"
        wert={e.miete}
        onChange={setze('miete')}
        min={50}
        max={100_000}
        hinweis={hinweis(
          hilfe,
          herkunft.miete,
          'Nettokaltmiete laut Mietvertrag',
          'Nur die Miete ohne Nebenkosten. Mietverträge zeigen, ob die Angabe stimmt.',
        )}
      />
      <Zahlenfeld
        label="Hausgeld pro Monat"
        einheit="€"
        wert={e.hausgeld}
        onChange={setze('hausgeld')}
        min={0}
        max={10_000}
        hinweis={hinweis(
          hilfe,
          herkunft.hausgeld,
          'Gesamtes Hausgeld an die WEG',
          'Das Hausgeld steht in der Abrechnung der Eigentümergemeinschaft.',
        )}
      />
      <Zahlenfeld
        label="davon nicht umlagefähig"
        einheit="€"
        wert={e.nichtUmlagefaehig}
        onChange={setze('nichtUmlagefaehig')}
        min={0}
        max={ansicht.nichtUmlagefaehigMax}
        hinweis={hinweis(
          hilfe,
          herkunft.nichtUmlagefaehig,
          'z. B. Verwaltung, Erhaltungsrücklage; trägst du selbst',
          'Der Mieter zahlt diesen Teil nicht mit. Er mindert deinen Cashflow.',
        )}
      />
      <Auswahl
        label="Bundesland"
        wert={e.land}
        onChange={(v) => setze('land')(v as Bundesland)}
        herkunft={herkunft.land}
      >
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
export function Annahmen({ eingabe: e, ansicht, setze, hilfe = 2, herkunft = {} }: Props) {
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
        jahreszahl
        hinweis={hinweis(
          hilfe,
          herkunft.baujahr,
          'bestimmt den Instandhaltungssatz',
          'Ältere Häuser brauchen mehr Rücklage für Reparaturen.',
        )}
      />
      <Zahlenfeld
        label="Eigenkapital"
        einheit="€"
        wert={e.eigenkapital}
        onChange={setze('eigenkapital')}
        min={0}
        max={20_000_000}
        hinweis={hinweis(
          hilfe,
          herkunft.eigenkapital,
          'Rest finanziert die Bank',
          'Je mehr Eigenkapital, desto kleiner sind Darlehen und Rate.',
        )}
      />
      <Zahlenfeld
        label="Sollzins pro Jahr"
        einheit="%"
        wert={e.zins}
        onChange={setze('zins')}
        min={0}
        max={15}
        hinweis={hinweis(
          hilfe,
          herkunft.zins,
          herkunft.zins ? undefined : ansicht.zinsIstBeispiel ? (
            <span className="flex flex-wrap items-center gap-2">
              Beispielzins Ende 2026{' '}
              <StatusBadge status={P_ZINS.status} quelle={P_ZINS.quelle} stand={P_ZINS.stand} />
            </span>
          ) : (
            'Eigene Eingabe, Zinsbindung 10 Jahre'
          ),
          'Der Zins bestimmt die Rate stark. Vergleiche mehrere Banken.',
        )}
      />
      <Zahlenfeld
        label="Anfängliche Tilgung pro Jahr"
        einheit="%"
        wert={e.tilgung}
        onChange={setze('tilgung')}
        min={0.5}
        max={20}
        hinweis={hinweis(
          hilfe,
          herkunft.tilgung,
          undefined,
          'Anteil der Darlehenssumme, den du im ersten Jahr zurückzahlst. Mehr Tilgung heißt höhere Rate.',
        )}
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
          {herkunft.maklerSatz ? <span className="text-sm text-muted">{herkunft.maklerSatz}</span> : null}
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
