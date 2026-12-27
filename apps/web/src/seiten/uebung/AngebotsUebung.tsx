import { LEKTION_TITEL } from '@immo/content';
import {
  ANGEBOTS_POSITIONEN,
  type AngebotsArbeit,
  type AngebotsAufgabe,
  type AngebotsPosition,
  angebotsAufgabe,
  type UebungsAngebot,
} from '@immo/sim-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { neuerSeed } from '../../spiel/store.ts';
import { euro } from '../../spiel/texte.ts';
import { angebotsUebung } from '../../uebung/fortschritt.ts';
import { Auswahl } from '../lektion/Schritte.tsx';
import { uebungStand } from './ansicht.ts';
import { LektionLink, UebungsRahmen } from './UebungsRahmen.tsx';

const FIRMEN = ['Betrieb Ahlers', 'Betrieb Brandt', 'Betrieb Celik'] as const;

const ARBEIT: Readonly<
  Record<AngebotsArbeit, { titel: string; positionen: Record<AngebotsPosition, string> }>
> = {
  BAD: {
    titel: 'Bad erneuern',
    positionen: {
      MATERIAL: 'Fliesen, Wanne, Armaturen',
      ARBEIT: 'Einbau und Fliesen',
      NEBENARBEITEN: 'Abdichtung',
      ENTSORGUNG: 'Abbruch und Entsorgung',
    },
  },
  HEIZUNG: {
    titel: 'Heizung tauschen',
    positionen: {
      MATERIAL: 'Gerät und Zubehör',
      ARBEIT: 'Montage',
      NEBENARBEITEN: 'Hydraulischer Abgleich',
      ENTSORGUNG: 'Altgerät abbauen und entsorgen',
    },
  },
  ELEKTRIK: {
    titel: 'Elektrik erneuern',
    positionen: {
      MATERIAL: 'Kabel und Sicherungskasten',
      ARBEIT: 'Leitungen verlegen',
      NEBENARBEITEN: 'Schlitze verputzen',
      ENTSORGUNG: 'Schutt entsorgen',
    },
  },
  FENSTER: {
    titel: 'Fenster tauschen',
    positionen: {
      MATERIAL: 'Fenster',
      ARBEIT: 'Einbau',
      NEBENARBEITEN: 'Fensterbänke und Anschlüsse',
      ENTSORGUNG: 'Alte Fenster entsorgen',
    },
  },
};

/** Ein Angebot als Blatt, so wie es im Briefkasten liegt. Fehlendes steht nicht da: Das muss auffallen. */
function Blatt({ nr, a, arbeit }: { nr: number; a: UebungsAngebot; arbeit: AngebotsArbeit }) {
  const t = ARBEIT[arbeit];
  return (
    <article
      aria-label={`Angebot ${FIRMEN[nr]}`}
      className="flex flex-col rounded-blatt border border-border-control bg-raised p-4 shadow-kante"
    >
      <h3 className="mt-0 mb-0 text-lg">{FIRMEN[nr]}</h3>
      <p className="mt-0 mb-3 text-sm text-muted">Angebot: {t.titel}</p>
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)_max-content] gap-x-3 gap-y-1.5">
        {ANGEBOTS_POSITIONEN.map((p) => {
          const c = a.positionen[p];
          return c === null ? null : (
            <div key={p} className="contents">
              <dt>{t.positionen[p]}</dt>
              <dd className="tabular m-0 text-right">{euro(c, true)}</dd>
            </div>
          );
        })}
      </dl>
      <div className="mt-auto pt-3">
        <p className="m-0 flex justify-between gap-3 border-t border-border-control pt-2 font-semibold">
          <span>Summe</span>
          <span className="tabular">{euro(a.gedrucktCent, true)}</span>
        </p>
        <p className="m-0 text-sm text-muted">
          {a.netto ? 'zuzüglich gesetzlicher Umsatzsteuer' : 'inklusive Umsatzsteuer'}
        </p>
      </div>
    </article>
  );
}

export function erklaerungAngebote({ angebote, richtig, arbeit }: AngebotsAufgabe): string {
  const netto = angebote.findIndex((a) => a.netto);
  const luecke = angebote.findIndex((a) => a.fehlt !== null);
  const position = angebote[luecke]?.fehlt?.position ?? 'ENTSORGUNG';
  return `${FIRMEN[richtig]} ist auf gleichem Stand am günstigsten. ${FIRMEN[netto]} nennt den Preis ohne Umsatzsteuer. Bei ${FIRMEN[luecke]} fehlt eine Position: ${ARBEIT[arbeit].positionen[position]}.`;
}

