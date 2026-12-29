import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import type { MarktSuche } from '../markt/suche.ts';
import { auftragZu, kriterienAusSuche } from './ansicht.ts';

/** Macht aus dem Filter im Markt einen Suchauftrag (S-12), oder führt zu dem, der dafür schon läuft. */
export function AuftragSpeichern({ stand, suche }: { stand: Spielstand; suche: MarktSuche }) {
  const fuehreAus = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  // Nach dem Speichern verschwindet der Knopf: Der Fokus geht auf den Link, der an seine Stelle tritt.
  const link = useRef<HTMLAnchorElement>(null);
  const [gespeichert, setGespeichert] = useState(false);
  useEffect(() => {
    if (!gespeichert) return;
    link.current?.focus();
    setGespeichert(false);
  }, [gespeichert]);
  const { kriterien, ohne } = kriterienAusSuche(suche);
  if (Object.keys(kriterien).length === 0) return null;
  if (auftragZu(stand, kriterien))
    return (
      <p className="m-0 basis-full text-sm text-muted">
        Für diese Suche hast du einen Suchauftrag.{' '}
        <Link
          ref={link}
          to="/spiel/$spielId/markt/suchauftraege"
          params={{ spielId: SPIEL_ID }}
          className={textLinkZiel}
        >
          Suchaufträge ansehen
        </Link>
      </p>
    );
  return (
    <>
      <button
        type="button"
        className={`${textLink} min-h-11 cursor-pointer border-0 bg-transparent p-0`}
        onClick={() => {
          const r = fuehreAus({ typ: 'suchauftragAnlegen', kriterien });
          setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
          if (r.ok) setGespeichert(true);
        }}
      >
        Als Suchauftrag speichern
      </button>
      <p className={`m-0 text-sm text-muted ${fehler || ohne.length > 0 ? 'basis-full' : ''}`} role="status">
        {fehler ??
          `Neue Treffer stehen dann im Posteingang.${ohne.length > 0 ? ` Nicht übernommen: ${ohne.join(', ')}.` : ''}`}
      </p>
    </>
  );
}
