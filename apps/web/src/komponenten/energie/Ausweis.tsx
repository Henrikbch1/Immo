import {
  ENERGIEKLASSEN,
  type Energieausweis,
  type Energieklasse,
  energieJeJahrKwh,
  klassenGrenze,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { monatLang } from '../../spiel/texte.ts';
import { ART_NAME, TRAEGER_NAME } from './texte.ts';

const NBSP = '\u00a0';

/** Spanne einer Klasse in Worten: „bis 30“, „über 250“. */
function spanne(k: Energieklasse): string {
  const bis = klassenGrenze(k);
  return bis === null ? `über ${klassenGrenze('G')}` : `bis ${bis}`;
}

/**
 * Klassen als Treppe: Je schlechter das Haus, desto länger der Balken. Nur die eigene Klasse ist gefüllt und nennt den Kennwert,
 * die Aussage hängt damit nicht an der Farbe.
 */
function Klassentreppe({ klasse, kennwert }: { klasse: Energieklasse; kennwert: number }) {
  return (
    <ol
      aria-label={`Klasse ${klasse} auf der Skala von A+ bis H, ${kennwert} Kilowattstunden je Quadratmeter und Jahr`}
      className="m-0 grid list-none gap-px p-0"
    >
      {ENERGIEKLASSEN.map((k, i) => {
        const hier = k === klasse;
        return (
          <li
            key={k}
            aria-current={hier ? 'true' : undefined}
            className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3"
          >
            <span
              className={`flex items-center justify-between gap-2 rounded-blatt px-2 ${
                hier
                  ? 'min-h-9 bg-primary font-display text-lg font-semibold text-on-primary'
                  : 'min-h-6 bg-primary-tint text-sm text-muted'
              }`}
              style={{ width: `${44 + i * 7}%` }}
            >
              <span>{k}</span>
              {hier ? <span className="tabular">{kennwert}</span> : null}
            </span>
            <span className={`tabular text-right text-sm ${hier ? 'font-medium' : 'text-muted'}`}>
              {spanne(k)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Der Energieausweis als Blatt mit den Angaben, die auch im echten Dokument stehen. */
export function AusweisBlatt({
  a,
  flaecheM2x100,
  ohneTraeger = false,
}: {
  a: Energieausweis;
  /** Wohnfläche, für die der Verbrauch im Jahr dazugerechnet wird. */
  flaecheM2x100?: number;
  /** Nur in der Übung: Die Angabe fehlt im Dokument. */
  ohneTraeger?: boolean;
}) {
  return (
    <div className="max-w-md rounded-blatt border border-border-control bg-raised p-4 shadow-kante">
      <p className="mt-0 mb-3 font-display text-lg font-semibold">
        Energieausweis für Wohngebäude
        <span className="block font-sans text-sm font-normal text-muted">
          Endenergie in kWh je m² Nutzfläche und Jahr
        </span>
      </p>
      <Klassentreppe klasse={a.klasse} kennwert={a.kennwert} />
      <dl className="m-0 mt-4 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-5 gap-y-1">
        <dt className="text-muted">Art</dt>
        <dd className="m-0">{ART_NAME[a.art]}</dd>
        <dt className="text-muted">Energieträger</dt>
        <dd className="m-0">{ohneTraeger ? 'keine Angabe' : TRAEGER_NAME[a.traeger]}</dd>
        <dt className="text-muted">Baujahr</dt>
        <dd className="tabular m-0">{a.baujahr}</dd>
        <dt className="text-muted">Ausgestellt</dt>
        <dd className="m-0">{monatLang(a.ausgestellt)}</dd>
        <dt className="text-muted">Gültig bis</dt>
        <dd className="m-0">{monatLang(a.gueltigBis)}</dd>
      </dl>
      {flaecheM2x100 ? (
        <p className="mt-3 mb-0 border-t border-border-decor pt-3 text-sm">
          Für {formatZahl(flaecheM2x100 / 100, 0)}
          {NBSP}m² Wohnfläche sind das rund {formatZahl(energieJeJahrKwh(a.kennwert, flaecheM2x100), 0)}
          {NBSP}kWh im Jahr.
        </p>
      ) : null}
    </div>
  );
}
