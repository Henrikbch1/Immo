import type { BefehlDaten, Kaufgebot, Spielstand } from '@immo/sim-core';
import { verkaufsVorschau } from '@immo/sim-core';
import { parseDeZahl } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { Pruefschritt } from '../../komponenten/Pruefschritt.tsx';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { objektName } from '../../spiel/namen.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { KANAL_NAME, type KanalVorschau, verkaufAnsicht } from './ansicht.ts';
import { BroschuereLink } from './BroschuereLink.tsx';

type Kanal = 'MAKLER' | 'PRIVAT';

/** Obergrenze der Preiseingabe (Plausibilität des Feldes, keine Fachzahl). */
const PREIS_MAX = 100_000_000;

/** Ganzer Euro-Betrag als Eingabetext mit Tausenderpunkten. */
function euroEingabe(cent: number): string {
  return Math.round(cent / 100).toLocaleString('de-DE');
}

/** Eingabe in Cent, `null` bei leerem, ungültigem oder nicht ganzem Betrag. */
function centAusEingabe(text: string): number | null {
  const z = parseDeZahl(text);
  return z !== null && Number.isInteger(z) && z >= 1 && z <= PREIS_MAX ? z * 100 : null;
}

/** S-26 Verkauf-Assistent: Wert, Gutachten, Netto-Vorschau je Vertriebsweg, Inserat und Verlauf des Verkaufs. */
export function Verkauf() {
  const { stand, ladezustand } = useSpiel();
  const { objektId } = useParams({ strict: false }) as { objektId?: string };
  if (!stand) return <OhneSpiel titel="Verkauf" laedt={ladezustand === 'laedt'} />;
  return <VerkaufMitSpiel stand={stand} objektId={objektId ?? ''} />;
}

