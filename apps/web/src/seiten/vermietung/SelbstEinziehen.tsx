import type { Spielstand } from '@immo/sim-core';
import { useState } from 'react';
import { Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, euroMitVorzeichen, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import type { VermietungAnsicht } from './ansicht.ts';
import { einzugVergleich, steuerfreiAb, zuhauseAnsicht } from './wohnen.ts';

function Zeile({ was, wert, dazu }: { was: string; wert: string; dazu: string }) {
  return (
    <div className="border-b border-border-decor py-2 mittel:grid mittel:grid-cols-[14rem_9rem_1fr] mittel:items-baseline mittel:gap-4">
      <dt>{was}</dt>
      <dd className="tabular m-0 font-medium mittel:text-right">{wert}</dd>
      <dd className="m-0 text-sm text-muted">{dazu}</dd>
    </div>
  );
}

/** Leere Wohnung: selbst einziehen statt vermieten (Z29 T4), mit dem Vergleich vor der Entscheidung. */
export function SelbstEinziehen({
  stand,
  a,
  onFertig,
}: {
  stand: Spielstand;
  a: VermietungAnsicht;
  onFertig: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const daten = { typ: 'selbstEinziehen' as const, einheitId: a.einheit.id };
  const vorschau = useVorschau(daten);
  const sperre = vorschau && !vorschau.ok ? vorschau.fehler[0]?.code : undefined;
  const v = einzugVergleich(stand, a);
  const objekt = stand.objekte[a.einheit.objektId];
  const frei = steuerfreiAb(stand.uhr.monat, objekt?.nlw ?? stand.uhr.monat);
  return (
    <section aria-labelledby="einzug-titel" className="mt-10">
      <h2 id="einzug-titel" className="mt-0 mb-1 text-xl">
        Oder selbst einziehen
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        {v.saldoCent >= 0
          ? 'Du sparst mehr Miete, als ein Mieter hier zahlen würde.'
          : 'Ein Mieter würde hier mehr zahlen, als du an eigener Miete sparst.'}{' '}
        Die Raten zahlst du in beiden Fällen.
      </p>
      <dl className="m-0 max-w-3xl border-t border-border-decor">
        <Zeile
          was="Deine Miete fällt weg"
          wert={`${euroMitVorzeichen(v.gespartCent, true)}`}
          dazu={`Im Monat, ab ${monatLang(v.gespartAb)}. Bis dahin läuft deine Kündigungsfrist und du zahlst beides.`}
        />
        <Zeile
          was="Miete, die dir entgeht"
          wert={euroMitVorzeichen(-v.entgangenCent, true)}
          dazu="Im Monat, die übliche Kaltmiete hier, geschätzt."
        />
        <Zeile
          was="Nebenkosten"
          wert={euroMitVorzeichen(-v.nebenkostenCent, true)}
          dazu="Im Monat. Diesen Teil des Hausgelds würde sonst der Mieter zahlen."
        />
        <Zeile was="Umzug" wert={euroMitVorzeichen(-v.umzugCent, true)} dazu="Einmal, geschätzt." />
        <Zeile
          was="Steuer"
          wert="ohne Vorteil"
          dazu="Solange du hier wohnst, senken Hausgeld, Zinsen, Reparaturen und Abschreibung deine Steuer nicht."
        />
        <Zeile
          was="Verkauf"
          wert="oft steuerfrei"
          dazu={`Wohnst du bis zum Verkauf hier, bleibt der Gewinn im Spiel ab ${monatLang(frei)} steuerfrei.`}
        />
      </dl>
      {sperre ? (
        <p className="mt-3 mb-0 max-w-prose">{FEHLER_TEXTE[sperre]}</p>
      ) : (
        <button type="button" className={`${knopfUmriss} mt-4`} onClick={() => setOffen(true)}>
          Selbst einziehen
        </button>
      )}
      <Entscheidungsdialog
        offen={offen}
        onSchliessen={() => {
          setFehler(null);
          setOffen(false);
        }}
        titel="Selbst einziehen"
        kopf={a.regionName}
        kontext="Du kündigst deine Mietwohnung und ziehst um. Du kannst jederzeit wieder ausziehen und dann vermieten."
        vorauswahl="EINZIEHEN"
        optionen={[
          {
            id: 'EINZIEHEN',
            titel: 'In die eigene Wohnung ziehen',
            einmalkosten: `${euro(v.umzugCent, true)} für den Umzug`,
            monatlich: `${euro(v.gespartCent, true)} weniger Miete ab ${monatLang(v.gespartAb)}`,
            risiko: 'Keine Mieteinnahmen, solange du hier wohnst.',
            vorschau,
            knopf: `Einziehen für ${euro(v.umzugCent, true)}`,
          },
        ]}
        standardfolge="Ohne Einzug bleibt die Wohnung leer, bis du sie vermietest."
        onWaehlen={() => {
          const r = fuehreAus(daten);
          if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
          setOffen(false);
          onFertig(`Du bist eingezogen. Deine alte Miete fällt ab ${monatLang(v.gespartAb)} weg.`);
        }}
        fehler={fehler}
      />
    </section>
  );
}

/** Du wohnst hier: was das heißt, und der Weg wieder heraus. */
export function DeinZuhause({
  stand,
  a,
  onFertig,
}: {
  stand: Spielstand;
  a: VermietungAnsicht;
  onFertig: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const daten = { typ: 'ausziehen' as const, einheitId: a.einheit.id };
  const vorschau = useVorschau(daten);
  const sperre = vorschau && !vorschau.ok ? vorschau.fehler[0]?.code : undefined;
  const z = zuhauseAnsicht(stand, a.einheit);
  if (!z) return null;
  const umzugCent = einzugVergleich(stand, a).umzugCent;
  const jetztFrei = stand.uhr.monat >= z.steuerfreiAb;
  return (
    <section aria-labelledby="zuhause-titel" className="mt-6">
      <h2 id="zuhause-titel" className="mt-0 mb-1 text-xl">
        Du wohnst hier seit {monatLang(z.seit)}
      </h2>
      <p className="mt-0 mb-2 max-w-prose">
        {z.doppeltBis !== null
          ? `Deine alte Mietwohnung zahlst du noch bis ${monatLang(z.doppeltBis)}. Danach sparst du ${euro(z.gespartCent, true)} im Monat.`
          : `Du sparst ${euro(z.gespartCent, true)} Miete im Monat. In der Lebenshaltung ist das schon abgezogen.`}
      </p>
      <p className="mt-0 mb-2 max-w-prose">
        Hausgeld, Zinsen, Reparaturen und Abschreibung senken deine Steuer nicht, solange du hier wohnst.
      </p>
      <p className="mt-0 mb-4 max-w-prose">
        {jetztFrei
          ? 'Verkaufst du jetzt, bleibt der Gewinn im Spiel steuerfrei.'
          : `Wohnst du bis zum Verkauf hier, bleibt der Gewinn im Spiel ab ${monatLang(z.steuerfreiAb)} steuerfrei.`}
      </p>
      {sperre ? <p className="mt-0 mb-3 max-w-prose">{FEHLER_TEXTE[sperre]}</p> : null}
      <button
        type="button"
        className={knopfUmriss}
        aria-disabled={sperre ? true : undefined}
        onClick={() => {
          if (!sperre) setOffen(true);
        }}
      >
        Ausziehen
      </button>
      <Entscheidungsdialog
        offen={offen}
        onSchliessen={() => {
          setFehler(null);
          setOffen(false);
        }}
        titel="Ausziehen"
        kopf={a.regionName}
        kontext="Du ziehst wieder zur Miete. Die Wohnung steht danach leer, und du kannst sie vermieten oder verkaufen."
        vorauswahl="AUSZIEHEN"
        optionen={[
          {
            id: 'AUSZIEHEN',
            titel: 'Wieder zur Miete wohnen',
            einmalkosten: `${euro(umzugCent, true)} für den Umzug`,
            monatlich: `${euro(z.gespartCent, true)} Miete für deine neue Wohnung, ab sofort`,
            risiko: 'Verkaufst du erst nach dem Auszug, kann auf den Gewinn Steuer anfallen.',
            vorschau,
            knopf: `Ausziehen für ${euro(umzugCent, true)}`,
          },
        ]}
        standardfolge="Ohne Auszug bleibst du hier wohnen."
        onWaehlen={() => {
          const r = fuehreAus(daten);
          if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
          setOffen(false);
          onFertig('Du bist ausgezogen. Die Wohnung ist leer, du kannst sie jetzt vermieten.');
        }}
        fehler={fehler}
      />
    </section>
  );
}
