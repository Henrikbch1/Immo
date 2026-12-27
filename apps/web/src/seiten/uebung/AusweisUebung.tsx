import { LEKTION_TITEL } from '@immo/content';
import {
  AUSWEIS_BEFUNDE,
  type AusweisAufgabe,
  type AusweisBefund,
  ausweisAufgabe,
  energieklasse,
  startMonat,
} from '@immo/sim-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AusweisBlatt } from '../../komponenten/energie/Ausweis.tsx';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { neuerSeed } from '../../spiel/store.ts';
import { monatLang } from '../../spiel/texte.ts';
import { ausweisUebung } from '../../uebung/fortschritt.ts';
import { Auswahl } from '../lektion/Schritte.tsx';
import { uebungStand } from './ansicht.ts';
import { LektionLink, UebungsRahmen } from './UebungsRahmen.tsx';

const ANTWORT: Readonly<Record<AusweisBefund, string>> = {
  IN_ORDNUNG: 'Ja, er ist in Ordnung',
  ABGELAUFEN: 'Nein, er ist abgelaufen',
  KLASSE_FALSCH: 'Nein, Klasse und Kennwert passen nicht zusammen',
  TRAEGER_FEHLT: 'Nein, der Energieträger fehlt',
};

export function erklaerungAusweis({ ausweis: a, richtig }: AusweisAufgabe): string {
  switch (richtig) {
    case 'IN_ORDNUNG':
      return `Er gilt noch bis ${monatLang(a.gueltigBis)}, ${a.kennwert} kWh sind Klasse ${a.klasse}, und alle Angaben sind da.`;
    case 'ABGELAUFEN':
      return `Er galt nur bis ${monatLang(a.gueltigBis)}. Nach zehn Jahren braucht der Verkäufer einen neuen.`;
    case 'KLASSE_FALSCH':
      return `${a.kennwert} kWh sind Klasse ${energieklasse(a.kennwert)}, nicht ${a.klasse}. Frag nach, welcher der beiden Werte stimmt.`;
    case 'TRAEGER_FEHLT':
      return 'Ohne Energieträger kannst du weder Heizkosten noch deinen Anteil an den CO₂-Kosten schätzen. Frag nach.';
  }
}

/** Übung „Energieausweis prüfen“: ein Dokument je Runde, höchstens ein Fehler. */
export function AusweisUebung() {
  useSeitentitel('Energieausweis prüfen, Übung');
  const [seed] = useState(neuerSeed);
  const [runde, setRunde] = useState(1);
  const [wahl, setWahl] = useState<number | null>(null);
  const [fertig, setFertig] = useState(false);
  const { letzte } = ausweisUebung.speicher.use();
  const heute = useSpiel().stand?.uhr.monat ?? startMonat();
  const aufgabe = useMemo(() => ausweisAufgabe(seed, runde, heute), [seed, runde, heute]);
  const titel = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (runde > 1) titel.current?.focus();
  }, [runde]);

  return (
    <UebungsRahmen
      titel="Energieausweis prüfen"
      text={
        <>
          Bei der Besichtigung legt dir der Verkäufer den Ausweis hin. Wie du ihn liest, zeigt die Lektion{' '}
          <LektionLink id="l35" titel={LEKTION_TITEL.l35 as string} />.
        </>
      }
      stand={uebungStand(letzte, 'Ausweisen')}
      fuss="Alle Ausweise sind erfunden. Die Klassen folgen Anlage 10 des Gebäudemodernisierungsgesetzes, die Kennwerte sind geschätzt."
    >
      <section aria-labelledby="ausweis-titel" className="mt-4 border-t border-border-decor pt-4">
        <h2 id="ausweis-titel" ref={titel} tabIndex={-1} className="mt-0 mb-3 text-xl">
          Ausweis {runde}, heute ist {monatLang(heute)}
        </h2>
        <div className="grid items-start gap-x-10 gap-y-6 erweitert:grid-cols-2">
          <AusweisBlatt a={aufgabe.ausweis} ohneTraeger={aufgabe.richtig === 'TRAEGER_FEHLT'} />
          <div>
            <Auswahl
              key={runde}
              frage="Kannst du dich auf diesen Ausweis verlassen?"
              antworten={AUSWEIS_BEFUNDE.map((b) => ANTWORT[b])}
              richtig={AUSWEIS_BEFUNDE.indexOf(aufgabe.richtig)}
              erklaerung={erklaerungAusweis(aufgabe)}
              wahl={wahl}
              setWahl={setWahl}
              onBeantwortet={(r) => {
                ausweisUebung.melde(r);
                setFertig(true);
              }}
            />
            {fertig ? (
              <button
                type="button"
                className={`${knopfPrimaer} mt-4`}
                onClick={() => {
                  setFertig(false);
                  setWahl(null);
                  setRunde((n) => n + 1);
                }}
              >
                Nächster Ausweis
              </button>
            ) : null}
          </div>
        </div>
      </section>
    </UebungsRahmen>
  );
}
