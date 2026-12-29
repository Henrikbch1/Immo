import { ANTWORT_HINWEIS, antwortSatz, FRAGE_TEXTE } from '@immo/content';
import {
  type BefehlDaten,
  type Frage,
  type GegebeneAntwort,
  type Hilfestufe,
  pw,
  type Spielstand,
  telefonSicht,
} from '@immo/sim-core';
import { useEffect, useRef, useState } from 'react';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';

const ZAHLWORT = ['keine', 'eine', 'zwei', 'drei'] as const;

const hinweis = (a: GegebeneAntwort): string =>
  (ANTWORT_HINWEIS[a.frage] as Readonly<Record<string, string>>)[a.code] ?? '';

function freiSatz(frei: number, gestellt: number): string {
  if (gestellt === 0) return `${frei === 3 ? 'Drei' : frei} Fragen hast du, dann ist das Gespräch zu Ende.`;
  if (frei === 0) return 'Mehr Fragen hast du nicht, das Gespräch ist zu Ende.';
  return frei === 1 ? 'Eine Frage hast du noch.' : `Noch ${ZAHLWORT[frei] ?? frei} Fragen.`;
}

/**
 * Drei Fragen am Telefon (Z27 T2): Du wählst, was du wissen willst, und hörst die Aussage einer Partei. Die Antwort steht als Zitat da,
 * nie als geprüfte Angabe; was sie wert ist, ordnet nur der Lernmodus ein.
 */
export function Telefonat({
  stand,
  angebotId,
  hilfestufe,
}: {
  stand: Spielstand;
  angebotId: string;
  hilfestufe: Hilfestufe;
}) {
  const befehl = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const zuletzt = useRef<HTMLLIElement>(null);
  const titel = useRef<HTMLHeadingElement>(null);
  const [fokus, setFokus] = useState<'TITEL' | 'ANTWORT' | null>(null);
  const t = telefonSicht(stand, angebotId);
  const gestellt = t?.antworten.length ?? 0;
  // Der Knopf verschwindet mit dem Klick: Der Fokus geht zur Antwort, sonst fällt er an den Seitenanfang.
  useEffect(() => {
    if (fokus === 'ANTWORT') zuletzt.current?.focus();
    if (fokus === 'TITEL') titel.current?.focus();
    setFokus(null);
  }, [gestellt, fokus]);
  if (!t) return null;

  const makler = t.sprecher === 'MAKLER';
  const rolle = makler ? 'Makler' : 'Verkäufer';
  const fuehre = (daten: BefehlDaten, ziel: 'TITEL' | 'ANTWORT') => {
    const r = befehl(daten);
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
    if (r.ok) setFokus(ziel);
  };
  const punkte = pw('player.ap.kosten.verkaeuferAnrufen');

  return (
    <section aria-labelledby="telefon-titel">
      <h2 id="telefon-titel" ref={titel} tabIndex={-1} className="mt-0 mb-1 text-xl">
        {t.monat === null ? 'Vorher anrufen' : `Am Telefon: ${t.name}, ${rolle}`}
      </h2>
      {t.monat === null ? (
        <>
          <p className="mt-0 mb-3 max-w-prose text-muted">
            {t.name} verkauft {makler ? 'das Objekt als Makler' : 'selbst'}. Du kannst drei Fragen stellen,
            bevor du Geld für einen Termin ausgibst. Was du hörst, ist eine Aussage und kein Beleg.
          </p>
          <button
            type="button"
            className={`${knopfUmriss} flex-col py-2`}
            onClick={() => fuehre({ typ: 'verkaeuferAnrufen', angebotId }, 'TITEL')}
          >
            <span>{t.name} anrufen</span>
            <span className="text-sm font-normal text-muted">
              {punkte === 1 ? 'ein Aktionspunkt' : `${punkte} Aktionspunkte`}, kein Geld
            </span>
          </button>
        </>
      ) : (
        <>
          <p className="mt-0 mb-3 max-w-prose text-muted">
            Anruf im {monatLang(t.monat)}. {t.moeglich.length > 0 ? freiSatz(t.frei, gestellt) : null}
            {t.moeglich.length === 0 ? 'Aussagen, keine Belege: Prüfen musst du selbst.' : null}
          </p>
          {t.antworten.length > 0 ? (
            <ul className="mt-0 mb-4 list-none border-t border-border-decor p-0">
              {t.antworten.map((a, i) => (
                <li
                  key={a.frage}
                  ref={i === gestellt - 1 ? zuletzt : undefined}
                  tabIndex={-1}
                  className="border-b border-border-decor py-3"
                >
                  <p className="m-0 text-sm text-muted">{FRAGE_TEXTE[a.frage].frage}</p>
                  <p className="mt-0.5 mb-0 max-w-prose text-lg">
                    „{antwortSatz(a, t.sprecher, a.variante)}“
                  </p>
                  {hilfestufe === 1 ? (
                    <p className="mt-1 mb-0 max-w-prose text-sm text-muted">{hinweis(a)}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {t.moeglich.length > 0 ? (
            <Fragen
              fragen={t.moeglich}
              wozu={hilfestufe === 1}
              onFrage={(frage) => fuehre({ typ: 'frageStellen', angebotId, frage }, 'ANTWORT')}
            />
          ) : null}
        </>
      )}
      {fehler ? (
        <p role="alert" className="mt-3 mb-0 font-medium text-critical">
          {fehler}
        </p>
      ) : null}
    </section>
  );
}

function Fragen({ fragen, wozu, onFrage }: { fragen: Frage[]; wozu: boolean; onFrage: (f: Frage) => void }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {fragen.map((f) => (
        <li key={f}>
          <button
            type="button"
            className={`${knopfUmriss} w-full flex-col !items-start py-2 text-left`}
            onClick={() => onFrage(f)}
          >
            <span>{FRAGE_TEXTE[f].frage}</span>
            {wozu ? <span className="text-sm font-normal text-muted">{FRAGE_TEXTE[f].wozu}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
