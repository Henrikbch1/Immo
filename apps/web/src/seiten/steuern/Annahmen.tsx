import { aufteilungHinweis, bp, pw, type Variante } from '@immo/sim-core';
import { formatProzentAusBp, parseDeZahl } from '@immo/ui';
import { useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { euro } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { FehlerZeile, useBefehlMitFehler } from '../instandhaltung/befehlMitFehler.tsx';
import type { AufteilungSicht, SteuernAnsicht } from './ansicht.ts';

const HINWEIS_TEXT = {
  OK: '',
  GEBAEUDEANTEIL_HOCH:
    'Das ist ein deutlich niedrigerer Bodenanteil als üblich. Er erhöht die Abschreibung, und genau diese Aufteilung prüft das Finanzamt.',
  GEBAEUDEANTEIL_NIEDRIG: 'Das ist ein deutlich höherer Bodenanteil als üblich. Er senkt die Abschreibung.',
} as const;

const prozent = (b: number) => String(b / 100).replace('.', ',');

function Aufteilung({ a, onFertig }: { a: AufteilungSicht; onFertig: (t: string) => void }) {
  const [wert, setWert] = useState(prozent(a.bodenanteilBp));
  const { los, fehler } = useBefehlMitFehler(onFertig);
  const name = useNamen().objekt(a.objektId);
  const min = pw('tax.aufteilung.bodenanteil.min') / 100;
  const max = pw('tax.aufteilung.bodenanteil.max') / 100;
  const z = gueltig(wert, min, max);
  const neu = z === null ? null : Math.round(z * 100);
  // Ein Wert gleich der Referenz lässt sich als Vertragswert festschreiben; nur ein unveränderter Vertragswert ist nichts Neues.
  const sperre = neu === null || (neu === a.bodenanteilBp && a.quelle === 'VERTRAG');
  const hinweis = neu === null ? 'OK' : aufteilungHinweis(bp(neu), bp(a.referenzBp));
  return (
    <li className="border-b border-border-decor py-3">
      <p className="m-0 font-medium">{name}</p>
      <p className="mt-0 mb-2 text-sm text-muted">
        {a.quelle === 'REFERENZ'
          ? `Gebäudeanteil geschätzt: Im Spiel gilt ein Bodenanteil von ${formatProzentAusBp(a.referenzBp, 0)}. `
          : `Bodenanteil laut Kaufvertrag: ${formatProzentAusBp(a.bodenanteilBp, 1)}. `}
        Abgeschrieben wird nur das Gebäude, aktuell {euro(a.gebaeudeAkCent, true)} von{' '}
        {euro(a.gebaeudeAkCent + a.bodenAkCent, true)}.
      </p>
      {a.gesperrt ? (
        <p className="m-0 max-w-prose text-sm">
          Die Aufteilung ist mit der abgegebenen Erklärung festgelegt und lässt sich nicht mehr ändern.
        </p>
      ) : (
        <div className="max-w-xs">
          <Zahlenfeld
            label={`Bodenanteil, ${name}`}
            wert={wert}
            onChange={setWert}
            einheit="%"
            min={min}
            max={max}
            hinweis={`Erlaubt sind ${prozent(min * 100)} bis ${prozent(max * 100)} Prozent.`}
          />
          {HINWEIS_TEXT[hinweis] ? <p className="mt-0 mb-2 text-sm">{HINWEIS_TEXT[hinweis]}</p> : null}
          <FehlerZeile fehler={fehler} />
          <button
            type="button"
            className={knopfUmriss}
            aria-disabled={sperre ? true : undefined}
            onClick={() => {
              if (sperre) return;
              los(
                { typ: 'kaufpreisaufteilungSetzen', objektId: a.objektId, bodenanteilBp: neu },
                `Aufteilung für „${name}“ festgelegt.`,
              );
            }}
          >
            Aufteilung festlegen
          </button>
        </div>
      )}
    </li>
  );
}

function Steuersatz({ a, onFertig }: { a: SteuernAnsicht; onFertig: (t: string) => void }) {
  const [variante, setVariante] = useState<Variante>(a.variante);
  const [satz, setSatz] = useState(prozent(a.grenzsteuersatzBp));
  const { los, fehler } = useBefehlMitFehler(onFertig);
  const min = pw('tax.est.grenzsteuersatz.min') / 100;
  const max = pw('tax.est.grenzsteuersatz.max') / 100;
  const z = parseDeZahl(satz);
  const gut = z !== null && z >= min && z <= max;
  const neu = gut ? Math.round(z * 100) : null;
  const gleich = variante === a.variante && neu === a.grenzsteuersatzBp;
  return (
    <div className="max-w-md">
      <fieldset className="m-0 mb-3 border-0 p-0">
        <legend className="mb-1 text-sm font-medium">So rechnet das Spiel deine Steuer</legend>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="radio"
            name="steuer-variante"
            checked={variante === 'A_GRENZSTEUERSATZ'}
            onChange={() => setVariante('A_GRENZSTEUERSATZ')}
          />
          Mit festem Grenzsteuersatz
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="radio"
            name="steuer-variante"
            checked={variante === 'TARIF'}
            onChange={() => setVariante('TARIF')}
          />
          Nach dem Einkommensteuertarif 2026
        </label>
      </fieldset>
      <Zahlenfeld
        label="Grenzsteuersatz"
        wert={satz}
        onChange={setSatz}
        einheit="%"
        min={min}
        max={max}
        hinweis={
          variante === 'TARIF'
            ? 'Beim Tarif wird der Satz nicht gebraucht, bleibt aber gespeichert.'
            : `Erlaubt sind ${prozent(min * 100)} bis ${prozent(max * 100)} Prozent.`
        }
      />
      <FehlerZeile fehler={fehler} />
      <button
        type="button"
        className={knopfUmriss}
        aria-disabled={neu === null || gleich ? true : undefined}
        onClick={() => {
          if (neu === null || gleich) return;
          los(
            { typ: 'grenzsteuersatzSetzen', variante, grenzsteuersatzBp: neu },
            'Steuerrechnung gespeichert.',
          );
        }}
      >
        Übernehmen
      </button>
      <p className="mt-2 mb-0 text-sm text-muted">
        Gilt für Vorschauen und für Jahre, die du noch nicht abgegeben hast. Abgegebene Jahre bleiben, wie sie
        sind.
      </p>
    </div>
  );
}

/** Annahmen mit steuerlicher Wirkung: Kaufpreisaufteilung je Objekt und die Art, wie die Steuer gerechnet wird. */
export function Annahmen({ a, onFertig }: { a: SteuernAnsicht; onFertig: (t: string) => void }) {
  return (
    <div className="grid gap-x-10 gap-y-6 erweitert:grid-cols-2">
      <section aria-labelledby="aufteilung-titel">
        <h3 id="aufteilung-titel" className="mt-0 mb-1 text-lg">
          <Begriff id="kaufpreisaufteilung">Kaufpreisaufteilung</Begriff>
        </h3>
        <ul className="m-0 list-none p-0">
          {a.aufteilung.map((x) => (
            <Aufteilung key={`${x.objektId}-${x.bodenanteilBp}`} a={x} onFertig={onFertig} />
          ))}
        </ul>
      </section>
      <section aria-labelledby="satz-titel">
        <h3 id="satz-titel" className="mt-0 mb-2 text-lg">
          Steuerrechnung
        </h3>
        <Steuersatz key={`${a.variante}-${a.grenzsteuersatzBp}`} a={a} onFertig={onFertig} />
      </section>
    </div>
  );
}
