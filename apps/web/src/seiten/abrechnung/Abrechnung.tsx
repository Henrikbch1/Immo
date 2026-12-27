import { cents } from '@immo/sim-core';
import { gruppiereDeEingabe } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { knopfPrimaer, knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { einheitKurz, objektName } from '../../spiel/namen.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { type AbrechnungSicht, abrechnungsAnsicht } from './ansicht.ts';
import { EinheitenTabelle } from './EinheitenTabelle.tsx';
import { EntdeckteFehler, Positionen, WegAbrechnung } from './Pruefhinweise.tsx';
import { SaldoWasserfall } from './Wasserfall.tsx';

/** Abrechnungs-Seite (O-09 Phase C, S-21 Reiter Kosten): Betriebskostenabrechnung eines Jahres erstellen und versenden. */
export function Abrechnung() {
  const { objektId, jahr } = useParams({ strict: false }) as { objektId: string; jahr: string };
  const { stand, ladezustand } = useSpiel();
  const [meldung, setMeldung] = useState('');
  const j = Number(jahr);
  const a = stand && Number.isInteger(j) ? abrechnungsAnsicht(stand, objektId, j) : null;

  if (!stand || !a) {
    return (
      <div className="max-w-5xl">
        <h1 className="mt-0 text-3xl wrap-anywhere">Nebenkostenabrechnung</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Für dieses Jahr gibt es keine Abrechnung</p>
            <p className="mt-1 text-muted">
              Eine Abrechnung entsteht im Januar für das Vorjahr, sobald die Wohnung ein Jahr lang oder zum
              Teil vermietet war.
            </p>
            <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Bestand
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <ObjektLink objektId={a.objektId} className={textLinkZiel}>
          {objektName(stand, a.objektId)}
        </ObjektLink>
      </p>
      <h1 className="mt-0 mb-1 text-3xl wrap-anywhere">Nebenkostenabrechnung {a.jahr}</h1>
      <p className="mt-0 mb-2 max-w-prose text-lg">
        Du rechnest die <Begriff id="betriebskosten">Betriebskosten</Begriff> des Jahres mit deinem Mieter ab,
        verteilt nach dem <Begriff id="umlageschluessel">Umlageschlüssel</Begriff>. Er hat dafür
        Vorauszahlungen geleistet. Spielvereinfachung: Die Kosten kommen aus dem Hausgeld deiner Wohnung, die
        Regeln stammen aus § 2 BetrKV und § 556 BGB. Das ist keine Rechtsberatung.{' '}
        <Link to="/uebung/nebenkosten" className={textLink}>
          Schritt für Schritt üben
        </Link>
      </p>
      <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
        {meldung}
      </p>

      {a.abrechnungen.length > 0 ? (
        <>
          <h2 className="mt-4 mb-2 text-xl">Saldo je Einheit</h2>
          <EinheitenTabelle objektId={a.objektId} zeilen={a.abrechnungen} />
          {a.abrechnungen.map((x) => (
            <Einzel key={x.id} a={x} onFertig={setMeldung} />
          ))}
        </>
      ) : (
        <p className="max-w-prose">
          Für dieses Jahr gibt es keine Mietabrechnung, weil die Wohnung nicht vermietet war. Das Hausgeld
          hast du selbst getragen.
        </p>
      )}

      {a.weg ? <WegAbrechnung jahr={a.jahr} zeilen={a.weg} /> : null}
    </div>
  );
}

function Einzel({ a, onFertig }: { a: AbrechnungSicht; onFertig: (t: string) => void }) {
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  return (
    <section aria-labelledby={`abr-${a.id}`} className="mt-10">
      <h2 id={`abr-${a.id}`} className="mt-0 mb-1 text-xl">
        {einheitKurz(a.einheitId)}
      </h2>
      <p className="mt-0 mb-3 max-w-prose">
        {a.zeile.saldoText}. {a.mietmonate < 12 ? `Abgerechnet werden ${a.mietmonate} Mietmonate. ` : ''}
        {a.status === 'OFFEN'
          ? `Die Abrechnung muss deinem Mieter spätestens im ${monatLang(a.zeile.frist)} zugehen. Danach kannst du keine Nachzahlung mehr verlangen.`
          : ''}
        {a.zugangText ? ` ${a.zugangText}` : ''}{' '}
        <ErklaerLink
          was={`Saldo der Abrechnung, ${einheitKurz(a.einheitId)}`}
          onClick={() => setErklaerung('nka.saldo')}
        />
      </p>
      {a.status === 'FRIST_VERSTRICHEN' ? (
        <p className="mt-0 mb-3 max-w-prose">
          Die Frist ist verstrichen. Eine Nachzahlung ist ausgeschlossen, ein Guthaben des Mieters hast du
          erstattet.
        </p>
      ) : null}
      {a.kannErstellen ? <Erstellen a={a} onFertig={onFertig} /> : null}
      {a.kannVersenden ? <Versenden a={a} onFertig={onFertig} /> : null}
      {a.versandText ? <p className="mt-0 mb-3 max-w-prose">{a.versandText}</p> : null}
      <SaldoWasserfall a={a} />
      <Positionen a={a} />
      <EntdeckteFehler a={a} />
      {a.vorauszahlungVorschlagCent !== null ? <Vorauszahlung a={a} onFertig={onFertig} /> : null}
      <ErklaerKarte kennzahlen={a.kennzahlen} start={erklaerung} onClose={() => setErklaerung(null)} />
    </section>
  );
}

function Erstellen({ a, onFertig }: { a: AbrechnungSicht; onFertig: (t: string) => void }) {
  const fuehreAus = useBefehl();
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const erstelle = (modus: string) => {
    const r = fuehreAus({
      typ: 'nkaErstellen',
      abrechnungId: a.id,
      modus: modus === 'EINSZUEINS' ? 'EINSZUEINS' : 'PRUEFEN',
    });
    if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
    setFehler(null);
    setOffen(false);
    onFertig(
      `Abrechnung ${a.jahr} erstellt. Verschicke sie vor Ablauf der Frist im ${monatLang(a.zeile.frist)}.`,
    );
  };
  const optionen: DialogOption[] = [
    {
      id: 'PRUEFEN',
      titel: 'Posten prüfen und übersetzen',
      einmalkosten: 'keine',
      risiko: `Nicht umlagefähige Posten bleiben bei dir. Posten ohne Grundlage im Mietvertrag kannst du nicht umlegen. Voraussichtlich: ${a.zeile.saldoText}.`,
      zeit: 'Nach dem Versand kommt sie im Folgemonat beim Mieter an.',
      knopf: 'Geprüfte Abrechnung erstellen',
    },
    {
      id: 'EINSZUEINS',
      titel: 'Eins zu eins aus der WEG-Abrechnung übernehmen',
      einmalkosten: 'keine',
      risiko:
        'Du übernimmst auch Posten, die du nicht umlegen darfst, etwa Verwaltung und Rücklage. Dein Mieter kann das bemerken und zurückfordern.',
      zeit: 'Nach dem Versand kommt sie im Folgemonat beim Mieter an.',
      knopf: 'Abrechnung eins zu eins übernehmen',
    },
  ];
  return (
    <div className="mb-3">
      <button type="button" className={knopfPrimaer} onClick={() => setOffen(true)}>
        Abrechnung {a.jahr} erstellen
      </button>
      <Entscheidungsdialog
        offen={offen}
        onSchliessen={() => {
          setFehler(null);
          setOffen(false);
        }}
        titel={`Abrechnung ${a.jahr} erstellen`}
        kopf={`${einheitKurz(a.einheitId)}, Frist ${monatLang(a.zeile.frist)}`}
        kontext="Du entscheidest, wie du die Kosten der WEG-Abrechnung auf deinen Mieter überträgst."
        optionen={optionen}
        standardfolge="Ohne Abrechnung vor Ablauf der Frist kannst du keine Nachzahlung mehr verlangen. Ein Guthaben zahlst du trotzdem aus."
        onWaehlen={(id) => erstelle(id)}
        fehler={fehler}
      />
    </div>
  );
}

function Versenden({ a, onFertig }: { a: AbrechnungSicht; onFertig: (t: string) => void }) {
  const fuehreAus = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  return (
    <div className="mb-3">
      {a.versandSpaet ? (
        <p className="mt-0 mb-2 max-w-prose">
          Die Abrechnung käme nach der Frist an. Eine Nachzahlung kannst du dann nicht mehr verlangen.
        </p>
      ) : null}
      <button
        type="button"
        className={knopfPrimaer}
        onClick={() => {
          const r = fuehreAus({ typ: 'nkaVersenden', abrechnungId: a.id });
          if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
          setFehler(null);
          onFertig(
            `Versand vorgemerkt. Die Abrechnung ${a.jahr} geht zum Monatswechsel raus und kommt im Folgemonat beim Mieter an.`,
          );
        }}
      >
        Abrechnung {a.jahr} an den Mieter schicken
      </button>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0">
          {fehler}
        </p>
      ) : null}
    </div>
  );
}