/** Die Rechnung nach der Antwort: gedruckte Summe, Umsatzsteuer, fehlende Position, Vergleichspreis. */
function Rechnung({ a }: { a: AngebotsAufgabe }) {
  const zelle = 'tabular py-2 pl-2 text-right';
  const zeile = (name: string, wert: (x: UebungsAngebot) => string) => (
    <tr className="border-b border-border-decor">
      <th scope="row" className="py-2 pr-1 text-left font-normal text-muted">
        {name}
      </th>
      {a.angebote.map((x, i) => (
        <td key={FIRMEN[i]} className={zelle}>
          {wert(x)}
        </td>
      ))}
    </tr>
  );
  return (
    <table className="mt-5 w-full max-w-2xl border-collapse text-sm mittel:text-base">
      <caption className="mb-1 text-left font-display text-lg font-semibold">Auf gleichem Stand</caption>
      <thead>
        <tr className="border-b border-border-control">
          <td />
          {FIRMEN.map((f) => (
            <th key={f} scope="col" className="py-2 pl-2 text-right font-semibold">
              {f.replace('Betrieb ', '')}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {zeile('Summe im Angebot', (x) => euro(x.gedrucktCent, true))}
        {zeile('Umsatzsteuer dazu', (x) => (x.netto ? euro(x.umsatzsteuerCent, true) : 'enthalten'))}
        {zeile('Fehlende Position', (x) => (x.fehlt ? euro(x.fehlt.cent, true) : 'keine'))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="py-2 pr-1 text-left font-semibold">
            Vergleichspreis
          </th>
          {a.angebote.map((x, i) => (
            <td key={FIRMEN[i]} className={`${zelle} ${i === a.richtig ? 'font-semibold' : ''}`}>
              {euro(x.vergleichCent, true)}
            </td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

/** Übung „Handwerkerangebote vergleichen“: drei Blätter, eine Entscheidung, danach die Rechnung. */
export function AngebotsUebung() {
  useSeitentitel('Handwerkerangebote vergleichen, Übung');
  const [seed] = useState(neuerSeed);
  const [runde, setRunde] = useState(1);
  const [wahl, setWahl] = useState<number | null>(null);
  const [fertig, setFertig] = useState(false);
  const { letzte } = angebotsUebung.speicher.use();
  const aufgabe = useMemo(() => angebotsAufgabe(seed, runde), [seed, runde]);
  const titel = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (runde > 1) titel.current?.focus();
  }, [runde]);

  return (
    <UebungsRahmen
      titel="Handwerkerangebote vergleichen"
      text={
        <>
          Drei Betriebe haben sich dieselbe Arbeit angesehen. Worauf du achtest, zeigt die Lektion{' '}
          <LektionLink id="l39" titel={LEKTION_TITEL.l39 as string} />.
        </>
      }
      stand={uebungStand(letzte, 'Vergleichen')}
      fuss="Betriebe und Preise sind erfunden. Für eine fehlende Position rechnet die Übung den höheren Preis der beiden anderen Angebote an."
    >
      <section aria-labelledby="angebote-titel" className="mt-4 border-t border-border-decor pt-4">
        <h2 id="angebote-titel" ref={titel} tabIndex={-1} className="mt-0 mb-3 text-xl">
          Runde {runde}: {ARBEIT[aufgabe.arbeit].titel}
        </h2>
        <div className="mb-6 grid gap-4 mittel:grid-cols-3">
          {aufgabe.angebote.map((a, i) => (
            <Blatt key={FIRMEN[i]} nr={i} a={a} arbeit={aufgabe.arbeit} />
          ))}
        </div>
        <Auswahl
          key={runde}
          frage="Welches Angebot ist für die ganze Arbeit am günstigsten?"
          antworten={[...FIRMEN]}
          richtig={aufgabe.richtig}
          erklaerung={erklaerungAngebote(aufgabe)}
          wahl={wahl}
          setWahl={setWahl}
          onBeantwortet={(r) => {
            angebotsUebung.melde(r);
            setFertig(true);
          }}
        />
        {fertig ? (
          <>
            <Rechnung a={aufgabe} />
            <button
              type="button"
              className={`${knopfPrimaer} mt-4`}
              onClick={() => {
                setFertig(false);
                setWahl(null);
                setRunde((n) => n + 1);
              }}
            >
              Nächste Runde
            </button>
          </>
        ) : null}
      </section>
    </UebungsRahmen>
  );
}
