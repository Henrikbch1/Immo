import { type Buchung, liquiditaet, type MonthIndex, objektIds, type Spielstand } from '@immo/sim-core';
import { formatZahl, gruppiereDeEingabe, parseDeZahl } from '@immo/ui';
import { useMemo, useState } from 'react';
import { Zeitreihe } from '../../komponenten/diagramme/Zeitreihe.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { Kennzahl } from '../../komponenten/Kennzahl.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useBefehl } from '../../spiel/hooks.ts';
import {
  BUCHUNG_TEXT,
  euro,
  euroMitVorzeichen,
  FEHLER_TEXTE,
  monatKurz,
  monatLang,
} from '../../spiel/texte.ts';
import { filtereAuszug } from './ansicht.ts';
import { Prognose } from './Prognose.tsx';

const SEITE = 200;
const STUFEN = [
  { wert: 'OPERATIV', text: 'Betrieb der Objekte' },
  { wert: 'FINANZIERUNG', text: 'Darlehen' },
  { wert: 'INVESTITION', text: 'Kauf und Nebenkosten' },
  { wert: 'PRIVAT', text: 'Privat' },
] as const;

/** S-27 Liquidität (Z8: Vergangenheit, Prognose als Band folgt ab Z15) mit Kontoauszug, Filter und Abgleich. */
export function Liquiditaet({ stand }: { stand: Spielstand }) {
  const l = useMemo(() => liquiditaet(stand), [stand]);
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const [tabelle, setTabelle] = useState(false);
  const befehl = useBefehl();
  const [schwelle, setSchwelle] = useState(() =>
    gruppiereDeEingabe(String(Math.round(stand.einstellungen.reserveSchwelleCent / 100))),
  );
  const [fehler, setFehler] = useState<string | null>(null);
  const [stufe, setStufe] = useState<(typeof STUFEN)[number]['wert'] | ''>('');
  const [objekt, setObjekt] = useState('');
  const [von, setVon] = useState('');
  const [bis, setBis] = useState('');
  const [sichtbar, setSichtbar] = useState(SEITE);

  const monate = useMemo(
    () => [...new Set(stand.journal.map((b) => b.monat))].sort((a, b) => b - a),
    [stand.journal],
  );
  const filter = {
    ...(stufe ? { stufe } : {}),
    ...(objekt ? { objektId: objekt } : {}),
    ...(von ? { von: Number(von) as MonthIndex } : {}),
    ...(bis ? { bis: Number(bis) as MonthIndex } : {}),
  };
  const auszug = useMemo(() => filtereAuszug(stand, filter), [stand, stufe, objekt, von, bis]);
  const verlaufZeilen = l.verlauf.map((p) => ({ monat: p.monat as number, wertCent: p.saldoCent }));
  const erstes = l.verlauf[0];
  const beschreibung = erstes
    ? `Dein Girokonto ging von ${euro(erstes.saldoCent, true)} im ${monatLang(erstes.monat)} auf ${euro(stand.konten.giroCent, true)}. Reserve-Schwelle ${euro(l.reserveSchwelle.wert, true)}.`
    : 'Noch kein Verlauf: der erste Monat ist noch nicht abgeschlossen.';
  const kennzahlen = {
    [l.kontostand.schluessel]: l.kontostand,
    [l.reserveSchwelle.schluessel]: l.reserveSchwelle,
    ...(l.reichweite ? { [l.reichweite.schluessel]: l.reichweite } : {}),
  };

  const setzeSchwelle = () => {
    const w = parseDeZahl(schwelle);
    if (w === null || !Number.isInteger(w) || w < 0) return setFehler('Gib die Schwelle in ganzen Euro ein.');
    const r = befehl({ typ: 'reserveSchwelleSetzen', betragCent: w * 100 });
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
  };

  return (
    <div>
      <dl className="m-0 grid gap-x-8 gap-y-2 sm:grid-cols-2 erweitert:grid-cols-3">
        <Kennzahl
          titel="Kontostand"
          wert={euro(l.kontostand.wert, true)}
          status={l.kontostand.status}
          onErklaeren={() => setErklaerung(l.kontostand.schluessel)}
        />
        {l.reichweite ? (
          <Kennzahl
            titel="Reichweite"
            wert={`${formatZahl(l.reichweite.wert, 1)}\u00a0Monate`}
            status={l.reichweite.status}
            zusatz="ohne Miete, alle Kosten laufen weiter"
            onErklaeren={() => setErklaerung('liquiditaet.reichweite')}
          />
        ) : null}
        <Kennzahl
          titel="Reserve-Schwelle"
          wert={euro(l.reserveSchwelle.wert, true)}
          status={l.reserveSchwelle.status}
          zusatz={l.unterReserve ? 'Dein Konto liegt darunter.' : 'Dein Konto liegt darüber.'}
          onErklaeren={() => setErklaerung('liquiditaet.reserveSchwelle')}
        />
      </dl>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="max-w-xs">
          <Zahlenfeld
            label="Reserve-Schwelle ändern"
            wert={schwelle}
            onChange={setSchwelle}
            einheit="€"
            min={0}
            max={10_000_000}
            ganzzahl
          />
        </div>
        <button type="button" className={knopfUmriss} onClick={setzeSchwelle}>
          Schwelle auf {euro((parseDeZahl(schwelle) ?? 0) * 100, true)} setzen
        </button>
      </div>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-critical">
          {fehler}
        </p>
      ) : null}

      <Prognose stand={stand} />

      <section aria-labelledby="verlauf-titel" className="mt-8">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="verlauf-titel" className="m-0 text-lg">
            Verlauf der letzten Monate
          </h3>
          <button
            type="button"
            className={knopfUmriss}
            aria-pressed={tabelle}
            onClick={() => setTabelle((t) => !t)}
          >
            {tabelle ? 'Als Diagramm anzeigen' : 'Als Tabelle anzeigen'}
          </button>
        </div>
        <p className="mt-0 mb-3 max-w-prose text-muted">{beschreibung}</p>
        {verlaufZeilen.length === 0 ? null : tabelle ? (
          <table className="w-full max-w-md border-collapse text-left">
            <caption className="sr-only">Kontostand am Monatsende</caption>
            <thead>
              <tr className="border-b border-border-decor text-sm text-muted">
                <th scope="col" className="py-2 font-medium">
                  Monat
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Kontostand
                </th>
              </tr>
            </thead>
            <tbody>
              {[...l.verlauf].reverse().map((p) => (
                <tr key={p.monat} className="border-b border-border-decor">
                  <th scope="row" className="py-1.5 font-[inherit]">
                    {monatLang(p.monat)}
                  </th>
                  <td className="tabular py-1.5 text-right">{euro(p.saldoCent, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Zeitreihe
            punkte={verlaufZeilen}
            referenzCent={l.reserveSchwelle.wert}
            referenzName="Reserve-Schwelle"
            beschreibung={beschreibung}
          />
        )}
        <p className="mt-2 mb-0 text-sm text-muted">
          Die Prognose als Band mit Unterschreitungswarnung kommt ab Sprint Z15. Bis dahin siehst du nur, was
          schon passiert ist.
        </p>
      </section>

      <section aria-labelledby="auszug-titel" className="mt-10">
        <h3 id="auszug-titel" className="mt-0 mb-2 text-lg">
          Kontoauszug
        </h3>
        <div className="mb-3 flex flex-wrap gap-3">
          <Wahl
            label="Kategorie"
            wert={stufe}
            onChange={(v) => {
              setStufe(v as typeof stufe);
              setSichtbar(SEITE);
            }}
          >
            <option value="">Alle</option>
            {STUFEN.map((s) => (
              <option key={s.wert} value={s.wert}>
                {s.text}
              </option>
            ))}
          </Wahl>
          <Wahl
            label="Objekt"
            wert={objekt}
            onChange={(v) => {
              setObjekt(v);
              setSichtbar(SEITE);
            }}
          >
            <option value="">Alle</option>
            {objektIds(stand).map((id) => (
              <option key={id} value={id}>
                Objekt {id}
              </option>
            ))}
          </Wahl>
          <Wahl
            label="Von"
            wert={von}
            onChange={(v) => {
              setVon(v);
              setSichtbar(SEITE);
            }}
          >
            <option value="">Anfang</option>
            {[...monate].reverse().map((m) => (
              <option key={m} value={m}>
                {monatKurz(m)}
              </option>
            ))}
          </Wahl>
          <Wahl
            label="Bis"
            wert={bis}
            onChange={(v) => {
              setBis(v);
              setSichtbar(SEITE);
            }}
          >
            <option value="">Ende</option>
            {monate.map((m) => (
              <option key={m} value={m}>
                {monatKurz(m)}
              </option>
            ))}
          </Wahl>
        </div>
        <p className="mt-0 mb-2 text-sm" aria-live="polite">
          {auszug.zeilen.length} Buchungen, Summe {euroMitVorzeichen(auszug.summeCent)}.{' '}
          {auszug.abgleichMoeglich && auszug.deltaCent !== null
            ? auszug.summeCent === auszug.deltaCent
              ? `Die Summe der Buchungen im Zeitraum entspricht der Veränderung des Kontostands (${euroMitVorzeichen(auszug.deltaCent)}).`
              : 'Die Summe weicht von der Veränderung des Kontostands ab.'
            : 'Mit Kategorie oder Objekt ist nur ein Teil des Kontos zu sehen, ein Abgleich mit dem Kontostand entfällt.'}
        </p>
        <AuszugTabelle zeilen={auszug.zeilen.slice(0, sichtbar)} />
        {auszug.zeilen.length > sichtbar ? (
          <button
            type="button"
            className={`${knopfUmriss} mt-3`}
            onClick={() => setSichtbar((n) => n + SEITE)}
          >
            Weitere {Math.min(SEITE, auszug.zeilen.length - sichtbar)} Buchungen anzeigen
          </button>
        ) : null}
      </section>
      <ErklaerKarte kennzahlen={kennzahlen} start={erklaerung} onClose={() => setErklaerung(null)} />
    </div>
  );
}

function Wahl({
  label,
  wert,
  onChange,
  children,
}: {
  label: string;
  wert: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted">{label}</span>
      <select
        value={wert}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 rounded-bedien border border-border-control bg-raised px-2"
      >
        {children}
      </select>
    </label>
  );
}

function AuszugTabelle({ zeilen }: { zeilen: readonly Buchung[] }) {
  const zelle = 'border-b border-border-decor py-2 align-top';
  return (
    <div className="overflow-x-auto">
      <table aria-labelledby="auszug-titel" className="w-full border-collapse text-sm mittel:text-base">
        <thead>
          <tr className="text-left text-sm text-muted">
            <th scope="col" className={`${zelle} pr-4 font-medium`}>
              Monat
            </th>
            <th scope="col" className={`${zelle} pr-4 font-medium`}>
              Buchung
            </th>
            <th scope="col" className={`${zelle} pr-4 text-right font-medium`}>
              Betrag
            </th>
            <th scope="col" className={`${zelle} hidden text-right font-medium mittel:table-cell`}>
              Saldo
            </th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((b, i) => (
            <tr key={`${b.monat}-${b.art}-${i}`}>
              <td className={`${zelle} pr-4 whitespace-nowrap text-muted`}>{monatKurz(b.monat)}</td>
              <td className={`${zelle} pr-4`}>
                {BUCHUNG_TEXT[b.art]}
                {b.objektId ? <span className="block text-xs text-muted">Objekt {b.objektId}</span> : null}
              </td>
              <td
                className={`${zelle} tabular pr-4 text-right whitespace-nowrap ${b.betragCent < 0 ? 'text-critical' : ''}`}
              >
                {euroMitVorzeichen(b.betragCent)}
              </td>
              <td className={`${zelle} tabular hidden text-right whitespace-nowrap mittel:table-cell`}>
                {euro(b.saldoNachCent)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
