import {
  type AngebotSicht,
  type DokumenteSicht,
  type Spielstand,
  stapelChecklisteBereit,
} from '@immo/sim-core';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { bilanz, bilanzSatz, geoeffnet, stapelZaehler } from './ansicht.ts';
import { UnterlagenLink } from './UnterlagenLink.tsx';

/** „Deine Unterlagen“ im Exposé (Z25 T8): offener Stapel mit Knopf, danach was du daraus gemacht hast. */
export function UnterlagenBereich({
  stand,
  sicht,
  d,
}: {
  stand: Spielstand;
  sicht: AngebotSicht;
  d: DokumenteSicht;
}) {
  const befehl = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const begonnen = d.dokumente.some((x) => x.gelesen);
  const lesbar = d.dokumente.some((x) => x.blatt);
  const b = bilanz(d);
  return (
    <section
      aria-labelledby="unterlagen-titel"
      className={d.offen ? 'mb-8 border-l-4 border-l-karmin bg-surface p-4' : 'mb-8'}
    >
      <h2 id="unterlagen-titel" className="mt-0 mb-1 text-xl">
        {d.offen
          ? begonnen
            ? 'Dein Stapel liegt noch offen'
            : 'Die Unterlagen sind da'
          : 'Deine Unterlagen'}
      </h2>
      {d.offen ? (
        <>
          <p className="mt-0 mb-3 max-w-prose">
            {begonnen
              ? `${stapelZaehler(d)}. Deine Anstriche zählen erst, wenn du den Stapel abschließt.`
              : `${d.dokumente.length} Dokumente warten auf dich. Lies sie selbst und streiche an, was wichtig ist. Öffnest du bis zum Monatsende keines, geht deine Checkliste sie durch.`}
          </p>
          <div className="flex flex-wrap gap-3">
            <UnterlagenLink
              id={sicht.id}
              text={begonnen ? 'Weiter lesen' : 'Unterlagen lesen'}
              className={knopfPrimaer}
            />
            {!begonnen && stapelChecklisteBereit(stand) ? (
              <button
                type="button"
                className={knopfUmriss}
                onClick={() => {
                  const e = befehl({ typ: 'dokumenteAbschliessen', angebotId: sicht.id, checkliste: true });
                  setFehler(e.ok ? null : FEHLER_TEXTE[e.fehler.code]);
                }}
              >
                Nach meiner Checkliste abarbeiten
              </button>
            ) : null}
          </div>
          {fehler ? (
            <p role="alert" className="mt-3 mb-0 font-medium text-critical">
              {fehler}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <p className="mt-0 mb-1 max-w-prose text-muted">
            {d.selbst
              ? `Selbst gelesen, ${geoeffnet(d)}. ${bilanzSatz(b)}${b.anstriche.length > 0 ? '' : ' Was darin steht, steht also nicht in deiner Akte.'}`
              : 'Deine Checkliste ist sie durchgegangen. Was sie belegt, steht in der Tabelle.'}
          </p>
          {b.ueberlesen.length > 0 ? (
            <p className="mt-0 mb-1 max-w-prose font-medium">
              {b.ueberlesen.length === 1
                ? 'Eine wichtige Stelle hast du überlesen.'
                : `${b.ueberlesen.length} wichtige Stellen hast du überlesen.`}
            </p>
          ) : null}
          {lesbar ? (
            <p className="m-0">
              <UnterlagenLink
                id={sicht.id}
                text={d.selbst ? 'Zur Auflösung' : 'Unterlagen ansehen'}
                className={textLinkZiel}
              />
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