/** Obergrenze der Vorauszahlung im Monat in Euro (Plausibilität des Feldes, keine Fachzahl). */
const VORAUSZAHLUNG_MAX_EURO = 10_000;

function Vorauszahlung({ a, onFertig }: { a: AbrechnungSicht; onFertig: (t: string) => void }) {
  const fuehreAus = useBefehl();
  const vorschlag = a.vorauszahlungVorschlagCent ?? 0;
  const [wert, setWert] = useState(() => gruppiereDeEingabe(String(Math.round(vorschlag / 100))));
  const [fehler, setFehler] = useState<string | null>(null);
  const euroWert = gueltig(wert, 0, VORAUSZAHLUNG_MAX_EURO, true);
  const betrag = euroWert !== null ? euroWert * 100 : null;
  return (
    <section aria-labelledby={`vz-${a.id}`} className="mt-8 max-w-prose">
      <h3 id={`vz-${a.id}`} className="mt-0 mb-1 text-lg">
        Vorauszahlung anpassen
      </h3>
      <p className="mt-0 mb-3 text-muted">
        Der Mieter zahlt jetzt {euro(a.vorauszahlungCent, true)} im Monat voraus. Nach einer Abrechnung darfst
        du die Vorauszahlung an die tatsächlichen Kosten anpassen (§ 560 Abs. 4 BGB). Sie gilt ab dem nächsten
        Monat.
      </p>
      <div className="max-w-sm">
        <Zahlenfeld
          label="Vorauszahlung im Monat"
          wert={wert}
          onChange={setWert}
          einheit="€"
          min={0}
          max={VORAUSZAHLUNG_MAX_EURO}
          ganzzahl
        />
      </div>
      <button
        type="button"
        className={`${knopfUmriss} mt-3`}
        aria-disabled={betrag === null}
        onClick={() => {
          if (betrag === null) return;
          const r = fuehreAus({ typ: 'vorauszahlungAnpassen', mvId: a.mvId, betragCent: cents(betrag) });
          if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
          setFehler(null);
          onFertig(`Vorauszahlung auf ${euro(betrag, true)} angepasst, gültig ab dem nächsten Monat.`);
        }}
      >
        {betrag !== null ? `Vorauszahlung auf ${euro(betrag, true)} anpassen` : 'Vorauszahlung anpassen'}
      </button>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0">
          {fehler}
        </p>
      ) : null}
    </section>
  );
}
