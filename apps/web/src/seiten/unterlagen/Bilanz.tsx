import type { DokumenteSicht } from '@immo/sim-core';
import { dokumentKurz, stellenSatz } from '../../spiel/unterlagen.ts';
import { Aufloesung } from './Aufloesung.tsx';
import { bilanz, bilanzSatz, stellenName, type Bilanz as Zeile } from './ansicht.ts';
import { Strich } from './Stelle.tsx';

function Liste({ zeilen, haus }: { zeilen: readonly Zeile[]; haus: boolean }) {
  return (
    <ul className="m-0 list-none border-t border-border-decor p-0">
      {zeilen.map(({ dokument, stelle }) => (
        <li
          key={stelle.id}
          data-stelle={stelle.id}
          className="relative border-b border-border-decor py-4 pl-5"
        >
          <Strich ueberlesen={stelle.aufloesung?.ueberlesen === true} />
          <h3 className="m-0 font-sans text-base font-semibold">
            {dokumentKurz(dokument.art, haus)}, {stellenName(dokument, stelle)}
          </h3>
          <p className="mt-0.5 mb-0 max-w-prose text-muted">{stellenSatz(stelle)}</p>
          <Aufloesung s={stelle} />
        </li>
      ))}
    </ul>
  );
}

/** Auflösung über den ganzen Stapel: jeder Anstrich mit Urteil, danach das Überlesene, sobald du es wissen darfst (Q27). */
export function Bilanz({ d, haus, entschieden }: { d: DokumenteSicht; haus: boolean; entschieden: boolean }) {
  const b = bilanz(d);
  return (
    <section aria-labelledby="bilanz-titel">
      <h2 id="bilanz-titel" className="mt-0 mb-1 text-2xl">
        Was deine Anstriche wert sind
      </h2>
      <p className="mt-0 mb-4 max-w-prose">
        {bilanzSatz(b)}{' '}
        {b.ueberlesen.length > 0
          ? `Überlesen hast du ${b.ueberlesen.length === 1 ? 'eine wichtige Stelle' : `${b.ueberlesen.length} wichtige Stellen`}.`
          : entschieden
            ? 'Überlesen hast du nichts Wichtiges.'
            : 'Ob du etwas Wichtiges überlesen hast, siehst du hier nach dem Kauf oder wenn das Angebot weg ist.'}
      </p>
      {b.anstriche.length > 0 ? <Liste zeilen={b.anstriche} haus={haus} /> : null}
      {b.ueberlesen.length > 0 ? (
        <>
          <h2 className="mt-8 mb-3 text-xl">Überlesen</h2>
          <Liste zeilen={b.ueberlesen} haus={haus} />
        </>
      ) : null}
    </section>
  );
}
