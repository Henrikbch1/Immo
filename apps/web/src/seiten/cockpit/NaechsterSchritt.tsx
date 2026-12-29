import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { naechsteSchritte, type SchrittZiel } from './schritte.ts';

/** Nächster Schritt: das Dringlichste aus dem Spielstand mit Grund und Weg, darunter höchstens zwei weitere Punkte. */
export function NaechsterSchritt({ stand }: { stand: Spielstand }) {
  const { jetzt, danach } = naechsteSchritte(stand, weltDerApp());
  return (
    <section aria-labelledby="schritt-titel">
      <h2 id="schritt-titel" className="m-0 mb-1 text-xl">
        Nächster Schritt
      </h2>
      <div className="border-t border-border-decor pt-3">
        <p className="m-0 max-w-prose font-medium">{jetzt.titel}</p>
        <p className="mt-1 mb-0 max-w-prose text-sm text-muted">{jetzt.grund}</p>
        <p className="mt-3 mb-0 flex flex-wrap items-center gap-x-5 gap-y-2">
          <SchrittLink ziel={jetzt.ziel} className={knopfUmriss}>
            {jetzt.linkText}
          </SchrittLink>
          {jetzt.id === 'markt' ? (
            <Link to="/rechner/kalkulator" className={textLinkZiel}>
              Wohnung im Kalkulator durchrechnen
            </Link>
          ) : null}
        </p>
        {danach.length > 0 ? (
          <>
            <h3 className="mt-5 mb-1 text-base">Danach</h3>
            <ul className="m-0 list-none p-0">
              {danach.map((x) => (
                <li key={x.id} className="border-t border-border-decor py-2 text-sm">
                  <SchrittLink ziel={x.ziel} className={`${textLink} inline-block min-h-6`}>
                    {x.titel}
                  </SchrittLink>
                  <span className="block text-muted">{x.grund}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {stand.meta.profilId === 'S5' && ohneErbe(stand) ? (
          <p className="mt-4 mb-0 max-w-prose text-sm text-muted">
            Die geerbte Wohnung aus deinem Profil fehlt in diesem älteren Spielstand. Sie steckt in keiner
            deiner Zahlen. In einem neuen Spiel ist sie dabei.
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Spielstände mit S5 von vor dem 22.12.2026 kennen die geerbte Wohnung nicht. */
function ohneErbe(s: Spielstand): boolean {
  return Object.values(s.posteingang).some((n) => n.code === 'ERBE_ETW_FOLGT');
}

/** Weg zum Ziel eines Schritts. Unterrouten wie bei `ObjektLink` ohne Typprüfung der Parameter. */
function SchrittLink({
  ziel,
  className,
  children,
}: {
  ziel: SchrittZiel;
  className: string;
  children: ReactNode;
}) {
  const p = (rest: Record<string, string> = {}) => ({
    params: { spielId: SPIEL_ID, ...rest } as never,
    className,
  });
  switch (ziel.typ) {
    case 'nachricht':
      return (
        <Link to="/spiel/$spielId/post/$nachrichtId" {...p({ nachrichtId: ziel.id })}>
          {children}
        </Link>
      );
    case 'krise':
      return (
        <Link to="/spiel/$spielId/krise" {...p()}>
          {children}
        </Link>
      );
    case 'kauf':
      return (
        <Link to="/spiel/$spielId/markt/kaeufe/$dealId" {...p({ dealId: ziel.dealId })}>
          {children}
        </Link>
      );
    case 'finanzierung':
      return (
        <Link to="/spiel/$spielId/finanzen/finanzierung/$dealId" {...p({ dealId: ziel.dealId })}>
          {children}
        </Link>
      );
    case 'vermieten':
      return (
        <Link
          to="/spiel/$spielId/bestand/$objektId/vermieten/$einheitId"
          {...p({ objektId: ziel.objektId, einheitId: ziel.einheitId })}
        >
          {children}
        </Link>
      );
    case 'einheiten':
      return (
        <Link to="/spiel/$spielId/bestand/einheiten" {...p()}>
          {children}
        </Link>
      );
    case 'anschluss':
      return (
        <Link
          to="/spiel/$spielId/finanzen/kredit/$darlehenId/anschluss"
          {...p({ darlehenId: ziel.darlehenId })}
        >
          {children}
        </Link>
      );
    case 'abrechnung':
      return (
        <Link
          to="/spiel/$spielId/bestand/$objektId/abrechnung/$jahr"
          {...p({ objektId: ziel.objektId, jahr: String(ziel.jahr) })}
        >
          {children}
        </Link>
      );
    case 'steuern':
      return (
        <Link to="/spiel/$spielId/steuern" {...p()}>
          {children}
        </Link>
      );
    case 'besichtigung':
      return (
        <Link to="/spiel/$spielId/markt/$angebotId/besichtigung" {...p({ angebotId: ziel.angebotId })}>
          {children}
        </Link>
      );
    case 'unterlagen':
      return (
        <Link to="/spiel/$spielId/markt/$angebotId/unterlagen" {...p({ angebotId: ziel.angebotId })}>
          {children}
        </Link>
      );
    case 'markt':
      return (
        <Link to="/spiel/$spielId/markt" {...p()}>
          {children}
        </Link>
      );
    case 'bank':
      return (
        <Link to="/spiel/$spielId/bank" {...p()}>
          {children}
        </Link>
      );
    case 'portfolio':
      return (
        <Link to="/spiel/$spielId/portfolio" {...p()}>
          {children}
        </Link>
      );
  }
}