function VerkaufMitSpiel({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const welt = useMemo(() => weltDerApp(), []);
  const fuehreAus = useBefehl();
  const [preisText, setPreisText] = useState<string | null>(null);
  const [kanal, setKanal] = useState<Kanal>('MAKLER');
  const [pruef, setPruef] = useState<BefehlDaten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [erklaerung, setErklaerung] = useState<string | null>(null);

  const basis = useMemo(() => verkaufAnsicht(stand, objektId, welt), [stand, objektId, welt]);
  const eingabeEuro = preisText ?? (basis ? euroEingabe(basis.vorschlagCent) : '');
  const preisCent = centAusEingabe(eingabeEuro);
  const preisGueltig = preisCent !== null;
  const titel = Object.hasOwn(stand.objekte, objektId) ? objektName(stand, objektId) : null;
  const a = useMemo(
    () => verkaufAnsicht(stand, objektId, welt, preisCent ?? undefined),
    [stand, objektId, welt, preisCent],
  );

  const zurueck = (
    <Link
      to="/spiel/$spielId/bestand/$objektId"
      params={{ spielId: SPIEL_ID, objektId } as never}
      className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
    >
      Zurück zum Objekt
    </Link>
  );
  const abschluss = stand.verkauf.vollzogen[objektId];
  if (!a && abschluss) {
    const wf = abschluss.wasserfall;
    const zeilen: Array<[string, number]> = [
      ['Verkaufspreis', wf.preisCent],
      ['Makler', -wf.maklerCent],
      ...(wf.inseratCent ? ([['Inserat', -wf.inseratCent]] as Array<[string, number]>) : []),
      ['Notar und Löschung', -wf.notarLoeschungCent],
      ['Restschuld der Bank', -wf.restschuldCent],
      ['Vorfälligkeitsentschädigung', -wf.vfeCent],
      ['Steuer auf den Gewinn', -wf.steuerCent],
    ];
    return (
      <div className="max-w-2xl">
        <Link
          to="/spiel/$spielId/bestand"
          params={{ spielId: SPIEL_ID } as never}
          className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Zurück zum Bestand
        </Link>
        <h1 className="mt-0 mb-1 text-3xl">Verkauft</h1>
        <p className="mt-0 mb-4 text-muted">
          Der Verkauf wurde im {monatLang(abschluss.monat)} vollzogen. Das Objekt gehört dir nicht mehr.
        </p>
        <table className="tabular w-full max-w-md border-collapse">
          <caption className="sr-only">Erlös des Verkaufs</caption>
          <tbody>
            {zeilen.map(([name, cent]) => (
              <tr key={name} className="border-b border-border">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  {name}
                </th>
                <td className="py-2 text-right">{euro(cent, true)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="py-2 pr-4 text-left">
                Netto auf deinem Konto
              </th>
              <td className="py-2 text-right font-medium">{euro(wf.nettoCent, true)}</td>
            </tr>
          </tbody>
        </table>
        {abschluss.restschuldBleibtCent ? (
          <p className="mt-3 max-w-prose text-critical">
            Der Erlös reichte nicht für die Restschuld. {euro(abschluss.restschuldBleibtCent, true)} bleiben
            bei der Bank offen.
          </p>
        ) : null}
        <p className="mt-4 max-w-prose">
          Die Steuer wird beim Vollzug als Schätzung gebucht und fließt in deine Steuererklärung ein.
        </p>
      </div>
    );
  }
  if (!a) {
    return (
      <div className="max-w-2xl">
        {zurueck}
        <h1 className="mt-0 text-3xl">Verkauf</h1>
        <p className="text-muted">Dieses Objekt gehört dir nicht mehr oder es gibt es nicht.</p>
      </div>
    );
  }

  const gewaehlt: KanalVorschau | undefined = a.vorschau.find((v) => v.kanal === kanal);
  const andere: KanalVorschau | undefined = a.vorschau.find((v) => v.kanal !== kanal);
  const ausfuehren = (daten: BefehlDaten) => {
    const r = fuehreAus(daten);
    if (!r.ok) {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    setFehler(null);
    setPruef(null);
  };
  const w = a.wert;
  const v = a.vorgang;

  return (
    <div className="max-w-4xl">
      {zurueck}
      <h1 className="mt-0 mb-1 text-3xl">Verkaufen</h1>
      {titel ? <p className="mt-0 mb-2 text-lg">{titel}</p> : null}
      <p className="mt-0 mb-5 max-w-prose text-muted">
        Hier siehst du, was dir nach einem Verkauf bleibt, bevor du etwas tust. Jede Zahl lässt sich
        aufklappen.
      </p>

      <section aria-labelledby="wert-titel" className="mb-8">
        <h2 id="wert-titel" className="mt-0 mb-1 text-xl">
          Was dein Objekt wert ist
        </h2>
        {w ? (
          <>
            <p className="tabular mt-0 mb-1 text-2xl">
              {euro(w.vonCent, true)} bis {euro(w.bisCent, true)}
              {w.methode === 'GUTACHTEN' ? null : (
                <span className="ml-2 text-base text-muted">geschätzt</span>
              )}
            </p>
            <p className="mt-0 mb-2 max-w-prose">
              {w.methode === 'GUTACHTEN'
                ? `Grundlage ist das Gutachten vom ${monatLang(w.stand)}, fortgeschrieben mit dem Preisindex der Region.`
                : 'Grundlage ist das, was du über das Objekt weißt. Was du nicht geprüft hast, geht als Durchschnitt ein, deshalb ist das Band breit.'}{' '}
              Die Mitte liegt bei {euro(w.mitteCent, true)}.{' '}
              <ErklaerLink was="Wert deines Objekts" onClick={() => setErklaerung(w.explain.schluessel)} />
            </p>
          </>
        ) : (
          <p className="mt-0 text-muted">Für dieses Objekt liegt noch keine Wertsicht vor.</p>
        )}
        <div className="mt-3">
          {a.gutachten.gueltig ? (
            <p className="m-0 max-w-prose">
              {a.gutachten.wertCent !== null
                ? `Dein Gutachten nennt ${euro(a.gutachten.wertCent, true)}. Ein Gutachten zeigt nur, was ein Gutachter sieht, und verändert den Wert nicht.`
                : `Dein Gutachten ist bestellt und liegt im ${monatLang(a.gutachten.fertig ?? stand.uhr.monat)} vor.`}
            </p>
          ) : (
            <>
              <button
                type="button"
                className={knopfUmriss}
                onClick={() => setPruef({ typ: 'gutachtenBeauftragen', objektId })}
              >
                Gutachten beauftragen für {euro(a.gutachten.honorarCent, true)}
              </button>
              <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
                Das Gutachten kostet Honorar, einen Monat und einen Aktionspunkt. Es macht das Band schmaler,
                den Wert ändert es nicht. Ein zweites Gutachten bringt erst nach einem Jahr etwas Neues.
              </p>
            </>
          )}
          {fehler && !pruef ? <p className="mt-2 mb-0 text-critical">{fehler}</p> : null}
        </div>
      </section>

      <section aria-labelledby="unterlagen-titel" className="mb-8">
        <h2 id="unterlagen-titel" className="mt-0 mb-1 text-xl">
          Unterlagen für Käufer
        </h2>
        <p className="m-0 max-w-prose text-muted">
          Grundriss, Miete, Kosten, Energieausweis und bekannte Mängel auf einem Blatt.{' '}
          <BroschuereLink objektId={objektId} />
        </p>
      </section>

      {v ? (
        <Verlauf stand={stand} a={a} onAktion={setPruef} />
      ) : (
        <section aria-labelledby="inserat-titel" className="mb-8">
          <h2 id="inserat-titel" className="mt-0 mb-1 text-xl">
            Was dir bleibt
          </h2>
          <p className="mt-0 mb-3 max-w-prose text-muted">
            Der Verkauf dauert meist {a.vermarktungMonate.von} bis {a.vermarktungMonate.bis} Monate. Ein hoher
            Preis schreckt Interessenten ab, ein niedriger bringt schneller Gebote.
          </p>
          <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="w-56">
              <Zahlenfeld
                label="Listenpreis"
                wert={eingabeEuro}
                onChange={setPreisText}
                einheit="€"
                min={1}
                max={PREIS_MAX}
                ganzzahl
              />
            </div>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1 text-sm font-medium">Vertriebsweg</legend>
              <div className="flex flex-wrap gap-2">
                {(['MAKLER', 'PRIVAT'] as const).map((k) => (
                  <label
                    key={k}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-bedien border px-3 ${
                      kanal === k ? 'border-primary bg-raised' : 'border-border-control bg-raised'
                    }`}
                  >
                    <input
                      type="radio"
                      name="kanal"
                      checked={kanal === k}
                      onChange={() => setKanal(k)}
                      className="accent-[var(--primary)]"
                    />
                    {KANAL_NAME[k]}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {gewaehlt && preisGueltig ? (
            <div aria-live="polite">
              <Wasserfall zeilen={gewaehlt.zeilen} beschreibung={gewaehlt.beschreibung} />
              <p className="mt-2 mb-1 max-w-prose">
                {gewaehlt.beschreibung}{' '}
                <ErklaerLink
                  was="Wie sich der Erlös zusammensetzt"
                  onClick={() => setErklaerung('verkauf.netto')}
                />
              </p>
              {andere ? (
                <p className="mt-0 mb-2 max-w-prose text-muted">
                  {andere.kanal === 'PRIVAT'
                    ? `Ohne Makler blieben dir ${euro(andere.nettoCent, true)}, du suchst dann selbst Käufer und zahlst ${euro(a.inseratKostenCent, true)} fürs Inserat. Interessenten kommen seltener.`
                    : `Mit Makler blieben dir ${euro(andere.nettoCent, true)}. Er bringt mehr Interessenten.`}
                </p>
              ) : null}
              <Steuerhinweis v={gewaehlt} />
              {a.wert && preisCent !== null && preisCent < a.wert.vonCent ? (
                <p className="mt-2 mb-0 max-w-prose text-warning">
                  Dein Preis liegt unter dem Wertband von {euro(a.wert.vonCent, true)} bis{' '}
                  {euro(a.wert.bisCent, true)}. Du verkaufst unter Wert.
                </p>
              ) : null}
              {gewaehlt.unterdeckungCent > 0 ? (
                <p className="mt-2 mb-0 max-w-prose text-critical">
                  Bei diesem Preis reicht der Erlös nicht für die Restschuld. Du müsstest{' '}
                  {euro(gewaehlt.unterdeckungCent, true)} aus eigener Tasche zahlen.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="m-0 text-muted">
              Gib einen gültigen Listenpreis ein, dann siehst du, was dir bleibt.
            </p>
          )}

          <div className="mt-4">
            <button
              type="button"
              className={knopfPrimaer}
              aria-disabled={!preisGueltig}
              onClick={() =>
                preisCent !== null &&
                setPruef({ typ: 'verkaufStarten', objektId, kanal, listenpreisCent: preisCent })
              }
            >
              {preisCent !== null ? `Objekt für ${euro(preisCent, true)} inserieren` : 'Objekt inserieren'}
            </button>
          </div>
        </section>
      )}

      {pruef ? (
        <Pruefschritt
          offen
          onSchliessen={() => {
            setPruef(null);
            setFehler(null);
          }}
          frage={pruefFrage(pruef)}
          zusammenfassung={pruefZusammenfassung(stand, pruef, gewaehlt, a)}
          offenePunkte={pruefPunkte(pruef)}
          aktionText={pruefAktion(pruef)}
          onBestaetigen={() => ausfuehren(pruef)}
          fehler={fehler}
        />
      ) : null}
      <ErklaerKarte
        kennzahlen={{
          ...(w ? { [w.explain.schluessel]: w.explain } : {}),
          ...(gewaehlt ? gewaehlt.kennzahlen : {}),
        }}
        start={erklaerung}
        onClose={() => setErklaerung(null)}
      />
    </div>
  );
}

function Steuerhinweis({ v }: { v: KanalVorschau }) {
  return (
    <>
      {v.freiAb !== null ? (
        <p className="mt-2 mb-0 max-w-prose font-medium">
          Nach den Spielregeln läuft die Frist noch. Ein Gewinn wäre ab {monatLang(v.freiAb)} steuerfrei.
        </p>
      ) : null}
      {v.steuerGrund === 'EIGENNUTZUNG' ? (
        <p className="mt-2 mb-0 max-w-prose text-muted">
          Du hast das Objekt selbst bewohnt, deshalb ist der Gewinn nach den Spielregeln auch innerhalb der
          Frist steuerfrei. Die Steuerfrage im Einzelfall klärt eine Steuerberatung.
        </p>
      ) : null}
      {v.steuerGrund === 'FREIGRENZE' ? (
        <p className="mt-2 mb-0 max-w-prose text-muted">
          Der Gewinn liegt unter der Freigrenze, deshalb fällt keine Steuer an. Liegt er auch nur knapp
          darüber, wird er voll besteuert.
        </p>
      ) : null}
      {v.gewerblicherHandel ? (
        <p className="mt-2 mb-0 max-w-prose text-critical">
          Du verkaufst oft in kurzer Zeit. Bei vielen Verkäufen kann gewerblicher Grundstückshandel relevant
          werden; die Schwelle ist eine Spielregel. Das ist ein Hinweis, keine Steuerberatung.
        </p>
      ) : null}
    </>
  );
}

function Verlauf({
  stand,
  a,
  onAktion,
}: {
  stand: Spielstand;
  a: NonNullable<ReturnType<typeof verkaufAnsicht>>;
  onAktion: (d: BefehlDaten) => void;
}) {
  const v = a.vorgang;
  const [neuerPreis, setNeuerPreis] = useState('');
  if (!v) return null;
  const offene: Kaufgebot[] = v.gebote
    .filter((g) => g.status === 'OFFEN')
    .sort((x, y) => y.preisCent - x.preisCent);
  const neuCent = centAusEingabe(neuerPreis);
  return (
    <section aria-labelledby="verlauf-titel" className="mb-8">
      <h2 id="verlauf-titel" className="mt-0 mb-1 text-xl">
        Dein Verkauf läuft
      </h2>
      <p className="mt-0 mb-2 max-w-prose">{a.vorgangText}</p>
      <dl className="m-0 mb-4 grid gap-y-1 sm:grid-cols-[14rem_minmax(0,1fr)]">
        <dt className="text-muted">Vertriebsweg</dt>
        <dd className="m-0">
          {v.kanal === 'MAKLER'
            ? KANAL_NAME.MAKLER
            : v.kanal === 'PRIVAT'
              ? KANAL_NAME.PRIVAT
              : 'Versteigerung'}
        </dd>
        <dt className="text-muted">Listenpreis</dt>
        <dd className="tabular m-0">{euro(v.listenpreisCent, true)}</dd>
        {v.angenommen ? (
          <>
            <dt className="text-muted">Angenommenes Gebot</dt>
            <dd className="tabular m-0">{euro(v.angenommen.preisCent, true)}</dd>
          </>
        ) : null}
        {v.beurkundet !== undefined ? (
          <>
            <dt className="text-muted">Beurkundung</dt>
            <dd className="m-0">{monatLang(v.beurkundet)}</dd>
          </>
        ) : null}
        {v.vollzugMonat !== undefined ? (
          <>
            <dt className="text-muted">Übergabe und Zahlung</dt>
            <dd className="m-0">{monatLang(v.vollzugMonat)}</dd>
          </>
        ) : null}
        {v.status === 'VORBEREITUNG' ? (
          <>
            <dt className="text-muted">Inserat ab</dt>
            <dd className="m-0">{monatLang(v.beginn)}</dd>
          </>
        ) : null}
      </dl>

      {v.status === 'VERMARKTUNG' ? (
        <>
          <h3 className="mt-0 mb-2 text-lg">Gebote</h3>
          {offene.length === 0 ? (
            <p className="mt-0 mb-3 text-muted">
              Noch kein Gebot. Interessenten melden sich im Laufe der Monate. Ein niedrigerer Listenpreis
              bringt schneller Gebote.
            </p>
          ) : (
            <ul className="m-0 mb-3 list-none p-0">
              {offene.map((g) => {
                const n = verkaufsVorschau(stand, v.objektId, g.preisCent, [v.kanal])[0]?.ergebnis.wasserfall
                  .nettoCent;
                return (
                  <li
                    key={g.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border-decor py-2"
                  >
                    <span className="tabular min-w-32">{euro(g.preisCent, true)}</span>
                    <span className="text-muted">
                      aus {monatLang(g.monat)}
                      {n !== undefined ? `, danach bleiben dir ${euro(n, true)}` : ''}
                    </span>
                    <button
                      type="button"
                      className={`${knopfPrimaer} ml-auto`}
                      onClick={() => onAktion({ typ: 'angebotAnnehmen', vorgangId: v.id, geboteId: g.id })}
                    >
                      Gebot über {euro(g.preisCent, true)} annehmen
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : null}

      {v.status === 'VORBEREITUNG' || v.status === 'VERMARKTUNG' ? (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="w-56">
            <Zahlenfeld
              label="Neuer Listenpreis"
              wert={neuerPreis}
              onChange={setNeuerPreis}
              einheit="€"
              min={1}
              max={PREIS_MAX}
              ganzzahl
            />
          </div>
          <button
            type="button"
            className={knopfUmriss}
            aria-disabled={neuCent === null}
            onClick={() =>
              neuCent !== null && onAktion({ typ: 'preisAendern', vorgangId: v.id, listenpreisCent: neuCent })
            }
          >
            Listenpreis ändern
          </button>
        </div>
      ) : null}

      {v.status !== 'BEURKUNDET' ? (
        <button
          type="button"
          className={knopfUmriss}
          onClick={() => onAktion({ typ: 'verkaufAbbrechen', vorgangId: v.id })}
        >
          Verkauf abbrechen
        </button>
      ) : (
        <p className="m-0 text-muted">
          Nach der Beurkundung beim Notar lässt sich der Verkauf nicht mehr abbrechen.
        </p>
      )}
    </section>
  );
}

function pruefFrage(d: BefehlDaten): string {
  switch (d.typ) {
    case 'gutachtenBeauftragen':
      return 'Gutachten beauftragen?';
    case 'verkaufStarten':
      return 'Objekt inserieren?';
    case 'angebotAnnehmen':
      return 'Gebot annehmen?';
    case 'preisAendern':
      return 'Listenpreis ändern?';
    case 'verkaufAbbrechen':
      return 'Verkauf abbrechen?';
    default:
      return 'Bestätigen?';
  }
}

function pruefAktion(d: BefehlDaten): string {
  switch (d.typ) {
    case 'gutachtenBeauftragen':
      return 'Gutachten beauftragen';
    case 'verkaufStarten':
      return `Für ${euro(d.listenpreisCent, true)} inserieren`;
    case 'angebotAnnehmen':
      return 'Gebot verbindlich annehmen';
    case 'preisAendern':
      return `Listenpreis auf ${euro(d.listenpreisCent, true)} setzen`;
    case 'verkaufAbbrechen':
      return 'Verkauf abbrechen';
    default:
      return 'Bestätigen';
  }
}

function pruefZusammenfassung(
  stand: Spielstand,
  d: BefehlDaten,
  vorschau: KanalVorschau | undefined,
  a: NonNullable<ReturnType<typeof verkaufAnsicht>>,
): string[] {
  switch (d.typ) {
    case 'gutachtenBeauftragen':
      return [
        `Honorar: ${euro(a.gutachten.honorarCent, true)}`,
        'Dauer: ein Monat',
        'Kostet einen Aktionspunkt',
      ];
    case 'verkaufStarten':
      return [
        `Listenpreis: ${euro(d.listenpreisCent, true)}`,
        `Vertriebsweg: ${KANAL_NAME[d.kanal as Kanal]}`,
        ...(vorschau ? [`Bei diesem Preis bleiben dir etwa ${euro(vorschau.nettoCent, true)}`] : []),
        ...(vorschau && vorschau.unterdeckungCent > 0
          ? [`Du müsstest ${euro(vorschau.unterdeckungCent, true)} aus eigener Tasche zuzahlen`]
          : []),
      ];
    case 'angebotAnnehmen': {
      const vg = stand.verkauf.vorgaenge[d.vorgangId];
      const g = vg?.gebote.find((x) => x.id === d.geboteId);
      const n = g && vg ? verkaufsVorschau(stand, vg.objektId, g.preisCent, [vg.kanal])[0] : undefined;
      return [
        ...(g ? [`Gebot: ${euro(g.preisCent, true)}`] : []),
        ...(g && a.wert
          ? [
              g.preisCent < a.wert.vonCent
                ? `Das liegt unter dem Wertband von ${euro(a.wert.vonCent, true)} bis ${euro(a.wert.bisCent, true)}`
                : g.preisCent > a.wert.bisCent
                  ? `Das liegt über dem Wertband von ${euro(a.wert.vonCent, true)} bis ${euro(a.wert.bisCent, true)}`
                  : `Das liegt im Wertband von ${euro(a.wert.vonCent, true)} bis ${euro(a.wert.bisCent, true)}`,
            ]
          : []),
        ...(n ? [`Danach bleiben dir etwa ${euro(n.ergebnis.wasserfall.nettoCent, true)}`] : []),
      ];
    }
    case 'preisAendern':
      return [`Neuer Listenpreis: ${euro(d.listenpreisCent, true)}`];
    case 'verkaufAbbrechen':
      return ['Das Objekt bleibt in deinem Bestand'];
    default:
      return [];
  }
}

function pruefPunkte(d: BefehlDaten): Array<{ text: string }> {
  switch (d.typ) {
    case 'verkaufStarten':
      return [
        { text: 'Der Verkauf dauert meist mehrere Monate. Bis zur Beurkundung kannst du abbrechen.' },
        { text: 'Gebote sind nicht verbindlich, bis du eines annimmst.' },
      ];
    case 'angebotAnnehmen':
      return [
        {
          text: 'Nach der Annahme folgen Beurkundung und Übergabe. Ein Käufer kann noch abspringen oder seine Finanzierung verlieren.',
        },
        { text: 'Diese Entscheidung lässt sich nicht rückgängig machen.' },
      ];
    case 'verkaufAbbrechen':
      return [{ text: 'Bereits gezahlte Inseratskosten bekommst du nicht zurück.' }];
    case 'gutachtenBeauftragen':
      return [
        {
          text: 'Das Gutachten macht das Wertband schmaler, den Wert ändert es nicht. Ein zweites bringt erst nach einem Jahr etwas Neues.',
        },
      ];
    default:
      return [];
  }
}
