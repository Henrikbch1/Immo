import { ALLE_PARAMETER, eur, type NeubauPlan, neubauAfaPlan } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';
import { useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { Kennzahl } from '../../komponenten/Kennzahl.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';

const ANZEIGE_JAHRE = 10;
/** Lang genug, damit ein Wechsel zur linearen AfA sichtbar wird. */
const PLAN_JAHRE = 40;
const P_GRENZE = ALLE_PARAMETER['tax.afa.7b.baukostenGrenze'];
const P_DECKEL = ALLE_PARAMETER['tax.afa.7b.bemessungGrenze'];
const P_LINEAR = ALLE_PARAMETER['tax.afa.satz.neu'];
const P_DEGRESSIV = ALLE_PARAMETER['tax.afa.degressiv.satz'];

const rand = 'border-b border-border-decor px-3 py-2';
const zelle = `${rand} text-right`;
const zeilenkopf = `${rand} text-left`;
const METHODE: Record<string, string> = {
  LINEAR: 'linear',
  DEGRESSIV: 'degressiv',
  RESTWERT_LINEAR: 'linear vom Restwert',
};

/** Rechner Neubau-AfA (Z22, P7): § 7 Abs. 5a degressiv, § 7b Sonder-AfA, Vergleich mit linearer AfA. */
export function NeubauAfa() {
  const [kosten, setKosten] = useState('400.000');
  const [flaeche, setFlaeche] = useState('80');
  const [monat, setMonat] = useState('1');
  const [degressiv, setDegressiv] = useState(true);
  const [sonder, setSonder] = useState(true);
  const [wechsel, setWechsel] = useState(true);
  const [offen, setOffen] = useState<string | null>(null);

  const werte = {
    kosten: gueltig(kosten, 10_000, 50_000_000),
    flaeche: gueltig(flaeche, 10, 5_000),
    monat: gueltig(monat, 1, 12, true),
  };
  const ok = Object.values(werte).every((v) => v !== null);

  const plaene = useMemo(() => {
    if (!ok) return null;
    const basis = {
      gebaeudeAkCent: eur(werte.kosten ?? 0),
      wohnflaecheM2: werte.flaeche ?? 0,
      startMonat: werte.monat ?? 1,
      jahre: PLAN_JAHRE,
    };
    return {
      mit: neubauAfaPlan({ ...basis, degressiv, sonderAfa: sonder, wechselLinear: wechsel }),
      linear: neubauAfaPlan({ ...basis, degressiv: false, sonderAfa: false, wechselLinear: false }),
    };
  }, [ok, werte.kosten, werte.flaeche, werte.monat, degressiv, sonder, wechsel]);

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 text-3xl font-semibold">Neubau-AfA</h1>
      <p className="max-w-prose text-muted">
        Für neue Mietwohnungen erlaubt das Gesetz mehr als die üblichen {formatProzentAusBp(P_LINEAR.wert, 0)}{' '}
        im Jahr: eine <Begriff id="degressive-afa">degressive AfA</Begriff> von{' '}
        {formatProzentAusBp(P_DEGRESSIV.wert, 0)} vom Restwert und vier Jahre lang eine{' '}
        <Begriff id="sonder-afa">Sonder-AfA</Begriff>. So schreibst du in den ersten Jahren deutlich mehr ab.
        Das ist ein Lernrechner, keine Steuerberatung.
      </p>

      <form
        aria-label="Eingaben"
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-x-6 gap-y-2 rounded-blatt border border-border-decor bg-surface p-4 mittel:grid-cols-2 gross:grid-cols-3"
      >
        <Zahlenfeld
          label="Baukosten des Gebäudes"
          einheit="€"
          wert={kosten}
          onChange={setKosten}
          min={10_000}
          max={50_000_000}
          hinweis="Ohne Grundstück, der Boden wird nie abgeschrieben"
        />
        <Zahlenfeld
          label="Wohnfläche"
          einheit="m²"
          wert={flaeche}
          onChange={setFlaeche}
          min={10}
          max={5_000}
        />
        <Zahlenfeld
          label="Monat der Fertigstellung"
          einheit=""
          wert={monat}
          onChange={setMonat}
          min={1}
          max={12}
          ganzzahl
          hinweis="Im ersten Jahr zählen nur die Monate ab der Fertigstellung"
        />
        <fieldset className="m-0 min-w-0 border-0 p-0 gross:col-span-3">
          <legend className="text-sm font-medium">Abschreibung</legend>
          <label className="mt-2 flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={degressiv} onChange={(ev) => setDegressiv(ev.target.checked)} />
            Degressive AfA, {formatProzentAusBp(P_DEGRESSIV.wert, 0)} vom Restwert
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={sonder} onChange={(ev) => setSonder(ev.target.checked)} />
            Sonder-AfA für Mietwohnungsneubau
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={wechsel}
              disabled={!degressiv}
              onChange={(ev) => setWechsel(ev.target.checked)}
            />
            Zur linearen AfA wechseln, sobald sie höher ist
          </label>
        </fieldset>
      </form>

      {plaene ? (
        <Ergebnis mit={plaene.mit} linear={plaene.linear} onErklaeren={setOffen} sonderGewaehlt={sonder} />
      ) : (
        <p
          role="alert"
          className="mt-6 rounded-blatt border border-critical bg-critical-tint p-4 text-critical"
        >
          Bitte prüfe die markierten Eingaben.
        </p>
      )}

      <section aria-labelledby="voraussetzungen" className="mt-8 max-w-prose">
        <h2 id="voraussetzungen" className="text-xl font-semibold">
          Voraussetzungen
        </h2>
        <ul className="list-disc pl-5 text-muted">
          <li>
            Degressive AfA: Wohngebäude, Baubeginn oder Kaufvertrag zwischen Oktober 2023 und September 2029,
            gekauft spätestens im Jahr der Fertigstellung.
          </li>
          <li>
            Sonder-AfA: Bauantrag zwischen 2023 und September 2029, Effizienzhaus 40 mit Siegel
            „Qualitätssiegel Nachhaltiges Gebäude“, Baukosten höchstens{' '}
            {formatEuro(P_GRENZE.wert, { ganz: true })} je m². Gerechnet wird mit höchstens{' '}
            {formatEuro(P_DECKEL.wert, { ganz: true })} je m².
          </li>
          <li>
            Für die Sonder-AfA muss die Wohnung im Jahr der Fertigstellung und in den neun Jahren danach
            vermietet sein, sonst wird sie rückgängig gemacht. Das gilt auch, wenn du in dieser Zeit verkaufst
            und der Gewinn nicht besteuert wird.
          </li>
          <li>
            Gehört die Wohnung zu einem Betrieb, etwa einer GmbH, müssen für die Sonder-AfA auch die Regeln
            der EU für geringfügige Beihilfen (De-minimis) eingehalten sein. Für private Vermieter gilt das
            nicht.
          </li>
          <li>Ob die Voraussetzungen erfüllt sind, prüft der Rechner nicht.</li>
        </ul>
      </section>

      <ErklaerKarte kennzahlen={plaene?.mit.kennzahlen ?? {}} start={offen} onClose={() => setOffen(null)} />
    </div>
  );
}

