import { aktiverVorgang, type Spielstand } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl, parseDeZahl } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { AusweisBlatt } from '../../komponenten/energie/Ausweis.tsx';
import { raumliste } from '../../komponenten/grundriss/GrundrissBereich.tsx';
import { GrundrissZeichnung } from '../../komponenten/grundriss/GrundrissZeichnung.tsx';
import { etageKurz, Hausansicht } from '../../komponenten/grundriss/Hausansicht.tsx';
import { planAus } from '../../komponenten/grundriss/PlanAnsicht.tsx';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { mangelName } from '../../spiel/gewerk.ts';
import { einheitKurz, objektName } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { BAUTEIL_NAME } from '../instandhaltung/texte.ts';
import { LektionLink } from '../uebung/UebungsRahmen.tsx';
import { verkaufAnsicht } from './ansicht.ts';
import { type Broschuere, broschuere, kaeuferZahlen } from './broschuere.ts';

const NBSP = '\u00a0';
/** Obergrenze der Preiseingabe (Plausibilität des Feldes, keine Fachzahl). */
const PREIS_MAX = 100_000_000;

const m2 = (x100: number) => `${formatZahl(x100 / 100, 0)}${NBSP}m²`;

/** S-26: die Unterlagen für Käufer als ein Dokument zum Drucken. Es zeigt nur, was du über dein Objekt weißt. */
export function Kaeuferbroschuere() {
  const { stand, ladezustand } = useSpiel();
  const { objektId } = useParams({ strict: false }) as { objektId?: string };
  if (!stand) return <OhneSpiel titel="Käuferbroschüre" laedt={ladezustand === 'laedt'} />;
  return <Seite stand={stand} objektId={objektId ?? ''} />;
}

/** Gedruckt wird immer hell, auch wenn die App gerade dunkel ist. */
function useHellerDruck() {
  useEffect(() => {
    const wurzel = document.documentElement;
    let vorher: string | undefined;
    const an = () => {
      vorher = wurzel.dataset.theme;
      wurzel.dataset.theme = 'hell';
    };
    const aus = () => {
      if (vorher) wurzel.dataset.theme = vorher;
      vorher = undefined;
    };
    window.addEventListener('beforeprint', an);
    window.addEventListener('afterprint', aus);
    return () => {
      aus();
      window.removeEventListener('beforeprint', an);
      window.removeEventListener('afterprint', aus);
    };
  }, []);
}

