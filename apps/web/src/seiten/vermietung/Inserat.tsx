import { cents, maklerkosten, pruefeMiete, type Spielstand } from '@immo/sim-core';
import { formatZahl, gruppiereDeEingabe, parseDeZahl } from '@immo/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatKurz } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { erwartung, type VermietungAnsicht } from './ansicht.ts';
import { grenzeText } from './texte.ts';

const NBSP = ' ';

/** Inserat festlegen (S-23): Miete mit Live-Prüfung gegen die Mietpreisbremse, erwartete Bewerber, Weg der Vermarktung. */
export function Inserat({
  stand,
  a,
  onFertig,
}: {
  stand: Spielstand;
  a: VermietungAnsicht;
  onFertig: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const welt = weltDerApp();
  const [wert, setWert] = useState(() =>
    gruppiereDeEingabe(String(Math.round(a.grenze.vergleichsmieteCent / 100))),
  );
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const euroWert = parseDeZahl(wert);
  const kalt = euroWert !== null && Number.isInteger(euroWert) && euroWert > 0 ? euroWert * 100 : null;
  const pruefung = kalt !== null ? pruefeMiete(stand, welt, a.einheit.id, cents(kalt)) : null;
  const erwartetSelbst = kalt !== null ? erwartung(stand, welt, a.einheit.id, kalt, 'SELBST') : 0;
  const erwartetMakler = kalt !== null ? erwartung(stand, welt, a.einheit.id, kalt, 'MAKLER') : 0;
  const bewerberText = (bp: number) => formatZahl(bp / 10_000, 1);

  const daten = (kanal: 'SELBST' | 'MAKLER') =>
    offen && kalt !== null
      ? { typ: 'inserieren' as const, einheitId: a.einheit.id, kaltmieteCent: kalt, kanal }
      : null;
  const vorSelbst = useVorschau(daten('SELBST'));
  const vorMakler = useVorschau(daten('MAKLER'));
  const sperrText = (v: typeof vorSelbst) =>
    v && !v.ok ? FEHLER_TEXTE[v.fehler[0]?.code ?? 'MIETE_UEBER_GRENZE'] : null;

  const optionen: DialogOption[] =
    kalt === null
      ? []
      : [
          {
            id: 'SELBST',
            titel: 'Selbst inserieren',
            einmalkosten: 'keine',
            risiko: `Etwa ${bewerberText(erwartetSelbst)} Bewerber im Monat, keine Garantie.`,
            zeit: 'Die ersten Bewerber kommen im nächsten Monat.',
            vorschau: vorSelbst,
            knopf: `Inserat für ${euro(kalt, true)} kalt schalten (ab ${monatKurz(stand.uhr.monat)})`,
            gesperrt: sperrText(vorSelbst),
          },
          {
            id: 'MAKLER',
            titel: 'Über einen Makler',
            einmalkosten: `${euro(maklerkosten(cents(kalt)), true)} bei Vertragsschluss`,
            risiko: `Etwa ${bewerberText(erwartetMakler)} Bewerber im Monat, mehr Auswahl.`,
            zeit: 'Die ersten Bewerber kommen im nächsten Monat.',
            vorschau: vorMakler,
            knopf: `Über Makler für ${euro(kalt, true)} kalt inserieren (Provision ${euro(maklerkosten(cents(kalt)), true)} bei Vertragsschluss)`,
            gesperrt: sperrText(vorMakler),
          },
        ];

  const schalten = (kanal: string) => {
    if (kalt === null) return;
    const r = fuehreAus({
      typ: 'inserieren',
      einheitId: a.einheit.id,
      kaltmieteCent: kalt,
      kanal: kanal as 'SELBST' | 'MAKLER',
    });
    if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
    setFehler(null);
    setOffen(false);
    onFertig(
      `Inserat für ${euro(kalt, true)} kalt geschaltet. Die ersten Bewerber kommen im nächsten Monat.`,
    );
  };

  return (
    <section aria-labelledby="inserat-titel" className="mt-8">
      <h2 id="inserat-titel" className="mt-0 mb-2 text-xl">
        {a.einheit.inserat ? 'Inserat ändern' : 'Inserat festlegen'}
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">{grenzeText(a.grenze, a.regionName)}</p>
      <div className="max-w-sm">
        <Zahlenfeld
          label="Kaltmiete im Monat"
          wert={wert}
          onChange={setWert}
          einheit="€"
          min={1}
          max={100_000}
          ganzzahl
        />
      </div>
      {pruefung?.ueberGrenze ? (
        <p
          role="alert"
          className="mt-3 flex max-w-prose items-start gap-2 border-l-3 border-critical bg-critical-tint p-3"
        >
          <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0 text-critical" />
          <span>
            Diese Miete liegt über der Mietpreisbremse. Erlaubt sind höchstens{' '}
            {euro(pruefung.grenze.grenzeCent ?? 0, true)}. Das Inserat lässt sich so nicht schalten.
          </span>
        </p>
      ) : pruefung?.ueberWistrG ? (
        <p className="mt-3 max-w-prose border-l-3 border-info bg-info-tint p-3 text-sm">
          Diese Miete liegt deutlich über der ortsüblichen Vergleichsmiete. Wer so viel verlangt, riskiert
          Ärger, und es melden sich weniger Bewerber.
        </p>
      ) : null}

      <h3 className="mt-6 mb-2 text-lg">Erwartete Bewerber je Preis</h3>
      <table className="w-full max-w-xl border-collapse text-left">
        <caption className="sr-only">Erwartete Bewerber im Monat bei drei Mieten, selbst inseriert</caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Kaltmiete
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Gegenüber der Vergleichsmiete
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Bewerber je Monat
            </th>
          </tr>
        </thead>
        <tbody>
          {a.preisstufen.map((p) => (
            <tr key={p.kaltmieteCent} className="border-b border-border-decor">
              <th scope="row" className="tabular py-2 pr-4 font-[inherit]">
                {euro(p.kaltmieteCent, true)}
                {p.pruefung.ueberGrenze ? ' (über der Grenze)' : ''}
              </th>
              <td className="py-2 pr-4">
                {p.abstandProzent === 0
                  ? 'wie die Vergleichsmiete'
                  : `${p.abstandProzent > 0 ? '+' : '−'}${Math.abs(p.abstandProzent)}${NBSP}Prozent`}
              </td>
              <td className="tabular py-2 text-right">{bewerberText(p.erwartetBp)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6">
        <button
          type="button"
          className={knopfPrimaer}
          aria-disabled={kalt === null || pruefung?.ueberGrenze === true}
          onClick={() => {
            if (kalt === null || pruefung?.ueberGrenze) return;
            setOffen(true);
          }}
        >
          {kalt !== null
            ? `Inserat für ${euro(kalt, true)} kalt schalten (ab ${monatKurz(stand.uhr.monat)})`
            : 'Inserat schalten'}
        </button>
      </div>

      <Entscheidungsdialog
        offen={offen}
        onSchliessen={() => {
          setFehler(null);
          setOffen(false);
        }}
        titel="Inserat schalten"
        kopf={`${a.regionName}, ${euro(kalt ?? 0, true)} kalt`}
        kontext="Du wählst den Weg der Vermarktung. Bewerber kommen ab dem nächsten Monat, das Inserat läuft, bis du einen Mieter wählst."
        optionen={optionen}
        standardfolge="Ohne Inserat bleibt die Wohnung leer und kostet dich weiter Hausgeld."
        onWaehlen={(id) => schalten(id)}
        fehler={fehler}
      />
    </section>
  );
}
