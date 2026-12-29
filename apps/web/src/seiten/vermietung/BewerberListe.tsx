import { type BewerberPruefung, type MonthIndex, plusMonate, type Spielstand } from '@immo/sim-core';
import { useState } from 'react';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { einheitName } from '../../spiel/namen.ts';
import { euro, FEHLER_TEXTE, monatKurz, monatLang } from '../../spiel/texte.ts';
import { type BewerberZeile, offenePruefungen, vertragsVorschlag } from './ansicht.ts';
import { BERUF_TEXT, HAUSHALT_BEWERBER_TEXT, mietartText, PRUEFUNG_TEXT } from './texte.ts';

const NBSP = ' ';

function pruefText(p: BewerberZeile['pruefungen'][number]): string {
  if (p.status === 'FERTIG') {
    if (p.art === 'GEHALT') return `geprüft: ${euro(p.wert ?? 0, true)} netto`;
    return (p.wert ?? 0) >= 9_000 ? 'geprüft, unauffällig' : 'geprüft, auffällig';
  }
  if (p.status === 'LAEUFT') return `läuft bis ${monatKurz((p.fertig ?? 0) as MonthIndex)}`;
  return 'nicht geprüft';
}

/** Bewerber als Mappen (S-23): Angaben, Prüfstand je Prüfung und Risiko als Text. Auswahl über Entscheidungsdialog. */
export function BewerberListe({
  stand,
  einheitId,
  kaltmieteCent,
  zeilen,
  onFertig,
}: {
  stand: Spielstand;
  einheitId: string;
  kaltmieteCent: number;
  zeilen: BewerberZeile[];
  onFertig: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [waehle, setWaehle] = useState<BewerberZeile | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  if (zeilen.length === 0) {
    return (
      <p className="m-0 max-w-prose text-muted">
        Noch hat sich niemand beworben. Bewerber kommen jeden Monat, solange das Inserat läuft.
      </p>
    );
  }

  const pruefen = (b: BewerberZeile, arten: BewerberPruefung[]) => {
    const r = fuehreAus({ typ: 'bewerberPruefen', bewerberId: b.id, pruefungen: arten });
    if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
    setFehler(null);
    const was = arten.map((art) => PRUEFUNG_TEXT[art].titel);
    onFertig(
      was.length === 1
        ? `${was[0]} von Bewerber ${b.id} wird geprüft. Das Ergebnis liegt im nächsten Monat vor.`
        : `Alle Unterlagen von Bewerber ${b.id} werden geprüft. Die Ergebnisse kommen in den nächsten Monaten.`,
    );
  };

  return (
    <>
      {fehler ? (
        <p role="alert" className="mt-0 mb-3 border-l-3 border-critical bg-critical-tint p-3">
          {fehler}
        </p>
      ) : null}
      <p className="mt-0 mb-3 max-w-prose text-sm text-muted">
        Das kleinste Risiko steht oben. Je mehr du prüfst, desto sicherer ist die Einschätzung.
      </p>
      <ul aria-label="Bewerber auf das Inserat" className="m-0 grid list-none gap-4 p-0 mittel:grid-cols-2">
        {zeilen.map((b) => (
          <Mappe key={b.id} b={b} pruefen={pruefen} waehlen={() => setWaehle(b)} />
        ))}
      </ul>
      {waehle ? (
        <VertragDialog
          stand={stand}
          einheitId={einheitId}
          kaltmieteCent={kaltmieteCent}
          b={waehle}
          onSchliessen={() => setWaehle(null)}
          onFertig={(t) => {
            setWaehle(null);
            onFertig(t);
          }}
        />
      ) : null}
    </>
  );
}

/** Eine Bewerbung als Blatt: wer, was die Miete vom Netto nimmt, was geprüft ist, und die Einschätzung. */
function Mappe({
  b,
  pruefen,
  waehlen,
}: {
  b: BewerberZeile;
  pruefen: (b: BewerberZeile, arten: BewerberPruefung[]) => void;
  waehlen: () => void;
}) {
  const offen = offenePruefungen(b);
  const prozent = Math.round(b.mietbelastungBp / 100);
  return (
    <li className="flex flex-col rounded-blatt border border-border-control bg-raised p-4 shadow-kante">
      <h3 className="m-0 text-lg">
        {HAUSHALT_BEWERBER_TEXT[b.haushalt]}, {BERUF_TEXT[b.beruf]}
      </h3>
      <p className="m-0 text-sm text-muted">
        Bewerber {b.id}, Einzug ab {monatKurz(b.einzug)}
      </p>
      <p className="mt-3 mb-1 flex flex-wrap justify-between gap-x-3">
        <span>
          {euro(b.angabeEinkommenCent, true)} netto <span className="text-muted">laut Selbstauskunft</span>
        </span>
        <span className="tabular">
          Miete {prozent}
          {NBSP}%
        </span>
      </p>
      <div aria-hidden className="h-2 overflow-hidden rounded-bedien bg-primary-tint">
        <div className="h-full bg-primary" style={{ width: `${Math.min(100, prozent)}%` }} />
      </div>
      <ul className="mt-3 mb-0 list-none p-0">
        {b.pruefungen.map((p) => (
          <li
            key={p.art}
            className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-border-decor py-1"
          >
            <span>
              <span className="font-medium">{PRUEFUNG_TEXT[p.art].titel}:</span> {pruefText(p)}
            </span>
            {p.status === 'OFFEN' ? (
              <button
                type="button"
                aria-label={`${PRUEFUNG_TEXT[p.art].was}, Bewerber ${b.id}`}
                onClick={() => pruefen(b, [p.art])}
                className="min-h-8 rounded-bedien text-sm text-primary underline hover:no-underline"
              >
                Prüfen
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-3 mb-4">
        <span className="font-medium">Risiko:</span> {b.risiko.grund}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <button
          type="button"
          className={knopfUmriss}
          aria-label={`Mieter wählen, Bewerber ${b.id}`}
          onClick={waehlen}
        >
          Mieter wählen
        </button>
        {offen.arten.length > 1 ? (
          <button
            type="button"
            className={knopfUmriss}
            aria-label={`Alles prüfen, Bewerber ${b.id}`}
            onClick={() => pruefen(b, offen.arten)}
          >
            Alles prüfen{offen.kostenCent > 0 ? ` für ${euro(offen.kostenCent, true)}` : ''}
          </button>
        ) : null}
      </div>
    </li>
  );
}

function VertragDialog({
  stand,
  einheitId,
  kaltmieteCent,
  b,
  onSchliessen,
  onFertig,
}: {
  stand: Spielstand;
  einheitId: string;
  kaltmieteCent: number;
  b: BewerberZeile;
  onSchliessen: () => void;
  onFertig: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const v = vertragsVorschlag(stand, einheitId, kaltmieteCent);
  const mietart = stand.einheiten[einheitId]?.inserat?.mietart;
  const beginn = Math.max(b.einzug, plusMonate(stand.uhr.monat, 1)) as MonthIndex;
  const daten = {
    typ: 'mietvertragSchliessen' as const,
    einheitId,
    bewerberId: b.id,
    kaltmieteCent,
    bkVorauszahlungCent: v.bkCent,
    kautionCent: v.kautionCent,
    beginn,
  };
  const vorschau = useVorschau(daten);
  const gesperrt =
    vorschau && !vorschau.ok ? FEHLER_TEXTE[vorschau.fehler[0]?.code ?? 'MIETE_UEBER_GRENZE'] : null;
  const option: DialogOption = {
    id: 'VERTRAG',
    titel: `Mietvertrag mit Bewerber ${b.id}`,
    monatlich: `${euro(kaltmieteCent, true)} Kaltmiete plus ${euro(v.bkCent, true)} Betriebskosten, ab ${monatLang(beginn)}.${mietart ? ` ${mietartText(mietart)}` : ''}`,
    einmalkosten: `Kaution ${euro(v.kautionCent, true)}, du legst sie auf einem Treuhandkonto an`,
    risiko: `${b.risiko.grund} Das Ergebnis lässt sich nicht zurücknehmen.`,
    zeit: `Der Mietvertrag beginnt im ${monatLang(beginn)}.`,
    vorschau,
    knopf: `Mietvertrag mit Bewerber ${b.id} schließen: ${euro(kaltmieteCent, true)} kalt, Beginn ${monatKurz(beginn)}`,
    gesperrt,
  };
  return (
    <Entscheidungsdialog
      offen
      onSchliessen={onSchliessen}
      titel="Mieter wählen"
      kopf={einheitName(stand, einheitId)}
      kontext="Mit dem Vertrag endet das Inserat, die anderen Bewerber erhalten eine Absage."
      optionen={[option]}
      vorauswahl="VERTRAG"
      standardfolge="Ohne Entscheidung läuft das Inserat weiter und es melden sich weitere Bewerber."
      onWaehlen={() => {
        const r = fuehreAus(daten);
        if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
        onFertig(`Mietvertrag mit Bewerber ${b.id} geschlossen, Beginn ${monatLang(beginn)}.`);
      }}
      fehler={fehler}
    />
  );
}