function Seite({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const welt = weltDerApp();
  useHellerDruck();
  const b = useMemo(() => broschuere(stand, welt, objektId), [stand, welt, objektId]);
  const vorschlagCent = useMemo(
    () =>
      aktiverVorgang(stand, objektId)?.listenpreisCent ??
      verkaufAnsicht(stand, objektId, welt)?.vorschlagCent ??
      0,
    [stand, welt, objektId],
  );
  const [preisText, setPreisText] = useState<string | null>(null);
  if (!b)
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Käuferbroschüre</h1>
        <p className="text-muted">Dieses Objekt gehört dir nicht mehr oder es gibt es nicht.</p>
        <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
          Zum Bestand
        </Link>
      </div>
    );
  const eingabe = preisText ?? formatZahl(Math.round(vorschlagCent / 100));
  const zahl = parseDeZahl(eingabe);
  const preisCent = zahl !== null && zahl >= 1 && zahl <= PREIS_MAX ? Math.round(zahl) * 100 : null;
  const fehlt = luecken(b, stand.uhr.monat);
  return (
    <div className="max-w-4xl">
      <div className="mb-8 print:hidden">
        <Link
          to="/spiel/$spielId/bestand/$objektId/verkauf"
          params={{ spielId: SPIEL_ID, objektId } as never}
          className={textLinkZiel}
        >
          Zurück zum Verkauf
        </Link>
        <h1 className="mt-2 mb-1 text-3xl">Käuferbroschüre</h1>
        <p className="mt-0 mb-4 max-w-prose text-muted">
          So lernt ein Käufer dein Objekt kennen. Dein Kaufpreis und dein Darlehen stehen nicht darin. Auf den
          Verkauf im Spiel wirkt das Blatt nicht. <LektionLink id="l43" titel="Lektion: Verkaufsunterlagen" />
        </p>
        {fehlt.length > 0 ? (
          <div className="mb-4 max-w-prose">
            <h2 className="mt-0 mb-1 text-xl">Bevor du sie weitergibst</h2>
            <ul className="m-0 list-disc pl-5">
              {fehlt.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <div className="w-56">
            <Zahlenfeld
              label="Kaufpreis in der Broschüre"
              wert={eingabe}
              onChange={setPreisText}
              einheit="€"
              min={1}
              max={PREIS_MAX}
              ganzzahl
            />
          </div>
          <button type="button" className={`${knopfPrimaer} mittel:mt-7`} onClick={() => window.print()}>
            Drucken oder als PDF sichern
          </button>
        </div>
      </div>
      <Blatt stand={stand} b={b} preisCent={preisCent} />
    </div>
  );
}

/** Was in der Broschüre auffällt, bevor ein Käufer es anspricht. */
function luecken(b: Broschuere, monat: number): string[] {
  const aus: string[] = [];
  if (!b.ausweis) aus.push('Der Energieausweis fehlt. Du musst ihn spätestens bei der Besichtigung zeigen.');
  else if (b.ausweis.gueltigBis < monat) aus.push('Der Energieausweis ist abgelaufen.');
  if (b.maengel.length > 0)
    aus.push(
      'Bekannte Mängel stehen im Blatt. Wer sie arglistig verschweigt, haftet trotz Haftungsausschluss.',
    );
  const leer = b.einheiten.filter((e) => e.kaltmieteCent === null).length;
  if (leer > 0)
    aus.push(
      b.einheiten.length === 1
        ? 'Die Wohnung ist leer. Rechne damit, dass Käufer nach der erzielbaren Miete fragen.'
        : `${leer} von ${b.einheiten.length} Wohnungen ${leer === 1 ? 'ist' : 'sind'} leer. Käufer wollen wissen, warum.`,
    );
  if (b.einheiten.some((e) => e.imVerzug)) aus.push('Ein Mieter ist mit der Miete im Rückstand.');
  return aus;
}

function Abschnitt({ id, titel, children }: { id: string; titel: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8 break-inside-avoid">
      <h3 id={id} className="mt-0 mb-3 border-b border-border-control pb-1 font-display text-xl">
        {titel}
      </h3>
      {children}
    </section>
  );
}

function Zeilen({ zeilen }: { zeilen: ReadonlyArray<readonly [string, string]> }) {
  return (
    <dl className="m-0 grid max-w-lg gap-0">
      {zeilen.map(([name, wert]) => (
        <div key={name} className="flex justify-between gap-6 border-b border-border-decor py-2">
          <dt className="text-muted">{name}</dt>
          <dd className="tabular m-0 text-right">{wert}</dd>
        </div>
      ))}
    </dl>
  );
}

function Blatt({ stand, b, preisCent }: { stand: Spielstand; b: Broschuere; preisCent: number | null }) {
  const haus = b.d.art === 'MFH';
  const seed = stand.meta.seed;
  const plan = useMemo(() => (b.angebot ? planAus(seed, b.angebot) : null), [seed, b.angebot]);
  const zahlen = preisCent ? kaeuferZahlen(b.jahresmieteCent, preisCent) : null;
  const belegt = new Set(
    b.einheiten.filter((e) => e.kaltmieteCent !== null).map((e) => Number(e.id.split('-')[1] ?? 1)),
  );
  const ruecklage = b.hausgeld?.ruecklageCent ?? 0;
  const g = plan?.art === 'ETW' ? plan.bild.grundriss : null;
  return (
    <article
      aria-labelledby="blatt-titel"
      className="rounded-blatt border border-border-control bg-raised p-5 shadow-kante mittel:p-10 print:border-0 print:p-0 print:shadow-none print:[print-color-adjust:exact]"
    >
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b-3 border-primary pb-4">
        <div>
          <h2 id="blatt-titel" className="m-0 text-3xl">
            {objektName(stand, b.d.objektId)}
          </h2>
          <p className="mt-1 mb-0">
            {haus ? `${m2(b.flaecheM2x100)} Wohnfläche` : null}
            {g ? `${g.zimmer} Zimmer, ${etageKurz(g.etage)}` : null}
            {b.baujahr ? `${haus || g ? ', ' : ''}Baujahr ${b.baujahr}` : null}
          </p>
        </div>
        {preisCent ? (
          <p className="tabular m-0 mittel:text-right">
            <span className="block font-display text-3xl font-semibold">{euro(preisCent, true)}</span>
            <span className="text-muted">
              {euro(Math.round((preisCent * 100) / b.flaecheM2x100), true)} je m²
            </span>
          </p>
        ) : null}
      </header>

      {plan ? (
        <section
          aria-label={haus ? 'Ansicht' : 'Grundriss'}
          className="mx-auto mt-6 break-inside-avoid print:max-w-md"
        >
          {plan.art === 'ETW' ? (
            <GrundrissZeichnung
              g={plan.bild.grundriss}
              belegung={{ bewohnt: belegt.has(1), einbaukueche: plan.bild.einbaukueche }}
              titel={raumliste(plan.bild.grundriss)}
              className="mx-auto max-h-[60vh] max-w-xl"
            />
          ) : (
            <Hausansicht h={plan.bild} bewohnt={(nr) => belegt.has(nr)} />
          )}
        </section>
      ) : null}

      <Abschnitt id="blatt-miete" titel="Miete">
        {haus ? (
          <table className="mb-4 w-full border-collapse">
            <caption className="sr-only">Mieten je Wohnung</caption>
            <thead>
              <tr className="border-b border-border-control text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Wohnung
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Fläche
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Kaltmiete
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  je m²
                </th>
              </tr>
            </thead>
            <tbody>
              {b.einheiten.map((e) => (
                <tr key={e.id} className="border-b border-border-decor">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    {einheitKurz(e.id)}
                    <Mietlage e={e} />
                  </th>
                  <td className="tabular py-2 pr-3 text-right">{m2(e.flaecheM2x100)}</td>
                  <td className="tabular py-2 pr-3 text-right">
                    {e.kaltmieteCent === null ? 'leer' : euro(e.kaltmieteCent, true)}
                  </td>
                  <td className="tabular py-2 text-right">{e.jeM2Cent === null ? '' : euro(e.jeM2Cent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {b.jahresmieteCent > 0 ? (
          <Zeilen
            zeilen={[
              ...b.einheiten
                .filter((e) => !haus && e.kaltmieteCent !== null)
                .map((e) => ['Kaltmiete im Monat', euro(e.kaltmieteCent ?? 0, true)] as const),
              ['Kaltmiete im Jahr', euro(b.jahresmieteCent, true)],
              ...(zahlen
                ? ([
                    ['Bruttomietrendite', formatProzentAusBp(zahlen.renditeBp, 1)],
                    ['Kaufpreisfaktor', formatZahl(zahlen.faktor, 1)],
                  ] as const)
                : []),
            ]}
          />
        ) : (
          <p className="m-0">Zurzeit ohne laufende Mieteinnahmen.</p>
        )}
        {!haus && b.einheiten[0] ? <Mietlage e={b.einheiten[0]} /> : null}
      </Abschnitt>

      <Abschnitt id="blatt-kosten" titel="Laufende Kosten">
        {b.hausgeld ? (
          <Zeilen
            zeilen={[
              ['Hausgeld im Monat', euro(b.hausgeld.umlegbarCent + b.hausgeld.restCent)],
              ['davon auf Mieter umlegbar', euro(b.hausgeld.umlegbarCent)],
              ['davon Verwaltung, Rücklage und Übriges', euro(b.hausgeld.restCent)],
              ['Anteil an der Rücklage der Gemeinschaft', euro(ruecklage, true)],
            ]}
          />
        ) : !haus ? (
          // Die Gemeinschaft rechnet erst mit dem ersten Monatsabschluss nach der Übergabe.
          <p className="m-0 max-w-prose">Das Hausgeld steht nach dem ersten Monatsabschluss hier.</p>
        ) : (
          <p className="m-0 max-w-prose">
            Das Haus gehört einem einzigen Eigentümer. Es gibt kein Hausgeld und keine gemeinsame Rücklage.
            Die Betriebskosten stehen in den Abrechnungen.
          </p>
        )}
      </Abschnitt>

      <Abschnitt id="blatt-energie" titel="Energie">
        {b.ausweis ? (
          <AusweisBlatt a={b.ausweis} flaecheM2x100={b.flaecheM2x100} />
        ) : (
          <p className="m-0">Der Energieausweis liegt noch nicht vor.</p>
        )}
      </Abschnitt>

      {b.bauteile.length > 0 ? (
        <Abschnitt id="blatt-bauteile" titel="Einbaujahr der Bauteile">
          <dl className="m-0 grid grid-cols-2 gap-x-8 mittel:grid-cols-4">
            {[...b.bauteile]
              .sort((x, y) => y.jahr - x.jahr)
              .map((t) => (
                <div key={t.typ} className="border-b border-border-decor py-2">
                  <dt className="text-sm text-muted">{BAUTEIL_NAME[t.typ]}</dt>
                  <dd className="tabular m-0">{t.jahr}</dd>
                </div>
              ))}
          </dl>
        </Abschnitt>
      ) : null}

      <Abschnitt id="blatt-maengel" titel="Bekannte Mängel">
        {b.maengel.length === 0 ? (
          <p className="m-0">Dem Eigentümer sind keine Mängel bekannt.</p>
        ) : (
          <ul className="m-0 max-w-lg list-none p-0">
            {b.maengel.map((m) => (
              <li
                key={`${m.code}-${m.bauteil ?? ''}`}
                className="flex justify-between gap-6 border-b border-border-decor py-2"
              >
                <span>{mangelName(m.code, m.bauteil)}</span>
                <span className="tabular shrink-0">etwa {euro(m.kostenCent, true)}</span>
              </li>
            ))}
          </ul>
        )}
      </Abschnitt>

      <p className="mt-8 mb-0 text-sm text-muted">
        Stand {monatLang(stand.uhr.monat)}. Erfundenes Objekt aus einem Lernspiel, kein Angebot.
      </p>
    </article>
  );
}

function Mietlage({ e }: { e: Broschuere['einheiten'][number] }) {
  const text = [
    e.auszug !== null ? `Kündigung läuft, Auszug ${monatLang(e.auszug)}` : null,
    e.imVerzug ? 'Miete im Rückstand' : null,
  ].filter((t) => t !== null);
  return text.length > 0 ? <span className="block text-sm text-muted">{text.join('. ')}</span> : null;
}
