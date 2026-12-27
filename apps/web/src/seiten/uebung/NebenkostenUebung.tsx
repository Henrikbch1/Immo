import { LEKTION_TITEL } from '@immo/content';
import { startMonat } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl, parseDeZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { neuerSeed } from '../../spiel/store.ts';
import { euro } from '../../spiel/texte.ts';
import { nebenkostenUebung } from '../../uebung/fortschritt.ts';
import { KOSTENART_TEXT } from '../abrechnung/texte.ts';
import { Auswahl } from '../lektion/Schritte.tsx';
import { abrechnungsStand, briefAusFall, grundText } from './ansicht.ts';
import { AbrechnungsBrief } from './Brief.tsx';
import { type NkErgebnis, type NkFall, nkErgebnis, nkFall } from './nebenkostenFall.ts';
import { LektionLink, UebungsRahmen } from './UebungsRahmen.tsx';

const SCHRITTE = [
  'Hausgeld sortieren',
  'Anteil rechnen',
  'Heizkosten bereinigen',
  'Saldo ziehen',
  'Frist',
] as const;
/** So weit darf eine Eingabe neben dem Ergebnis liegen: Wer auf ganze Euro rundet, liegt richtig. */
const TOLERANZ_CENT = 100;

type Schrittprops = { f: NkFall; e: NkErgebnis; onGeloest: (richtig: boolean) => void };

/** Eine Unterlage auf dem Tisch: Absender und Betreff, darunter der Inhalt. */
function Unterlage({ von, betreff, children }: { von: string; betreff: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="mb-5 max-w-2xl rounded-blatt border border-border-control bg-raised p-4 shadow-kante"
    >
      <p className="m-0 text-sm text-muted">{von}</p>
      <h3 id={id} className="mt-0 mb-3 text-lg">
        {betreff}
      </h3>
      {children}
    </section>
  );
}

function Angaben({ zeilen }: { zeilen: readonly (readonly [string, string])[] }) {
  return (
    <dl className="m-0">
      {zeilen.map(([name, wert]) => (
        <div
          key={name}
          className="flex justify-between gap-4 border-b border-border-decor py-1.5 last:border-b-0"
        >
          <dt>{name}</dt>
          <dd className="tabular m-0 shrink-0 text-right">{wert}</dd>
        </div>
      ))}
    </dl>
  );
}

function Urteil({ richtig, children }: { richtig: boolean; children: ReactNode }) {
  return (
    <div role="status" className="mt-3 max-w-prose border-l-4 border-l-primary pl-3">
      <p className="m-0 font-medium">{richtig ? 'Richtig.' : 'Nicht ganz.'}</p>
      <p className="mt-1 mb-0">{children}</p>
    </div>
  );
}

