import { LEKTION_TITEL } from '@immo/content';
import { type ErhoehungsAufgabe, erhoehungsAufgabe, plusMonate, startMonat } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { neuerSeed } from '../../spiel/store.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { mieterhoehungsUebung } from '../../uebung/fortschritt.ts';
import { Auswahl } from '../lektion/Schritte.tsx';
import { uebungStand } from './ansicht.ts';
import { Angaben, Rechnen, Unterlage } from './Bausteine.tsx';
import { LektionLink, UebungsRahmen } from './UebungsRahmen.tsx';

const SCHRITTE = ['Darfst du schon?', 'Wie hoch höchstens?', 'Ab wann?'] as const;
const NBSP = '\u00a0';

type Schrittprops = { a: ErhoehungsAufgabe; onGeloest: (richtig: boolean) => void };

function Frist({ a, onGeloest }: Schrittprops) {
  const [wahl, setWahl] = useState<number | null>(null);
  return (
    <Auswahl
      frage={`Darf dein Schreiben noch im ${monatLang(a.heute)} beim Mieter ankommen?`}
      antworten={['Ja', 'Nein, das ist zu früh']}
      richtig={a.darfHeute ? 0 : 1}
      erklaerung={`Die letzte Erhöhung war im ${monatLang(a.letzteErhoehung)}. Ein Jahr lang darfst du kein neues Schreiben schicken, also frühestens im ${monatLang(a.versandAb)}. ${
        a.darfHeute ? 'Der Monat ist erreicht.' : 'Kommt es früher an, ist es unwirksam.'
      }`}
      wahl={wahl}
      setWahl={setWahl}
      onBeantwortet={onGeloest}
    />
  );
}

function Hoehe({ a, onGeloest }: Schrittprops) {
  const m2 = formatZahl(a.flaecheM2x100 / 100, 0);
  const kappt = a.kappungCent < a.vergleichCent;
  return (
    <Rechnen
      frage="Welche Kaltmiete darfst du höchstens verlangen?"
      loesungCent={a.maximumCent}
      hilfe="Rechne beide Grenzen aus. Auf ganze Euro gerundet genügt."
      onGeloest={onGeloest}
      weg={
        <>
          Vergleichsmiete: {euro(a.vergleichJeM2Cent)} × {m2}
          {NBSP}m² = {euro(a.vergleichCent)}. Kappungsgrenze: {euro(a.basisCent, true)} von vor drei Jahren
          plus {formatProzentAusBp(a.kappungBp, 0)} = {euro(a.kappungCent)}. Es gilt der kleinere Betrag, hier{' '}
          {kappt ? 'die Kappungsgrenze' : 'die Vergleichsmiete'}. Das sind {euro(a.maximumCent - a.mieteCent)}{' '}
          mehr als heute.
        </>
      }
    />
  );
}

function Beginn({ a, onGeloest }: Schrittprops) {
  const [wahl, setWahl] = useState<number | null>(null);
  return (
    <Auswahl
      frage={`Das Schreiben kommt im ${monatLang(a.zugang)} an, und der Mieter stimmt zu. Ab wann gilt die neue Miete?`}
      antworten={[1, 2, 3, 6].map((n) => `Ab ${monatLang(plusMonate(a.zugang, n))}`)}
      richtig={2}
      erklaerung="Der Mieter hat den Rest des Monats und zwei weitere Monate Zeit zum Überlegen. Die neue Miete gilt ab dem dritten Monat nach dem Zugang. Stimmt er nicht zu, kannst du danach drei Monate lang auf Zustimmung klagen."
      wahl={wahl}
      setWahl={setWahl}
      onBeantwortet={onGeloest}
    />
  );
}

const SCHRITT = [Frist, Hoehe, Beginn] as const;

/** Übung „Miete erhöhen“: ein Vertrag, drei Fragen. Die Unterlagen bleiben die ganze Zeit sichtbar. */
export function MieterhoehungsUebung() {
  useSeitentitel('Miete erhöhen, Übung');
  const [seed] = useState(neuerSeed);
  const [runde, setRunde] = useState(1);
  const [schritt, setSchritt] = useState(0);
  const [antworten, setAntworten] = useState<readonly boolean[]>([]);
  const { letzte } = mieterhoehungsUebung.speicher.use();
  const heute = useSpiel().stand?.uhr.monat ?? startMonat();
  const a = useMemo(() => erhoehungsAufgabe(seed, runde, heute), [seed, runde, heute]);
  const titel = useRef<HTMLHeadingElement>(null);
  const bewegt = useRef(false);
  useEffect(() => {
    if (bewegt.current) titel.current?.focus();
    bewegt.current = schritt >= 0;
  }, [schritt, runde]);
  const Aktuell = SCHRITT[schritt] ?? Frist;
  const beantwortet = antworten.length > schritt;
  const letzter = schritt + 1 === SCHRITT.length;

  return (
    <UebungsRahmen
      titel="Miete erhöhen"
      text={
        <>
          Vor dir liegen Mietvertrag und Mietspiegel. Die Regeln stehen in der Lektion{' '}
          <LektionLink id="l42" titel={LEKTION_TITEL.l42 as string} />.
        </>
      }
      stand={uebungStand(letzte, 'Fällen')}
      fuss="Vertrag und Mietspiegel sind erfunden. Die Übung zeigt die Erhöhung bis zur Vergleichsmiete. Für Staffel- und Indexmiete gelten andere Regeln. Keine Rechtsberatung."
    >
      <div className="mt-4 grid items-start gap-x-10 border-t border-border-decor pt-4 erweitert:grid-cols-2">
        <div>
          <Unterlage
            von="Mietvertrag"
            betreff={`Wohnung mit ${formatZahl(a.flaecheM2x100 / 100, 0)}${NBSP}m²`}
          >
            <Angaben
              zeilen={[
                ['Kaltmiete heute', euro(a.mieteCent, true)],
                ['Kaltmiete vor drei Jahren', euro(a.basisCent, true)],
                ['Letzte Erhöhung', monatLang(a.letzteErhoehung)],
              ]}
            />
          </Unterlage>
          <Unterlage von="Stadt" betreff="Mietspiegel">
            <Angaben
              zeilen={[
                ['Vergleichbare Wohnungen', `${euro(a.vergleichJeM2Cent)} je${NBSP}m²`],
                ['Kappungsgrenze in dieser Stadt', `${formatProzentAusBp(a.kappungBp, 0)} in drei Jahren`],
              ]}
            />
          </Unterlage>
        </div>
        <section aria-labelledby="me-titel">
          <h2 id="me-titel" ref={titel} tabIndex={-1} className="mt-0 mb-3 text-xl">
            Frage {schritt + 1} von {SCHRITTE.length}: {SCHRITTE[schritt]}
          </h2>
          <Aktuell
            key={`${runde}-${schritt}`}
            a={a}
            onGeloest={(r) => {
              const neu = [...antworten, r];
              setAntworten(neu);
              if (neu.length === SCHRITT.length) mieterhoehungsUebung.melde(neu.every(Boolean));
            }}
          />
          {beantwortet ? (
            <button
              type="button"
              className={`${knopfPrimaer} mt-4`}
              onClick={() => {
                if (!letzter) return setSchritt(schritt + 1);
                setAntworten([]);
                setSchritt(0);
                setRunde((n) => n + 1);
              }}
            >
              {letzter ? 'Nächster Fall' : 'Weiter'}
            </button>
          ) : null}
        </section>
      </div>
    </UebungsRahmen>
  );
}
