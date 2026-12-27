import type { AngebotSicht, Spielstand } from '@immo/sim-core';
import { checklisteBereit } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { stellenAufzaehlung } from '../../spiel/stellen.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { zaehler } from './ansicht.ts';
import { Ergebnis } from './Ergebnis.tsx';

export function RundgangLink({ id, text, className }: { id: string; text: string; className: string }) {
  return (
    <Link
      to="/spiel/$spielId/markt/$angebotId/besichtigung"
      params={{ spielId: SPIEL_ID, angebotId: id } as { spielId: string; angebotId: string }}
      className={className}
    >
      {text}
    </Link>
  );
}

/** „Deine Besichtigung“ im Exposé (ZR T9): offener Termin mit Knopf, danach Anstriche und Kostenspanne. */
export function BesichtigungsBereich({ stand, sicht }: { stand: Spielstand; sicht: AngebotSicht }) {
  const befehl = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const r = sicht.rundgang;
  if (!r) return null;
  const haus = sicht.objektart === 'MFH';
  const angestrichen = r.stellen.filter((s) => s.angestrichen).map((s) => s.stelle);
  return (
    <section
      aria-labelledby="besichtigung-titel"
      className={r.offen ? 'mb-8 border-l-4 border-l-karmin bg-surface p-4' : 'mb-8'}
    >
      <h2 id="besichtigung-titel" className="mt-0 mb-1 text-xl">
        {r.offen ? 'Dein Termin ist heute' : 'Deine Besichtigung'}
      </h2>
      {r.offen ? (
        <>
          <p className="mt-0 mb-3 max-w-prose">
            {r.gesehen > 0
              ? `Du bist mittendrin: ${zaehler(r)}.`
              : `Geh durch ${haus ? 'das Haus' : 'die Wohnung'} und sieh dir die ${r.gesamt} Stellen an. Gehst du bis Monatsende nicht hin, arbeitet deine Checkliste den Termin ab.`}
          </p>
          <div className="flex flex-wrap gap-3">
            <RundgangLink
              id={sicht.id}
              text={r.gesehen > 0 ? 'Rundgang fortsetzen' : 'Rundgang beginnen'}
              className={knopfPrimaer}
            />
            {r.gesehen === 0 && checklisteBereit(stand) ? (
              <button
                type="button"
                className={knopfUmriss}
                onClick={() => {
                  const e = befehl({ typ: 'rundgangBeenden', angebotId: sicht.id, checkliste: true });
                  setFehler(e.ok ? null : FEHLER_TEXTE[e.fehler.code]);
                }}
              >
                Nach meiner Checkliste besichtigen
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
          <p className="mt-0 mb-3 max-w-prose text-muted">
            {zaehler(r)}
            {r.selbst ? '' : ', nach deiner Checkliste'}.{' '}
            {angestrichen.length > 0
              ? `Angestrichen: ${stellenAufzaehlung(angestrichen.join(','))}.`
              : 'Du hast nichts angestrichen.'}
          </p>
          <Ergebnis
            r={r}
            art={sicht.objektart}
            wissen={sicht.wissen}
            {...(sicht.status === 'AKTIV' ? { preisCent: sicht.preisCent } : {})}
          />
          <p className="mt-2 mb-0">
            <RundgangLink id={sicht.id} text="Alle Stellen auf dem Plan ansehen" className={textLinkZiel} />
          </p>
        </>
      )}
    </section>
  );
}
