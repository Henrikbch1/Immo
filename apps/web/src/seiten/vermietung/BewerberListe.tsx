import { type MonthIndex, plusMonate, type Spielstand } from '@immo/sim-core';
import { useState } from 'react';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { einheitName } from '../../spiel/namen.ts';
import { euro, FEHLER_TEXTE, monatKurz, monatLang } from '../../spiel/texte.ts';
import { type BewerberZeile, type PRUEFUNGEN, vertragsVorschlag } from './ansicht.ts';
import { BERUF_TEXT, HAUSHALT_BEWERBER_TEXT, PRUEFUNG_TEXT, RISIKO_TEXT } from './texte.ts';

const NBSP = ' ';

function pruefText(p: BewerberZeile['pruefungen'][number]): string {
  if (p.status === 'FERTIG') {
    if (p.art === 'GEHALT') return `geprüft: ${euro(p.wert ?? 0, true)} netto`;
    return (p.wert ?? 0) >= 9_000 ? 'geprüft, unauffällig' : 'geprüft, auffällig';
  }
  if (p.status === 'LAEUFT') return `läuft bis ${monatKurz((p.fertig ?? 0) as MonthIndex)}`;
  return 'nicht geprüft';
}

/** Bewerber als Tabelle (S-23): Angaben, Prüfstand je Prüfung und Risiko als Text. Auswahl über Entscheidungsdialog. */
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

  const pruefen = (b: BewerberZeile, art: (typeof PRUEFUNGEN)[number]) => {
    const r = fuehreAus({ typ: 'bewerberPruefen', bewerberId: b.id, pruefungen: [art] });
    if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
    setFehler(null);
    onFertig(
      `${PRUEFUNG_TEXT[art].titel} von Bewerber ${b.id} wird geprüft. Das Ergebnis liegt im nächsten Monat vor.`,
    );
  };

  return (
    <>
      {fehler ? (
        <p role="alert" className="mt-0 mb-3 border-l-3 border-critical bg-critical-tint p-3">
          {fehler}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left">
          <caption className="sr-only">Bewerber auf das Inserat mit Angaben, Prüfstand und Risiko</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Bewerber
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Angaben
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Prüfungen
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Risiko
              </th>
              <th scope="col" className="py-2 font-medium">
                Aktion
              </th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((b) => (
              <tr key={b.id} className="border-b border-border-decor align-top">
                <th scope="row" className="py-3 pr-4 font-[inherit]">
                  {b.id}
                  <span className="block text-sm text-muted">Einzug {monatKurz(b.einzug)}</span>
                </th>
                <td className="py-3 pr-4">
                  {HAUSHALT_BEWERBER_TEXT[b.haushalt]}, {BERUF_TEXT[b.beruf]}
                  <span className="tabular block text-sm text-muted">
                    gibt {euro(b.angabeEinkommenCent, true)} netto an, Miete ={' '}
                    {Math.round(b.mietbelastungBp / 100)}
                    {NBSP}Prozent
                  </span>
                </td>
                <td className="py-3 pr-4">
                  <ul className="m-0 list-none p-0">
                    {b.pruefungen.map((p) => (
                      <li key={p.art} className="mb-1">
                        <span className="font-medium">{PRUEFUNG_TEXT[p.art].titel}:</span> {pruefText(p)}
                        {p.status === 'OFFEN' ? (
                          <button
                            type="button"
                            onClick={() => pruefen(b, p.art)}
                            className="ml-2 min-h-8 rounded-bedien text-sm text-primary underline hover:no-underline"
                          >
                            {PRUEFUNG_TEXT[p.art].was}
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="py-3 pr-4">
                  <span className="font-medium">Risiko {RISIKO_TEXT[b.risiko.stufe]}</span>
                  <span className="block text-sm text-muted">{b.risiko.grund}</span>
                </td>
                <td className="py-3">
                  <button type="button" className={knopfUmriss} onClick={() => setWaehle(b)}>
                    Mieter wählen
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
    monatlich: `${euro(kaltmieteCent, true)} Kaltmiete plus ${euro(v.bkCent, true)} Betriebskosten, ab ${monatLang(beginn)}`,
    einmalkosten: `Kaution ${euro(v.kautionCent, true)}, du legst sie auf einem Treuhandkonto an`,
    risiko: `Risiko ${RISIKO_TEXT[b.risiko.stufe]}. ${b.risiko.grund} Das Ergebnis lässt sich nicht zurücknehmen.`,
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
