import { type MietartWahl, mietartNachfrageBp, mietartVorschau, pw, type Spielstand } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { useId } from 'react';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { euro } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { LektionLink } from '../uebung/UebungsRahmen.tsx';
import { INDEX_DECKEL_STAND, MIETART_FOLGE, MIETART_TITEL, type Mietart } from './texte.ts';

export interface MietartEingabe {
  art: Mietart;
  /** Erhöhung je Jahr in Euro, wie eingegeben. */
  schritt: string;
  jahre: string;
}

const SCHRITT_MAX_EURO = 1_000;

/** Aus der Eingabe wird die Wahl für das Inserat; `null`, solange die Staffel unvollständig ist. */
export function mietartAus(e: MietartEingabe): MietartWahl | undefined | null {
  if (e.art === 'STANDARD') return undefined;
  if (e.art === 'INDEX') return { art: 'INDEX' };
  const schritt = gueltig(e.schritt, 1, SCHRITT_MAX_EURO, true);
  const jahre = gueltig(e.jahre, 1, pw('lease.staffel.jahreMax'), true);
  return schritt === null || jahre === null ? null : { art: 'STAFFEL', schrittCent: schritt * 100, jahre };
}

/** Startwerte: das laufende Inserat oder ein Standardvertrag, für die Staffel rund zwei Prozent im Jahr. */
export function mietartStart(wahl: MietartWahl | undefined, kaltmieteCent: number): MietartEingabe {
  const vorschlag = Math.max(1, Math.round((kaltmieteCent * 0.02) / 100));
  return {
    art: wahl?.art ?? 'STANDARD',
    schritt: String(wahl?.art === 'STAFFEL' ? wahl.schrittCent / 100 : vorschlag),
    jahre: String(wahl?.art === 'STAFFEL' ? wahl.jahre : 5),
  };
}

const ARTEN: readonly Mietart[] = ['STANDARD', 'STAFFEL', 'INDEX'];

/** Art der Miete wählen (Z29): drei Arten mit ihrer Folge, für die Staffel zwei Felder, darunter die Miete nach fünf Jahren im Vergleich. */
export function MietartWaehlen({
  stand,
  einheitId,
  regionName,
  kaltmieteCent,
  eingabe,
  onChange,
}: {
  stand: Spielstand;
  einheitId: string;
  regionName: string;
  kaltmieteCent: number | null;
  eingabe: MietartEingabe;
  onChange: (e: MietartEingabe) => void;
}) {
  const gruppe = useId();
  const wahl = mietartAus(eingabe);
  const staffel = mietartAus({ ...eingabe, art: 'STAFFEL' });
  const v =
    kaltmieteCent !== null
      ? mietartVorschau(
          stand,
          weltDerApp(),
          einheitId,
          kaltmieteCent,
          staffel?.art === 'STAFFEL' ? staffel : null,
        )
      : null;
  const minus = kaltmieteCent !== null && wahl ? -mietartNachfrageBp(wahl, kaltmieteCent) : 0;
  const spalte = (art: Mietart) =>
    `tabular py-2 pl-2 text-right ${eingabe.art === art ? 'font-semibold' : ''}`;
  return (
    <div>
      <fieldset className="m-0 max-w-prose border-0 p-0">
        <legend className="sr-only">Art der Miete</legend>
        {ARTEN.map((art) => (
          <label
            key={art}
            className="flex min-h-11 cursor-pointer items-start gap-3 border-b border-border-decor py-2 hover:bg-surface"
          >
            <input
              type="radio"
              name={gruppe}
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={eingabe.art === art}
              onChange={() => onChange({ ...eingabe, art })}
            />
            <span>
              <span className={`block ${eingabe.art === art ? 'font-semibold' : ''}`}>
                {MIETART_TITEL[art]}
              </span>
              <span className="block text-sm text-muted">{MIETART_FOLGE[art]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {eingabe.art === 'STAFFEL' ? (
        <div className="mt-3 grid max-w-md grid-cols-2 gap-4">
          <Zahlenfeld
            label="Erhöhung im Jahr"
            wert={eingabe.schritt}
            onChange={(schritt) => onChange({ ...eingabe, schritt })}
            einheit="€"
            min={1}
            max={SCHRITT_MAX_EURO}
            ganzzahl
          />
          <Zahlenfeld
            label="Laufzeit"
            wert={eingabe.jahre}
            onChange={(jahre) => onChange({ ...eingabe, jahre })}
            einheit="Jahre"
            min={1}
            max={pw('lease.staffel.jahreMax')}
            ganzzahl
          />
        </div>
      ) : null}
      {minus > 0 ? (
        <p className="mt-3 mb-0 max-w-prose">
          Es melden sich etwa {formatProzentAusBp(minus, 0)} weniger Bewerber als bei einem Standardvertrag
          (geschätzt).
        </p>
      ) : null}
      {eingabe.art === 'STAFFEL' && v?.stufeUeberGrenze ? (
        <p className="mt-2 mb-0 max-w-prose">
          Die {v.stufeUeberGrenze}. Stufe liegt über der heutigen Grenze der Mietpreisbremse. Sie zählt später
          nur so weit, wie die Grenze bis dahin gestiegen ist.
        </p>
      ) : null}
      {eingabe.art === 'INDEX' && v?.indexDeckel ? (
        <p className="mt-2 mb-0 max-w-prose">
          In {regionName} zählt vom Anstieg der Preise über{' '}
          {formatProzentAusBp(pw('lease.index.deckel.schwelle'), 0)} im Jahr nur die Hälfte.{' '}
          {INDEX_DECKEL_STAND}
        </p>
      ) : null}
      {v ? (
        <table className="mt-4 w-full max-w-xl border-collapse text-left">
          <caption className="mb-1 text-left font-display text-lg font-semibold">
            Kaltmiete in {v.jahre} Jahren
          </caption>
          <thead>
            <tr className="border-b border-border-control text-sm text-muted">
              <th scope="col" className="py-2 pr-1 font-medium">
                Preise steigen im Jahr um
              </th>
              {ARTEN.map((art) => (
                <th key={art} scope="col" className="py-2 pl-2 text-right font-medium">
                  {art === 'STANDARD' ? 'Standard' : art === 'STAFFEL' ? 'Staffel' : 'Index'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {v.zeilen.map((z) => (
              <tr key={z.anstiegBp} className="border-b border-border-decor">
                <th scope="row" className="tabular py-2 pr-1 font-[inherit]">
                  {formatProzentAusBp(z.anstiegBp, 0)}
                </th>
                <td className={spalte('STANDARD')}>{euro(z.standardCent, true)}</td>
                <td className={spalte('STAFFEL')}>
                  {z.staffelCent === null ? 'offen' : euro(z.staffelCent, true)}
                </td>
                <td className={spalte('INDEX')}>{euro(z.indexCent, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        Annahme: Marktmieten steigen so schnell wie die Preise, du nutzt jede Erhöhung zum frühesten Termin,
        und der Mieter stimmt zu. Mehr dazu: <LektionLink id="l44" titel="Standard, Staffel oder Index" />
      </p>
    </div>
  );
}
