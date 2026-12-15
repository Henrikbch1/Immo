import type { DamalsErkennbar, SchattenGrund, Schattenrechnung, SchattenWeg } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';

const ERKENNBAR: Record<DamalsErkennbar, string> = { JA: 'ja', NEIN: 'nein', TEILWEISE: 'teilweise' };

/** Begründung zu „Damals erkennbar besser“ (03 §3.7.4): Prozess statt Person, „Lehrgeld“ statt „Fehler“. */
export function begruendung(r: Schattenrechnung): string {
  const wann = monatLang(r.monat);
  const texte: Record<SchattenGrund, string> = {
    DEIN_WEG_GUENSTIGER: `Nach den Zahlen der Zusage vom ${wann} war keine andere Zinsbindung in fünf Jahren günstiger.`,
    GUENSTIGER_KUERZERE_BINDUNG: `Die kürzere Bindung war in fünf Jahren günstiger, danach wäre der Zins aber offen gewesen. Wie er sich entwickelt, war im ${wann} nicht absehbar.`,
    GUENSTIGER_GLEICHE_BINDUNG: `Die Zusage zeigte schon im ${wann}, dass diese Bindung günstiger und mindestens so lang war. Das ist Lehrgeld, das sich beim nächsten Antrag sparen lässt.`,
  };
  return texte[r.grund];
}

const ZEILEN: Array<{ titel: string; wert: (w: SchattenWeg) => string }> = [
  { titel: 'Zinsbindung', wert: (w) => `${w.bindungJahre} Jahre` },
  { titel: 'Sollzins', wert: (w) => formatProzentAusBp(w.sollzinsBp) },
  { titel: 'Monatsrate', wert: (w) => euro(w.rateCent) },
  { titel: 'Zinsen in fünf Jahren', wert: (w) => euro(w.zinsenCent, true) },
  { titel: 'Restschuld nach fünf Jahren', wert: (w) => euro(w.restschuldCent, true) },
];

/**
 * Schattenrechnung im Debrief (03 §3.7.4, Z20 T9): Zwei-Spalten-Vergleich „Dein Weg“ und „Alternative“ als Tabelle,
 * darunter immer „Damals erkennbar besser“ mit Begründung (AK-O09-3). Ohne Snapshot erscheint nichts.
 */
export function SchattenKarten({ liste }: { liste: readonly Schattenrechnung[] }) {
  if (liste.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="m-0 text-lg">Schattenrechnung</h3>
      <p className="mt-1 max-w-prose text-sm text-muted">
        Was eine andere <Begriff id="zinsbindung">Zinsbindung</Begriff> gekostet hätte, gerechnet nur mit dem,
        was die Bank dir damals zugesagt hat.
      </p>
      {liste.map((r) => (
        <section
          key={r.darlehenId}
          aria-label={`Schattenrechnung zur Zusage vom ${monatLang(r.monat)}`}
          className="mt-3 max-w-2xl rounded-blatt border border-border-decor p-4"
        >
          <table className="w-full text-sm">
            <caption className="mb-2 text-left font-medium">
              Finanzierungszusage vom {monatLang(r.monat)}
            </caption>
            <thead>
              <tr className="text-left text-muted">
                <th scope="col" className="py-1 pr-4 font-normal">
                  <span className="sr-only">Größe</span>
                </th>
                <th scope="col" className="py-1 pr-4 text-right font-normal">
                  Dein Weg
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  Alternative
                </th>
              </tr>
            </thead>
            <tbody>
              {ZEILEN.map((z) => (
                <tr key={z.titel} className="border-t border-border-decor">
                  <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                    {z.titel}
                  </th>
                  <td className="tabular py-1.5 pr-4 text-right">{z.wert(r.deinWeg)}</td>
                  <td className="tabular py-1.5 text-right">{z.wert(r.alternative)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="mt-3 mb-0 grid gap-1 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <dt>Monatsrate der Alternative</dt>
              <dd className="tabular m-0">{euroMitVorzeichen(r.deltaRateCent)} im Monat</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt>Vermögen der Alternative nach fünf Jahren</dt>
              <dd className="tabular m-0">{euroMitVorzeichen(r.deltaVermoegenCent, true)}</dd>
            </div>
          </dl>
          <p className="mt-3 mb-0 border-t border-border-decor pt-3">
            <span className="font-medium">Damals erkennbar besser: {ERKENNBAR[r.damalsErkennbar]}.</span>{' '}
            {begruendung(r)}
          </p>
        </section>
      ))}
    </div>
  );
}