function summe(p: NeubauPlan, bis: number): number {
  return p.jahre.slice(0, bis).reduce((s, j) => s + j.afaCent + j.sonderCent, 0);
}

function Ergebnis({
  mit,
  linear,
  onErklaeren,
  sonderGewaehlt,
}: {
  mit: NeubauPlan;
  linear: NeubauPlan;
  onErklaeren: (s: string) => void;
  sonderGewaehlt: boolean;
}) {
  const jahr1 = mit.jahre[0];
  const mehr10 = summe(mit, ANZEIGE_JAHRE) - summe(linear, ANZEIGE_JAHRE);
  return (
    <>
      <h2 className="mt-8 text-xl font-semibold">Ergebnis</h2>
      {sonderGewaehlt && mit.ueberBaukostenGrenze ? (
        <p role="alert" className="rounded-blatt border border-warning bg-warning-tint p-3 text-warning">
          Die Baukosten liegen über {formatEuro(P_GRENZE.wert, { ganz: true })} je m². Eine Sonder-AfA gibt es
          dann nicht.
        </p>
      ) : null}
      <dl className="m-0 grid gap-3 mittel:grid-cols-2 gross:grid-cols-4">
        <Kennzahl
          titel="AfA im ersten Jahr"
          wert={formatEuro(jahr1?.afaCent ?? 0, { ganz: true })}
          status="ABGELEITET"
          onErklaeren={() => onErklaeren('neubau.afa.jahr1')}
        />
        <Kennzahl
          titel="Sonder-AfA je Jahr"
          wert={formatEuro(jahr1?.sonderCent ?? 0, { ganz: true })}
          status="ABGELEITET"
          zusatz={<span>vier Jahre lang</span>}
          onErklaeren={() => onErklaeren('neubau.sonder.jahr')}
        />
        <Kennzahl
          titel="Abschreibung in zehn Jahren"
          wert={formatEuro(summe(mit, ANZEIGE_JAHRE), { ganz: true })}
          status="ABGELEITET"
          onErklaeren={() => onErklaeren('neubau.summe.jahre10')}
        />
        <Kennzahl
          titel="Mehr als nur linear"
          wert={formatEuro(mehr10, { ganz: true })}
          status="ABGELEITET"
          zusatz={<span>in zehn Jahren</span>}
          {...(mit.kennzahlen['neubau.mehrAlsLinear10']
            ? { onErklaeren: () => onErklaeren('neubau.mehrAlsLinear10') }
            : {})}
        />
      </dl>
      <p className="mt-4 max-w-prose text-sm text-muted">
        Mehr Abschreibung heißt nicht mehr Geld: Du schreibst früher ab und später weniger. Zusammen bleibt es
        bei den Baukosten.
        {mit.wechselJahr
          ? ` Der Wechsel zur linearen AfA lohnt sich ab dem ${formatZahl(mit.wechselJahr, 0)}. Jahr.`
          : ''}
      </p>

      <section aria-labelledby="plan" className="mt-6">
        <h3 id="plan" className="text-lg font-semibold">
          Die ersten zehn Jahre
        </h3>
        <Scrollbereich name="Abschreibung der ersten zehn Jahre">
          <table className="tabular w-full min-w-[36rem] border-collapse text-sm">
            <caption className="sr-only">
              AfA, Sonder-AfA und Restwert je Jahr, daneben die AfA bei rein linearer Abschreibung
            </caption>
            <thead>
              <tr>
                {['Jahr', 'AfA', 'Art', 'Sonder-AfA', 'Restwert', 'Nur linear'].map((t) => (
                  <th
                    key={t}
                    scope="col"
                    className="border-b border-border-decor px-3 py-2 text-right font-semibold first:text-left"
                  >
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mit.jahre.slice(0, ANZEIGE_JAHRE).map((j, i) => (
                <tr key={j.jahr}>
                  <th scope="row" className={`${zeilenkopf} font-normal`}>
                    {j.jahr}
                  </th>
                  <td className={zelle}>{formatEuro(j.afaCent, { ganz: true })}</td>
                  <td className={`${zelle} text-muted`}>{METHODE[j.methode]}</td>
                  <td className={zelle}>{formatEuro(j.sonderCent, { ganz: true })}</td>
                  <td className={zelle}>{formatEuro(j.restwertCent, { ganz: true })}</td>
                  <td className={`${zelle} text-muted`}>
                    {formatEuro(linear.jahre[i]?.afaCent ?? 0, { ganz: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      </section>
    </>
  );
}
