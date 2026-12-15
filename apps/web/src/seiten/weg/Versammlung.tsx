import { formatProzentAusBp } from '@immo/ui';
import { useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import type { AbstimmungSicht, WegAnsicht } from './ansicht.ts';

const STIMME_WORT = { ZUSTIMMEN: 'dafür', ABLEHNEN: 'dagegen', ENTHALTEN: 'enthalten' } as const;

/** Anstehende Versammlung mit Tagesordnung und Abstimmung (O-04 mit Folgen), darunter die Beschlusssammlung. */
export function Versammlung({ a, onFertig }: { a: WegAnsicht; onFertig: (t: string) => void }) {
  const v = a.versammlung;
  return (
    <section aria-labelledby="versammlung-titel" className="mt-10">
      <h2 id="versammlung-titel" className="mt-0 mb-1 text-xl">
        Eigentümerversammlung
      </h2>
      <p className="mt-0 mb-2 max-w-prose">
        Die nächste Versammlung ist im {monatLang(v.monat)}. Du stimmst mit, die Gewichte stehen beim Antrag.
        Das Ergebnis erfährst du erst auf der Versammlung.
      </p>
      <h3 className="mt-4 mb-1 text-lg">Tagesordnung</h3>
      <ul className="mt-0 mb-3 max-w-prose list-disc pl-5">
        {v.tagesordnung.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {v.offen.map((o) => (
        <Abstimmung key={o.beschlussId} wegId={a.wegId} o={o} onFertig={onFertig} />
      ))}

      <h3 className="mt-8 mb-2 text-lg">Beschlusssammlung</h3>
      {a.beschluesse.length === 0 ? (
        <p className="m-0 max-w-prose text-muted">
          Es gibt noch keine Beschlüsse. Anträge zu <Begriff id="sonderumlage">Sonderumlagen</Begriff> kommen
          als Einladung in deinen Posteingang.
        </p>
      ) : (
        <Scrollbereich name="Beschlüsse der Eigentümerversammlungen">
          <table className="w-full min-w-[36rem] border-collapse text-left">
            <caption className="sr-only">Beschlüsse der Eigentümerversammlungen</caption>
            <thead>
              <tr className="border-b border-border-decor text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Antrag
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Ergebnis
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Deine Stimme
                </th>
                <th scope="col" className="py-2 font-medium">
                  Zahlung
                </th>
              </tr>
            </thead>
            <tbody>
              {a.beschluesse.map((b) => (
                <tr key={b.id} className="border-b border-border-decor align-top">
                  <th scope="row" className="py-2 pr-4 font-[inherit]">
                    {b.titel}
                    <span className="block text-sm text-muted">
                      Versammlung im {monatLang(b.versammlung)}
                    </span>
                  </th>
                  <td className="py-2 pr-4">
                    {b.ergebnisText}
                    {b.zustimmungText ? `, ${b.zustimmungText} Zustimmung` : ''}
                  </td>
                  <td className="py-2 pr-4">{b.stimmeText}</td>
                  <td className="py-2">{b.faelligText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      )}
    </section>
  );
}

function Abstimmung({
  wegId,
  o,
  onFertig,
}: {
  wegId: string;
  o: AbstimmungSicht;
  onFertig: (t: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const folgen = `Wird der Antrag beschlossen, zahlst du ${euro(o.anteilCent, true)} im ${monatLang(o.faelligMonat)}.`;
  const gemeinsam = {
    einmalkosten: 'keine, solange der Antrag nicht beschlossen wird',
    risiko: `${folgen} Deine Stimme hat ${formatProzentAusBp(o.gewichtBp, 1)} Gewicht, die anderen Eigentümer entscheiden mit.`,
    zeit: `Abgestimmt wird im ${monatLang(o.versammlung)}.`,
  };
  const optionen: DialogOption[] = [
    {
      id: 'zustimmen',
      titel: 'Dafür stimmen',
      ...gemeinsam,
      lernen: `Die Rücklage der Gemeinschaft stiege auf ${euro(o.ruecklageNachCent, true)}. Das hält das Haus in Schuss.`,
      knopf: `Dafür stimmen (Sonderumlage, dein Anteil ${euro(o.anteilCent, true)})`,
    },
    {
      id: 'ablehnen',
      titel: 'Dagegen stimmen',
      ...gemeinsam,
      lernen:
        'Lehnen genug Eigentümer ab, bleibt die Rücklage dünn und die nächste Sonderumlage kommt wahrscheinlicher.',
      knopf: 'Dagegen stimmen',
    },
    {
      id: 'enthalten',
      titel: 'Enthalten',
      ...gemeinsam,
      lernen: 'Eine Enthaltung zählt nicht. Das Ergebnis richtet sich nach den anderen Stimmen.',
      knopf: 'Enthalten',
    },
  ];
  const stimmen = (id: string) => {
    const stimme = id === 'zustimmen' ? 'ZUSTIMMEN' : id === 'ablehnen' ? 'ABLEHNEN' : 'ENTHALTEN';
    const r = fuehreAus({ typ: 'wegAbstimmen', wegId, beschlussId: o.beschlussId, stimme });
    if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
    setFehler(null);
    setOffen(false);
    onFertig(`Deine Stimme ist abgegeben: ${STIMME_WORT[stimme]}. Du kannst sie bis zur Versammlung ändern.`);
  };
  return (
    <div className="mt-4 max-w-prose border-l-3 border-info bg-info-tint p-3">
      <p className="m-0 font-medium">{o.titel}</p>
      <p className="mt-1 mb-2">{folgen}</p>
      <p className="mt-0 mb-3">
        {o.stimme
          ? `Deine Stimme: ${STIMME_WORT[o.stimme]}.`
          : 'Du hast noch nicht abgestimmt. Ohne Stimme gilt keine Stimme von dir.'}
      </p>
      <button type="button" className={o.stimme ? knopfUmriss : knopfPrimaer} onClick={() => setOffen(true)}>
        {o.stimme ? 'Stimme ändern' : 'Abstimmen'}
      </button>
      <Entscheidungsdialog
        offen={offen}
        onSchliessen={() => {
          setFehler(null);
          setOffen(false);
        }}
        titel="Abstimmung zur Sonderumlage"
        kopf={`Versammlung im ${monatLang(o.versammlung)}`}
        kontext={`${o.titel}. Dein Anteil beträgt ${euro(o.anteilCent, true)}.`}
        optionen={optionen}
        standardfolge="Ohne Stimme von dir entscheiden die anderen Eigentümer allein."
        onWaehlen={(id) => stimmen(id)}
        fehler={fehler}
      />
    </div>
  );
}
