import {
  ALLE_PARAMETER,
  bp,
  cents,
  eur,
  type Kennzahl,
  prozent,
  type RechtsformEingabe,
  type RechtsformErgebnis,
  vergleicheRechtsformen,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { StatusBadge } from '../../komponenten/StatusBadge.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { aussage, beste, FORM_NAME, STEUER_SCHLUESSEL, STUFEN_CENT } from './ansicht.ts';

const P_HEBESATZ = ALLE_PARAMETER['tax.gewst.hebesatz.standard'];
const P_GMBH = ALLE_PARAMETER['tax.gmbh.kosten.laufend'];
const P_HOLDING = ALLE_PARAMETER['tax.holding.kosten.laufend'];
const P_GRUENDUNG = ALLE_PARAMETER['tax.gmbh.kosten.gruendung'];

const euroText = (cent: number) => formatZahl(cent / 100, 0);
const rand = 'border-b border-border-decor px-3 py-2 align-top';
const zelle = `${rand} text-right`;
const zeilenkopf = `${rand} text-left`;
const kopfBasis = 'border-b border-border-decor px-3 py-2 font-semibold';
const kopf = `${kopfBasis} text-right`;
const kopfLinks = `${kopfBasis} text-left`;

/** Rechner „Privat oder GmbH“ (Z22, P7): derselbe Überschuss privat, in einer vvGmbH und unter einer Holding. */
export function Rechtsform() {
  const [ueberschuss, setUeberschuss] = useState('30.000');
  const [zve, setZve] = useState('80.000');
  const [jahr, setJahr] = useState('2026');
  const [hebesatz, setHebesatz] = useState(formatZahl(P_HEBESATZ.wert / 100, 0));
  const [ausschuettung, setAusschuettung] = useState('0');
  const [kostenGmbh, setKostenGmbh] = useState(euroText(P_GMBH.wert));
  const [kostenHolding, setKostenHolding] = useState(euroText(P_HOLDING.wert));
  const [paar, setPaar] = useState(false);
  const [kuerzung, setKuerzung] = useState(true);
  const [offen, setOffen] = useState<string | null>(null);

  const werte = {
    ueberschuss: gueltig(ueberschuss, -1_000_000, 10_000_000),
    zve: gueltig(zve, 0, 10_000_000),
    jahr: gueltig(jahr, 2026, 2040, true),
    hebesatz: gueltig(hebesatz, 200, 1_000),
    ausschuettung: gueltig(ausschuettung, 0, 100),
    kostenGmbh: gueltig(kostenGmbh, 0, 100_000),
    kostenHolding: gueltig(kostenHolding, 0, 100_000),
  };
  const alleGueltig = Object.values(werte).every((v) => v !== null);

  const eingabe: RechtsformEingabe | null = useMemo(() => {
    if (!alleGueltig) return null;
    const kg = eur(werte.kostenGmbh ?? 0);
    const kh = eur(werte.kostenHolding ?? 0);
    return {
      jahr: werte.jahr ?? 2026,
      ueberschussCent: eur(werte.ueberschuss ?? 0),
      zveUebrigCent: eur(werte.zve ?? 0),
      splitting: paar,
      hebesatzBp: bp(prozent(werte.hebesatz ?? 0)),
      kuerzung,
      ausschuettungBp: bp(prozent(werte.ausschuettung ?? 0)),
      ...(kg === P_GMBH.wert ? {} : { kostenGmbhCent: kg }),
      ...(kh === P_HOLDING.wert ? {} : { kostenHoldingCent: kh }),
    };
  }, [
    alleGueltig,
    werte.jahr,
    werte.ueberschuss,
    werte.zve,
    werte.hebesatz,
    werte.ausschuettung,
    werte.kostenGmbh,
    werte.kostenHolding,
    paar,
    kuerzung,
  ]);
  const ergebnisse = useMemo(() => (eingabe ? vergleicheRechtsformen(eingabe) : null), [eingabe]);
  const kennzahlen = useMemo(() => {
    const alle: Record<string, Kennzahl> = {};
    for (const r of ergebnisse ?? []) Object.assign(alle, r.kennzahlen);
    return alle;
  }, [ergebnisse]);

  const kostenGeschaetzt = (wert: number | null, p: typeof P_GMBH) =>
    wert !== null && eur(wert) === p.wert ? (
      <StatusBadge status={p.status} quelle={p.quelle} stand={p.stand} />
    ) : (
      'Eigene Annahme'
    );

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 text-3xl font-semibold">Privat oder GmbH</h1>
      <p className="max-w-prose text-muted">
        Derselbe Jahresüberschuss aus Vermietung, einmal privat versteuert, einmal in einer{' '}
        <Begriff id="vvgmbh">vermögensverwaltenden GmbH</Begriff> und einmal in einer GmbH unter einer{' '}
        <Begriff id="holding">Holding</Begriff>. Gerechnet wird ein Jahr mit den Sätzen aus dem Gesetz. Das
        ist ein Lernrechner, keine Steuerberatung.
      </p>

      <form
        aria-label="Eingaben"
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-x-6 gap-y-2 rounded-blatt border border-border-decor bg-surface p-4 mittel:grid-cols-2 gross:grid-cols-3"
      >
        <Zahlenfeld
          label="Überschuss aus Vermietung im Jahr"
          einheit="€"
          wert={ueberschuss}
          onChange={setUeberschuss}
          min={-1_000_000}
          max={10_000_000}
          hinweis="Miete minus Kosten, Zinsen und AfA, vor Steuern"
        />
        <Zahlenfeld
          label="Übriges zu versteuerndes Einkommen"
          einheit="€"
          wert={zve}
          onChange={setZve}
          min={0}
          max={10_000_000}
          hinweis="Zum Beispiel aus deinem Gehalt, für die private Rechnung"
        />
        <Zahlenfeld
          label="Steuerjahr"
          einheit=""
          wert={jahr}
          onChange={setJahr}
          min={2026}
          max={2040}
          ganzzahl
          jahreszahl
        />
        <Zahlenfeld
          label="Gewerbesteuer-Hebesatz der Gemeinde"
          einheit="%"
          wert={hebesatz}
          onChange={setHebesatz}
          min={200}
          max={1_000}
          hinweis={`Unter ${formatProzentAusBp(ALLE_PARAMETER['tax.gewst.hebesatz.mindest'].wert, 0)} zählt der gesetzliche Mindesthebesatz`}
        />
        <Zahlenfeld
          label="Ausschüttung des Gewinns nach Steuern"
          einheit="%"
          wert={ausschuettung}
          onChange={setAusschuettung}
          min={0}
          max={100}
          hinweis="An dich, bei der Holding an die Holding"
        />
        <Zahlenfeld
          label="Laufende Kosten der GmbH im Jahr"
          einheit="€"
          wert={kostenGmbh}
          onChange={setKostenGmbh}
          min={0}
          max={100_000}
          hinweis={kostenGeschaetzt(werte.kostenGmbh, P_GMBH)}
        />
        <Zahlenfeld
          label="Zusätzliche Kosten der Holding im Jahr"
          einheit="€"
          wert={kostenHolding}
          onChange={setKostenHolding}
          min={0}
          max={100_000}
          hinweis={kostenGeschaetzt(werte.kostenHolding, P_HOLDING)}
        />
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="text-sm font-medium">Annahmen</legend>
          <label className="mt-2 flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={paar} onChange={(ev) => setPaar(ev.target.checked)} />
            Zusammen veranlagt (Ehepaar)
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={kuerzung} onChange={(ev) => setKuerzung(ev.target.checked)} />
            Erweiterte Gewerbesteuerkürzung greift
          </label>
        </fieldset>
      </form>

      {ergebnisse && eingabe ? (
        <>
          <h2 className="mt-8 text-xl font-semibold">Vergleich für ein Jahr</h2>
          <p className="max-w-prose">{aussage(ergebnisse)}</p>
          <Vergleich
            ergebnisse={ergebnisse}
            ueberschussCent={eingabe.ueberschussCent}
            onErklaeren={setOffen}
          />
          <p className="mt-2 max-w-prose text-sm text-muted">
            Bei der Holding ist die Steuer auf dem Weg zu dir nicht gerechnet. „Am meisten“ vergleicht, was
            nach Steuern und Kosten bleibt, egal ob bei dir oder in der Gesellschaft.
          </p>
          <Stufen eingabe={eingabe} />
        </>
      ) : (
        <p
          role="alert"
          className="mt-6 rounded-blatt border border-critical bg-critical-tint p-4 text-critical"
        >
          Bitte prüfe die markierten Eingaben.
        </p>
      )}

      <section aria-labelledby="bedenken" className="mt-8 max-w-prose">
        <h2 id="bedenken" className="text-xl font-semibold">
          Was der Vergleich nicht zeigt
        </h2>
        <ul className="list-disc pl-5 text-muted">
          <li>
            Die Gründung kostet einmalig rund {formatEuro(P_GRUENDUNG.wert, { ganz: true })}{' '}
            <StatusBadge status={P_GRUENDUNG.status} quelle={P_GRUENDUNG.quelle} stand={P_GRUENDUNG.stand} />.
            Eine Wohnung, die du schon privat hast, in die GmbH zu übertragen, kann Grunderwerbsteuer
            auslösen.
          </li>
          <li>
            Bei der Holding bleibt das Geld in der Holding. Auf dem Weg zu dir käme die Abgeltungsteuer hinzu
            wie bei der GmbH, der Vergleich rechnet sie dort nicht mit.
          </li>
          <li>
            Für die Holding gilt das Beteiligungsprivileg erst ab 10 % der Anteile, die Befreiung bei der
            Gewerbesteuer ab 15 %. Der Rechner nimmt an, dass die Holding mehr hält.
          </li>
          <li>
            Die zehnjährige Spekulationsfrist gilt in der GmbH nicht in gleicher Weise: Verkauft die GmbH die
            Wohnung, wird der Gewinn dort besteuert.
          </li>
          <li>Banken können von einer GmbH eine Bürgschaft verlangen. Dann haftest du doch privat.</li>
          <li>
            Die erweiterte Kürzung hat strenge Voraussetzungen: nur eigener Grundbesitz, keine Vermietung an
            den Betrieb eines Gesellschafters. Unmittelbare Leistungen an Mieter dürfen höchstens 5 % der
            Mieteinnahmen ausmachen, Stromlieferungen höchstens 20 %.
          </li>
          <li>
            Einkommensteuertarif und Freigrenze des Solidaritätszuschlags sind Stand 2026. Ein späteres
            Steuerjahr ändert im Rechner nur die Körperschaftsteuer.
          </li>
          <li>
            Mehr dazu im{' '}
            <Link to="/glossar" className="text-primary underline">
              Glossar
            </Link>{' '}
            unter vermögensverwaltende GmbH, Holding und erweiterte Kürzung.
          </li>
        </ul>
      </section>

      <ErklaerKarte kennzahlen={kennzahlen} start={offen} onClose={() => setOffen(null)} />
    </div>
  );
}

