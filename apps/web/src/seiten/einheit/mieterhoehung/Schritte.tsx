import { TriangleAlert } from 'lucide-react';
import { Begriff } from '../../../komponenten/Begriff.tsx';
import { knopfPrimaer } from '../../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../../komponenten/Zahlenfeld.tsx';
import { euro, monatLang } from '../../../spiel/texte.ts';
import type { ErhoehungsAnsicht } from './ansicht.ts';
import { Zahlenstrahl } from './Zahlenstrahl.tsx';

export function SchrittWege({ a }: { a: ErhoehungsAnsicht }) {
  return (
    <ul className="m-0 list-none p-0">
      {a.wege.map((w) => (
        <li key={w.weg} className="border-t border-border-decor py-3">
          <p aria-disabled={!w.zulaessig} className={`m-0 font-medium ${w.zulaessig ? '' : 'text-muted'}`}>
            {w.titel}
          </p>
          <p className="m-0 text-sm text-muted">{w.zulaessig ? 'Möglich.' : w.grund}</p>
        </li>
      ))}
    </ul>
  );
}

export function SchrittGrenzen({ a }: { a: ErhoehungsAnsicht }) {
  if (a.weg === 'INDEX_557B' && a.index)
    return (
      <div>
        <p className="mt-0 mb-1">Indexmiete: Die Miete folgt dem Verbraucherpreisindex.</p>
        <p className="m-0">{a.index.rechnung}</p>
        {a.index.deckel ? <p className="mt-1 mb-1 max-w-prose">{a.index.deckel}</p> : null}
        <p className="m-0 text-sm text-muted">
          Rechtsgrundlage: § 557b BGB. Die Miete bleibt nach jeder Anpassung mindestens ein Jahr gleich. Den
          Index führt das Spiel aus seinem Inflationsmodell (geschätzt).
        </p>
      </div>
    );
  const g = a.grenzen;
  if (!g)
    return (
      <p className="m-0">
        Für diese Einheit gibt es noch keine Grenzen, weil die Region keine Vergleichsmiete liefert.
      </p>
    );
  return (
    <div>
      <Zahlenstrahl g={g} />
      <p className="mt-3 mb-1">
        Höchstens {euro(g.maximumCent, true)}:{' '}
        {g.engsteGrenze === 'KAPPUNG'
          ? `Die ${g.kappungText} greift vor der Vergleichsmiete.`
          : 'Die ortsübliche Vergleichsmiete greift vor der Kappungsgrenze.'}
      </p>
      <p className="m-0 text-sm text-muted">
        Rechtsgrundlage: § 558 BGB. Quelle der Kappung: {g.quelleText}.
      </p>
      {g.konflikt ? (
        <p className="m-0 flex items-start gap-1.5 text-sm text-warning">
          <TriangleAlert aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          <span>Hinweis zur Regel: {g.konflikt}</span>
        </p>
      ) : null}
      <ul className="mt-3 mb-0 pl-5">
        {a.sperrfristen.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

export function SchrittBetrag(p: {
  a: ErhoehungsAnsicht;
  eingabe: string;
  setEingabe: (v: string) => void;
  betrag: number;
  geht: boolean;
}) {
  const max = p.a.maximumCent;
  if (max === null || !p.geht)
    return <p className="m-0">Eine Erhöhung ist im Moment nicht möglich. Gehe zurück zu den Grenzen.</p>;
  const plus = p.betrag - p.a.aktuelleMieteCent;
  const index = p.a.weg === 'INDEX_557B';
  return (
    <div>
      <Zahlenfeld
        label="Neue Kaltmiete"
        wert={p.eingabe}
        onChange={p.setEingabe}
        einheit="€ im Monat"
        min={p.a.aktuelleMieteCent / 100}
        max={max / 100}
        hinweis={`Zwischen ${euro(p.a.aktuelleMieteCent, true)} und ${euro(max, true)}.`}
      />
      <ul className="mt-3 mb-0 pl-5">
        <li>
          Mehr Miete: {euro(plus, true)} im Monat ab {monatLang(p.a.wirksamJetzt)}, dem Beginn des{' '}
          {index ? 'übernächsten' : 'dritten'} Monats nach Zugang.
        </li>
        <li>{p.a.zustimmungText}</li>
        {index ? null : (
          <li>
            Die neue Miete zählt drei Jahre lang bei der <Begriff id="kappungsgrenze">Kappungsgrenze</Begriff>{' '}
            mit.
          </li>
        )}
      </ul>
    </div>
  );
}

export function SchrittVersand(p: {
  a: ErhoehungsAnsicht;
  betrag: number;
  geht: boolean;
  vorgemerkt: boolean;
  onVormerken: () => void;
}) {
  if (p.vorgemerkt)
    return (
      <p role="status" className="m-0 font-medium">
        Vorgemerkt. Das Schreiben geht zum Monatswechsel raus. Bis dahin kannst du es zurücknehmen.
      </p>
    );
  return (
    <div>
      <p className="mt-0">
        {p.a.weg === 'INDEX_557B'
          ? `Das Schreiben in Textform nennt die Rechtsgrundlage (§ 557b BGB), die Indexstände und die neue Kaltmiete von ${euro(p.betrag, true)}.`
          : `Das Schreiben in Textform nennt die Rechtsgrundlage (§ 558 BGB), die neue Kaltmiete von ${euro(p.betrag, true)} und die Vergleichsmiete als Begründung.`}
      </p>
      <button
        type="button"
        className={knopfPrimaer}
        aria-disabled={!p.geht}
        onClick={() => p.geht && p.onVormerken()}
      >
        Mieterhöhung auf {euro(p.betrag, true)} vormerken (wirksam ab {monatLang(p.a.wirksamJetzt)})
      </button>
    </div>
  );
}