function Sortieren({ f, onGeloest }: Schrittprops) {
  const [an, setAn] = useState<ReadonlySet<string>>(new Set());
  const [geprueft, setGeprueft] = useState(false);
  const falsch = f.zeilen.filter((z) => an.has(z.art) !== z.ergebnis.umlagefaehig).length;
  return (
    <>
      <Unterlage von="Hausverwaltung" betreff={`Hausgeldabrechnung ${f.jahr}, ${f.strasse}`}>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-2 p-0 font-medium">Hake an, was du auf den Mieter umlegen darfst.</legend>
          <ul className="m-0 list-none p-0">
            {f.zeilen.map((z) => {
              const stimmt = an.has(z.art) === z.ergebnis.umlagefaehig;
              return (
                <li key={z.art} className="border-b border-border-decor last:border-b-0">
                  <label className="grid min-h-11 cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-3 py-1">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={an.has(z.art)}
                      disabled={geprueft}
                      onChange={(x) => {
                        const neu = new Set(an);
                        if (x.target.checked) neu.add(z.art);
                        else neu.delete(z.art);
                        setAn(neu);
                      }}
                    />
                    <span>{KOSTENART_TEXT[z.art]}</span>
                    <span className="tabular">{euro(z.hausCent, true)}</span>
                  </label>
                  {geprueft ? (
                    <p className={`mt-0 mb-2 pl-8 text-sm ${stimmt ? 'text-muted' : ''}`}>
                      <span className="font-medium">{stimmt ? 'Stimmt.' : 'Stimmt nicht.'}</span>{' '}
                      {grundText(z.art, z.ergebnis.umlagefaehig)}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </fieldset>
      </Unterlage>
      {geprueft ? (
        <Urteil richtig={falsch === 0}>
          {falsch === 0
            ? 'Alle Positionen sind richtig sortiert.'
            : `${falsch === 1 ? 'Eine Position war' : `${falsch} Positionen waren`} falsch sortiert.`}{' '}
          Wer die Hausgeldabrechnung eins zu eins weitergibt, legt Kosten um, die beim Eigentümer bleiben.
        </Urteil>
      ) : (
        <button
          type="button"
          className={knopfPrimaer}
          aria-disabled={an.size === 0}
          onClick={() => {
            if (an.size === 0) return;
            setGeprueft(true);
            onGeloest(falsch === 0);
          }}
        >
          Auswahl prüfen
        </button>
      )}
    </>
  );
}

/** Eine Zahl ausrechnen: Eingabe in Euro, danach der Rechenweg. */
function Rechnen({
  frage,
  loesungCent,
  weg,
  onGeloest,
  hilfe,
}: {
  frage: string;
  loesungCent: number;
  weg: ReactNode;
  hilfe: string;
  onGeloest: (richtig: boolean) => void;
}) {
  const [wert, setWert] = useState('');
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  const zahl = parseDeZahl(wert);
  return (
    <form
      onSubmit={(x) => {
        x.preventDefault();
        if (zahl === null || ergebnis !== null) return;
        const richtig = Math.abs(zahl * 100 - loesungCent) <= TOLERANZ_CENT;
        setErgebnis(richtig);
        onGeloest(richtig);
      }}
    >
      <p className="mt-0 mb-2 max-w-prose font-medium">{frage}</p>
      <div className="max-w-xs">
        <Zahlenfeld
          label="Dein Ergebnis"
          wert={wert}
          onChange={setWert}
          einheit="€"
          min={0}
          max={100_000}
          hinweis={hilfe}
        />
      </div>
      {ergebnis === null ? (
        <button type="submit" className={`${knopfPrimaer} mt-2`} aria-disabled={zahl === null}>
          Ergebnis prüfen
        </button>
      ) : (
        <Urteil richtig={ergebnis}>{weg}</Urteil>
      )}
    </form>
  );
}

function Anteil({ f, onGeloest }: Schrittprops) {
  const z = f.zeilen.find((x) => x.ergebnis.umlagefaehig) as NkFall['zeilen'][number];
  const [wohnung, haus] = [formatZahl(f.flaecheM2x100 / 100, 0), formatZahl(f.hausM2x100 / 100, 0)];
  return (
    <>
      <Unterlage von="Mietvertrag" betreff={`${f.mieter}, ${f.strasse}`}>
        <Angaben
          zeilen={[
            ['Wohnfläche der Wohnung', `${wohnung}\u00a0m²`],
            ['Wohnfläche des Hauses', `${haus}\u00a0m²`],
            ['Verteilung der Betriebskosten', 'nach Wohnfläche'],
            ['Vorauszahlung', `${euro(f.vorauszahlungMonatCent, true)} im Monat`],
          ]}
        />
      </Unterlage>
      <Rechnen
        frage={`${KOSTENART_TEXT[z.art]} kostet das ganze Haus ${euro(z.hausCent, true)}. Wie viel davon trägt dein Mieter?`}
        loesungCent={z.anteilCent}
        hilfe="Auf ganze Euro gerundet genügt."
        onGeloest={onGeloest}
        weg={
          <>
            {euro(z.hausCent, true)} × {wohnung} ÷ {haus} = {euro(z.anteilCent)}. Genauso rechnest du die
            anderen Positionen. Das übernimmt die Übung für dich.
          </>
        }
      />
    </>
  );
}

function Heizkosten({ f, e, onGeloest }: Schrittprops) {
  const h = f.heizung;
  return (
    <>
      <Unterlage von="Messdienst" betreff={`Einzelabrechnung Heizung und Warmwasser ${f.jahr}`}>
        <Angaben
          zeilen={[
            ['Kosten deiner Wohnung', euro(h.gesamtCent)],
            ['davon CO₂-Kosten', euro(h.co2Cent)],
            ['Stufe des Hauses', `${h.stufe} von 10`],
            ['Anteil des Vermieters an den CO₂-Kosten', formatProzentAusBp(h.vermieterBp, 0)],
          ]}
        />
      </Unterlage>
      <Rechnen
        frage="Welchen Betrag darfst du für Heizung und Warmwasser umlegen?"
        loesungCent={e.heizungMieterCent}
        hilfe="Dein Anteil an den CO₂-Kosten bleibt bei dir."
        onGeloest={onGeloest}
        weg={
          <>
            Dein Anteil: {formatProzentAusBp(h.vermieterBp, 0)} von {euro(h.co2Cent)} sind{' '}
            {euro(h.vermieterCent)}. Umlegen darfst du {euro(h.gesamtCent)} − {euro(h.vermieterCent)} ={' '}
            {euro(e.heizungMieterCent)}. Weist du den Anteil nicht aus, darf der Mieter die Heizkosten um
            3&nbsp;% kürzen.
          </>
        }
      />
    </>
  );
}

function Saldo({ f, e, onGeloest }: Schrittprops) {
  const nach = e.saldoCent >= 0;
  return (
    <>
      <Unterlage von="Stadt" betreff={`Grundsteuerbescheid ${f.jahr}`}>
        <Angaben zeilen={[['Grundsteuer für deine Wohnung', euro(f.grundsteuerCent)]]} />
        <p className="mt-2 mb-0 text-sm text-muted">
          Der Bescheid geht an dich, nicht an die Hausverwaltung. Deshalb fehlt die Grundsteuer in der
          Hausgeldabrechnung und wird leicht vergessen.
        </p>
      </Unterlage>
      <Unterlage von="Deine Notizen" betreff="Was du schon hast">
        <Angaben
          zeilen={[
            ['Umlagefähig aus dem Hausgeld, Anteil der Wohnung', euro(e.umlageCent)],
            ['Heizung und Warmwasser ohne deinen CO₂-Anteil', euro(e.heizungMieterCent)],
            ['Vorauszahlung', `12 × ${euro(f.vorauszahlungMonatCent, true)}`],
          ]}
        />
      </Unterlage>
      <Rechnen
        frage="Wie hoch ist der Unterschied zwischen den Kosten und den Vorauszahlungen?"
        loesungCent={Math.abs(e.saldoCent)}
        hilfe="Ohne Vorzeichen."
        onGeloest={onGeloest}
        weg={
          <>
            Kosten {euro(e.umlageCent)} + {euro(f.grundsteuerCent)} + {euro(e.heizungMieterCent)} ={' '}
            {euro(e.kostenCent)}. Vorausgezahlt sind {euro(e.vorausCent)}.{' '}
            {nach ? 'Der Mieter zahlt' : 'Der Mieter bekommt'} {euro(Math.abs(e.saldoCent))}{' '}
            {nach ? 'nach' : 'zurück'}.
          </>
        }
      />
    </>
  );
}

function Frist({ f, onGeloest }: Schrittprops) {
  const [wahl, setWahl] = useState<number | null>(null);
  return (
    <Auswahl
      frage={`Bis wann muss die Abrechnung für ${f.jahr} beim Mieter sein, damit du eine Nachzahlung verlangen kannst?`}
      antworten={[`31. März ${f.jahr + 1}`, `31. Dezember ${f.jahr + 1}`, `31. Dezember ${f.jahr + 2}`]}
      richtig={1}
      erklaerung={`Zwölf Monate nach Ende des Zeitraums muss sie angekommen sein, nicht nur abgeschickt. Danach ist eine Nachzahlung ausgeschlossen, ein Guthaben steht dem Mieter trotzdem zu. Dass die Hausverwaltung spät abrechnet, hilft dir nicht.`}
      wahl={wahl}
      setWahl={setWahl}
      onBeantwortet={onGeloest}
    />
  );
}

const SCHRITT = [Sortieren, Anteil, Heizkosten, Saldo, Frist] as const;

/** Übung „Nebenkostenabrechnung“ (13 §4 Paket 6): aus vier Unterlagen in fünf Schritten zum fertigen Schreiben. */
export function NebenkostenUebung() {
  useSeitentitel('Nebenkosten abrechnen, Übung');
  const [seed] = useState(neuerSeed);
  const [runde, setRunde] = useState(1);
  const [schritt, setSchritt] = useState(0);
  const [antworten, setAntworten] = useState<readonly boolean[]>([]);
  const { letzte } = nebenkostenUebung.speicher.use();
  const heute = useSpiel().stand?.uhr.monat ?? startMonat();
  const f = useMemo(() => nkFall(seed, runde, heute), [seed, runde, heute]);
  const e = useMemo(() => nkErgebnis(f), [f]);
  const titel = useRef<HTMLHeadingElement>(null);
  const bewegt = useRef(false);
  useEffect(() => {
    if (bewegt.current) titel.current?.focus();
    bewegt.current = schritt >= 0;
  }, [schritt, runde]);

  const fertig = schritt >= SCHRITT.length;
  const Aktuell = SCHRITT[schritt];
  const richtig = antworten.filter(Boolean).length;
  return (
    <UebungsRahmen
      titel="Nebenkosten abrechnen"
      text={
        <>
          Auf dem Tisch liegen Hausgeldabrechnung, Mietvertrag, Messdienst und Grundsteuerbescheid. Daraus
          machst du die Abrechnung für deinen Mieter. Die Regeln stehen in der Lektion{' '}
          <LektionLink id="l38" titel={LEKTION_TITEL.l38 as string} />.
        </>
      }
      stand={abrechnungsStand(letzte)}
      fuss="Haus, Mieter und Beträge sind erfunden. Vereinfacht: Wasser und Müll verteilt die Übung nach Wohnfläche; mit eigenen Zählern gilt der Verbrauch. Keine Rechtsberatung."
    >
      <section aria-labelledby="nk-titel" className="mt-4 border-t border-border-decor pt-4">
        <h2 id="nk-titel" ref={titel} tabIndex={-1} className="mt-0 mb-3 text-xl">
          {fertig ? 'Deine Abrechnung' : `Schritt ${schritt + 1} von ${SCHRITT.length}: ${SCHRITTE[schritt]}`}
        </h2>
        {Aktuell ? (
          <>
            <Aktuell
              key={`${runde}-${schritt}`}
              f={f}
              e={e}
              onGeloest={(r) => {
                const neu = [...antworten, r];
                setAntworten(neu);
                if (neu.length === SCHRITT.length) nebenkostenUebung.melde(neu.every(Boolean));
              }}
            />
            {antworten.length > schritt ? (
              <button
                type="button"
                className={`${knopfPrimaer} mt-4`}
                onClick={() => setSchritt(schritt + 1)}
              >
                {schritt + 1 < SCHRITT.length ? 'Weiter' : 'Abrechnung ansehen'}
              </button>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-0 mb-4 max-w-prose">
              {richtig} von {SCHRITT.length} Schritten waren auf Anhieb richtig. So sieht das fertige
              Schreiben aus. Gesamtkosten, Schlüssel, Anteil und Vorauszahlungen müssen immer darin stehen,
              sonst ist die Abrechnung unwirksam.
            </p>
            <AbrechnungsBrief d={briefAusFall(f, e)} />
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                className={knopfPrimaer}
                onClick={() => {
                  setAntworten([]);
                  setSchritt(0);
                  setRunde((n) => n + 1);
                }}
              >
                Nächster Fall
              </button>
              <Link to="/rechner/nebenkosten" className={knopfUmriss}>
                Mit eigenen Zahlen rechnen
              </Link>
            </div>
          </>
        )}
      </section>
    </UebungsRahmen>
  );
}
