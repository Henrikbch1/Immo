import type { Vorschau } from '@immo/sim-core';
import { useId, useState } from 'react';
import { Dialog } from './Dialog.tsx';
import { knopfPrimaer, knopfUmriss } from './knopf.ts';
import { VorherNachher } from './VorherNachher.tsx';

export interface DialogOption {
  id: string;
  titel: string;
  einmalkosten?: string;
  monatlich?: string;
  risiko?: string;
  zeit?: string;
  lernen?: string;
  vorschau?: Vorschau | null;
  /** Konkreter Knopftext mit Handlung und Betrag, nie „OK“, „Ja“ oder „Bestätigen“. */
  knopf: string;
  /** Ausdrücklich gekennzeichnete Empfehlung des Modells; nie vorausgewählt. */
  standard?: boolean;
}

/**
 * Entscheidungsdialog O-04 in fester Reihenfolge: Kopf, Kontext, Optionen als Radiogruppe, Vorher → Nachher der
 * gewählten Option, Standardfolge, optional „Erwartung notieren“, Fuß mit konkretem Primärknopf. Der Primärknopf
 * ist deaktiviert, bis eine Option gewählt ist, und nennt dann den Grund im Fuß (AK-O04-1 bis -5).
 */
export function Entscheidungsdialog({
  offen,
  onSchliessen,
  titel,
  kopf,
  kontext,
  optionen,
  standardfolge,
  mitErwartung = false,
  onWaehlen,
}: {
  offen: boolean;
  onSchliessen: () => void;
  titel: string;
  /** Frist, Objekt, wer fragt. */
  kopf: string;
  kontext: string;
  optionen: DialogOption[];
  standardfolge: string;
  mitErwartung?: boolean;
  onWaehlen: (optionId: string, erwartung: string) => void;
}) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [erwartung, setErwartung] = useState('');
  const gruppe = useId();
  const option = optionen.find((o) => o.id === gewaehlt) ?? null;
  const schliessen = () => {
    setGewaehlt(null);
    setErwartung('');
    onSchliessen();
  };
  return (
    <Dialog
      offen={offen}
      onSchliessen={schliessen}
      titel={titel}
      fuss={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className={knopfUmriss} onClick={schliessen}>
            Abbrechen
          </button>
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              className={knopfPrimaer}
              aria-disabled={option ? undefined : true}
              aria-describedby={option ? undefined : `${gruppe}-grund`}
              onClick={option ? () => onWaehlen(option.id, erwartung.trim()) : undefined}
            >
              {option ? option.knopf : 'Entscheiden'}
            </button>
            {option ? null : (
              <span id={`${gruppe}-grund`} className="text-sm text-muted">
                Wähle eine Option.
              </span>
            )}
          </div>
        </div>
      }
    >
      <p className="mt-0 mb-1 text-sm text-muted">{kopf}</p>
      <p className="mt-0 mb-4">{kontext}</p>
      <fieldset className="m-0 mb-4 border-0 p-0">
        <legend className="mb-2 font-medium">Deine Möglichkeiten</legend>
        <div className="grid gap-3 erweitert:grid-cols-2">
          {optionen.map((o) => (
            <label
              key={o.id}
              className={`block cursor-pointer rounded-blatt border p-3 ${gewaehlt === o.id ? 'border-primary bg-surface' : 'border-border-control'}`}
            >
              <span className="flex items-start gap-3">
                <input
                  type="radio"
                  name={gruppe}
                  value={o.id}
                  checked={gewaehlt === o.id}
                  onChange={() => setGewaehlt(o.id)}
                  className="mt-1 size-5"
                />
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {o.titel}
                    {o.standard ? (
                      <span className="ml-2 text-sm font-normal text-muted">Standard</span>
                    ) : null}
                  </span>
                  <span className="tabular block text-sm text-muted">
                    {[
                      o.einmalkosten && `Einmalig: ${o.einmalkosten}`,
                      o.monatlich && `Im Monat: ${o.monatlich}`,
                      o.zeit && `Zeit: ${o.zeit}`,
                    ]
                      .filter(Boolean)
                      .join('. ')}
                  </span>
                  {o.risiko ? <span className="block text-sm">Risiko: {o.risiko}</span> : null}
                  {o.lernen ? (
                    <span className="block text-sm text-muted">Dabei lernst du: {o.lernen}</span>
                  ) : null}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {option?.vorschau?.ok ? (
        <div className="mb-4">
          <VorherNachher vorschau={option.vorschau} />
        </div>
      ) : null}
      <p className="mt-0 mb-4">
        <span className="font-medium">Ohne Entscheidung:</span> {standardfolge}
      </p>
      {mitErwartung ? (
        <div>
          <label htmlFor={`${gruppe}-erwartung`} className="block text-sm font-medium">
            Erwartung notieren (freiwillig)
          </label>
          <input
            id={`${gruppe}-erwartung`}
            type="text"
            value={erwartung}
            onChange={(e) => setErwartung(e.target.value)}
            placeholder="z. B. Die Miete steigt in zwei Jahren um 5 Prozent."
            className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3"
          />
        </div>
      ) : null}
    </Dialog>
  );
}
