import { LEKTIONEN, lektionPerId } from '@immo/content';
import type { Kennzahl as K } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { TextMitBegriffen } from '../../komponenten/TextMitBegriffen.tsx';
import { meldeLektion } from '../../lektion/fortschritt.ts';
import { fallWert } from '../../lektion/rechnungen.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { standText } from '../glossar/ansicht.ts';
import { dauerText, eigenerFall, mitObjekt, naechsteLektion, setzeFeld, startFall } from './ansicht.ts';
import { FrageSchritt, RechnungSchritt, ReglerSchritt } from './Schritte.tsx';

/**
 * S-35 Mikro-Lektion (Z20 T3): Schritte nacheinander, ohne Maus und ohne Ton nutzbar (AK-S35-1). „Weiter“ zeigt den
 * nächsten Schritt und setzt den Fokus auf seine Überschrift; frühere Schritte bleiben stehen. Regler ändern den Fall,
 * alle Rechnungen darunter rechnen mit. „Mit meinen Zahlen rechnen“ nimmt ein Objekt oder Angebot aus deinem Spiel.
 */
export function Lektion({ id }: { id: string }) {
  const l = lektionPerId(id);
  useSeitentitel(l ? `${l.titel}, Lektion` : 'Lektion');
  const { stand } = useSpiel();
  const eigen = useMemo(() => eigenerFall(stand, weltDerApp().regionen), [stand]);
  const [mitEigenen, setMitEigenen] = useState(false);
  const [fall, setFall] = useState(() => (l ? startFall(l) : null));
  const [sichtbar, setSichtbar] = useState(1);
  const [antwort, setAntwort] = useState<boolean | null>(null);
  const [fertig, setFertig] = useState(false);
  const [erkl, setErkl] = useState<{ kennzahlen: Record<string, K>; start: string } | null>(null);
  const schrittRefs = useRef<Array<HTMLHeadingElement | null>>([]);
  const fokusNach = useRef<number | null>(null);

  useEffect(() => {
    if (fokusNach.current === null) return;
    schrittRefs.current[fokusNach.current]?.focus();
    fokusNach.current = null;
  });

  if (!l || !fall) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Diese Lektion gibt es nicht</h1>
        <Link to="/akademie" className={textLinkZiel}>
          Zur Akademie
        </Link>
      </div>
    );
  }
  const weiter = () => {
    fokusNach.current = sichtbar;
    setSichtbar((n) => Math.min(l.schritte.length, n + 1));
  };
  const umschalten = () => {
    const neu = !mitEigenen;
    setMitEigenen(neu);
    setFall(startFall(l, neu ? eigen?.fall : null));
  };
  const objekt = mitObjekt(l);
  const beispiel = startFall(l);
  const naechste = naechsteLektion(l.id);
  const letzter = sichtbar === l.schritte.length;

  return (
    <article className="max-w-3xl" aria-labelledby="lektion-titel">
      <nav aria-label="Brotkrume" className="mb-2 text-sm">
        <Link to="/akademie" className={textLinkZiel}>
          Akademie
        </Link>
      </nav>
      <p className="m-0 text-muted">
        Lektion {l.nummer} von {LEKTIONEN.length}, {dauerText(l.minuten)}
      </p>
      <h1 id="lektion-titel" className="mt-1 mb-0 text-3xl">
        {l.titel}
      </h1>
      <p className="mt-2 max-w-prose text-lg">{l.kernaussage}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-border-decor py-3">
        <p className="m-0">
          Rechnet mit{' '}
          {!objekt ? (
            <span className="font-medium">
              dem Beispiel: {fallWert('ueberschussJahr', beispiel.ueberschussJahr)} Überschuss und{' '}
              {fallWert('einkommenJahr', beispiel.einkommenJahr)} übriges Einkommen im Jahr
            </span>
          ) : mitEigenen && eigen ? (
            <span className="font-medium">{eigen.herkunft}</span>
          ) : (
            <span className="font-medium">dem Beispiel: 65&nbsp;m² in Bremen für 200.000&nbsp;€</span>
          )}
        </p>
        {!objekt ? null : eigen ? (
          <button type="button" className={knopfUmriss} aria-pressed={mitEigenen} onClick={umschalten}>
            {mitEigenen ? 'Mit dem Beispiel rechnen' : 'Mit meinen Zahlen rechnen'}
          </button>
        ) : (
          <p className="m-0 text-sm text-muted">
            Mit einem laufenden Spiel kannst du hier mit deinen Zahlen rechnen.
          </p>
        )}
      </div>

      <ol className="mt-4 list-none p-0">
        {l.schritte.slice(0, sichtbar).map((s, i) => (
          <li key={i} className="border-b border-border-decor py-4">
            <h2
              ref={(el) => {
                schrittRefs.current[i] = el;
              }}
              tabIndex={-1}
              className="m-0 mb-2 text-base text-muted"
            >
              Schritt {i + 1} von {l.schritte.length}
              {s.art === 'RECHNUNG' ? `: ${s.titel}` : s.art === 'FRAGE' ? ': Abschlussfrage' : ''}
            </h2>
            {s.art === 'TEXT' ? (
              <p className="m-0 max-w-prose text-lg">
                <TextMitBegriffen text={s.text} />
              </p>
            ) : s.art === 'REGLER' ? (
              <ReglerSchritt s={s} fall={fall} setze={(w) => setFall(setzeFeld(fall, s.feld, w))} />
            ) : s.art === 'RECHNUNG' ? (
              <RechnungSchritt
                s={s}
                fall={fall}
                erklaere={(kennzahlen, start) => setErkl({ kennzahlen, start })}
              />
            ) : (
              <FrageSchritt s={s} onBeantwortet={setAntwort} />
            )}
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!letzter ? (
          <button type="button" className={knopfPrimaer} onClick={weiter}>
            Weiter
          </button>
        ) : antwort !== null && !fertig ? (
          <button
            type="button"
            className={knopfPrimaer}
            onClick={() => {
              meldeLektion(l.id, antwort);
              setFertig(true);
            }}
          >
            Lektion abschließen
          </button>
        ) : null}
        {!fertig ? (
          <Link to="/akademie" className={textLinkZiel}>
            Später weitermachen
          </Link>
        ) : null}
      </div>

      {fertig ? (
        <section
          aria-labelledby="lektion-fertig"
          className="mt-6 border-l-4 border-l-primary pl-4"
          role="status"
        >
          <h2 id="lektion-fertig" className="m-0 text-xl">
            Lektion abgeschlossen
          </h2>
          <p className="mt-1 mb-2 max-w-prose">{l.kernaussage}</p>
          <div className="flex flex-wrap gap-3">
            {naechste ? (
              <Link to="/lektion/$id" params={{ id: naechste.id }} className={knopfPrimaer}>
                Nächste Lektion: {naechste.titel}
              </Link>
            ) : null}
            <Link to="/akademie" className={knopfUmriss}>
              Zur Akademie
            </Link>
          </div>
        </section>
      ) : null}

      <p className="mt-6 max-w-prose text-sm text-muted">
        Quelle: IC-Wissensvault,{' '}
        {l.quelle.vault.map((v) => v.replace(/^\[\[|\]\]$/g, '').replace(/-/g, ' ')).join(', ')}, Stand{' '}
        {l.quelle.undatiert
          ? `des Vault-Eintrags ${standText(l.quelle.stand)}, Quelle undatiert`
          : standText(l.quelle.stand)}
        . Die Lektion erklärt unter den Annahmen des Beispiels und ist keine Anlage-, Steuer- oder
        Rechtsberatung.
      </p>
      <ErklaerKarte
        kennzahlen={erkl?.kennzahlen ?? {}}
        start={erkl?.start ?? null}
        onClose={() => setErkl(null)}
      />
    </article>
  );
}