function Betrag({
  cent,
  titel,
  schluessel,
  onErklaeren,
}: {
  cent: number;
  titel: string;
  schluessel?: string;
  onErklaeren: (s: string) => void;
}) {
  const text = formatEuro(cent, { ganz: true });
  if (!schluessel) return <>{text}</>;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`${titel}: ${text}. Wie wurde das berechnet?`}
      onClick={() => onErklaeren(schluessel)}
      className="tabular rounded-bedien text-primary underline hover:no-underline"
    >
      {text}
    </button>
  );
}

function Vergleich({
  ergebnisse,
  ueberschussCent,
  onErklaeren,
}: {
  ergebnisse: RechtsformErgebnis[];
  ueberschussCent: number;
  onErklaeren: (s: string) => void;
}) {
  const meist = beste(ergebnisse, (r) => r.nachSteuerCent);
  const zeilen: { titel: string; summe?: boolean; wert: (r: RechtsformErgebnis) => ReactNode }[] = [
    {
      titel: 'Steuern',
      wert: (r) => (
        <Betrag
          cent={r.steuerCent}
          titel={`Steuern ${FORM_NAME[r.form]}`}
          schluessel={STEUER_SCHLUESSEL[r.form]}
          onErklaeren={onErklaeren}
        />
      ),
    },
    { titel: 'Laufende Kosten der Struktur', wert: (r) => formatEuro(r.kostenCent, { ganz: true }) },
    {
      titel: 'Bleibt nach Steuern und Kosten',
      summe: true,
      wert: (r) => (
        <>
          {formatEuro(r.nachSteuerCent, { ganz: true })}
          {r.form === meist ? <span className="block text-sm font-normal text-muted">am meisten</span> : null}
        </>
      ),
    },
    { titel: 'davon bei dir privat', wert: (r) => formatEuro(r.davonPrivatCent, { ganz: true }) },
    { titel: 'davon in der Gesellschaft', wert: (r) => formatEuro(r.inGesellschaftCent, { ganz: true }) },
    {
      titel: 'Steuern und Kosten im Verhältnis zum Überschuss',
      // Ohne positiven Überschuss gibt es kein sinnvolles Verhältnis.
      wert: (r) => (ueberschussCent > 0 ? formatProzentAusBp(r.belastungBp, 1) : 'entfällt'),
    },
  ];
  return (
    <Scrollbereich name="Vergleich je Rechtsform">
      <table className="tabular w-full min-w-[34rem] border-collapse">
        <caption className="sr-only">Steuern, Kosten und was bleibt, je Rechtsform</caption>
        <thead>
          <tr>
            <th scope="col" className={kopfLinks}>
              <span className="sr-only">Posten</span>
            </th>
            {ergebnisse.map((r) => (
              <th key={r.form} scope="col" className={kopf}>
                {FORM_NAME[r.form]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.titel} className={z.summe ? 'border-t-2 border-fg font-semibold' : ''}>
              <th scope="row" className={`${zeilenkopf} ${z.summe ? 'font-semibold' : 'font-normal'}`}>
                {z.titel}
              </th>
              {ergebnisse.map((r) => (
                <td key={r.form} className={zelle}>
                  {z.wert(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Scrollbereich>
  );
}

/** Wie sich das Bild mit der Höhe des Überschusses verschiebt (übrige Eingaben bleiben). */
function Stufen({ eingabe }: { eingabe: RechtsformEingabe }) {
  const reihen = STUFEN_CENT.map((u) => ({
    u,
    r: vergleicheRechtsformen({ ...eingabe, ueberschussCent: cents(u) }),
  }));
  const formen = reihen[0]?.r ?? [];
  return (
    <section aria-labelledby="stufen" className="mt-8">
      <h2 id="stufen" className="text-xl font-semibold">
        Ab welchem Überschuss lohnt sich die Struktur?
      </h2>
      <p className="max-w-prose text-sm text-muted">
        Was nach Steuern und Kosten bleibt, bei deinen übrigen Annahmen. Die festen Kosten der GmbH wiegen bei
        kleinen Überschüssen schwer, der niedrige Steuersatz erst bei großen.
      </p>
      <Scrollbereich name="Ab welchem Überschuss">
        <table className="tabular w-full min-w-[34rem] border-collapse">
          <caption className="sr-only">
            Was nach Steuern und Kosten bleibt, je Überschuss und Rechtsform
          </caption>
          <thead>
            <tr>
              <th scope="col" className={kopfLinks}>
                Überschuss
              </th>
              {formen.map((r) => (
                <th key={r.form} scope="col" className={kopf}>
                  {FORM_NAME[r.form]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reihen.map(({ u, r }) => {
              const top = beste(r, (x) => x.nachSteuerCent);
              return (
                <tr key={u}>
                  <th scope="row" className={`${zeilenkopf} font-normal`}>
                    {formatEuro(u, { ganz: true })}
                  </th>
                  {r.map((x) => (
                    <td key={x.form} className={`${zelle} ${x.form === top ? 'font-semibold' : ''}`}>
                      {formatEuro(x.nachSteuerCent, { ganz: true })}
                      {x.form === top ? (
                        <span className="block text-sm font-normal text-muted">am meisten</span>
                      ) : null}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Scrollbereich>
    </section>
  );
}
