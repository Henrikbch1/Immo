import type { AngebotSicht, Spielstand } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { knopfPrimaer, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { euro } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { type Tragfaehigkeit, tragfaehigkeit } from '../markt/ueberschuss.ts';
import { AnnahmenFelder } from '../vergleich/AnnahmenFelder.tsx';
import { annahmenZahlen, useAnnahmen } from '../vergleich/annahmen.ts';

/** Zwei Sätze: was das Objekt im Monat kostet oder bringt, und bis zu welchem Preis es sich selbst trägt. */
export function tragSaetze(t: Tragfaehigkeit, preisCent: number): [string, string] {
  const monat = Math.round(Math.abs(t.ueberschussCent) / 100) * 100;
  const preis = t.preisOhneZuschussCent;
  if (t.ueberschussCent >= 0)
    return [
      `Beim Angebotspreis bleiben dir etwa ${euro(monat, true)} im Monat.`,
      `Bis etwa ${euro(preis, true)} müsstest du nichts zuzahlen.`,
    ];
  return [
    `Beim Angebotspreis zahlst du etwa ${euro(monat, true)} im Monat zu.`,
    preis > 0
      ? `Ohne Zuschuss ginge es bis etwa ${euro(preis, true)}, das sind ${formatProzentAusBp(Math.round(((preisCent - preis) * 10_000) / preisCent), 0)} weniger.`
      : 'Auch ein viel kleinerer Preis würde das nicht ändern: Die Kosten liegen über der Miete.',
  ];
}

/** Durchrechnen im Exposé: das Ergebnis mit deinen Annahmen gleich hier, der Rechenweg im Kalkulator. */
export function Durchrechnen({ stand, sicht }: { stand: Spielstand; sicht: AngebotSicht }) {
  const welt = weltDerApp();
  const annahmen = useAnnahmen(stand, welt);
  const { eigenkapital, zins, tilgung } = annahmen.text;
  const t = useMemo(
    () =>
      tragfaehigkeit(
        stand,
        sicht,
        welt.regionen.find((r) => r.id === sicht.regionId),
        annahmenZahlen({ eigenkapital, zins, tilgung }),
      ),
    [stand, sicht, welt, eigenkapital, zins, tilgung],
  );
  const saetze = t ? tragSaetze(t, sicht.preisCent) : null;
  return (
    <section aria-labelledby="rechnen-titel">
      <h2 id="rechnen-titel" className="mt-0 mb-2 text-xl">
        Durchrechnen
      </h2>
      {saetze ? (
        <p className="tabular mt-0 mb-2" aria-live="polite">
          <span className="block font-medium">{saetze[0]}</span>
          <span className="block">{saetze[1]}</span>
        </p>
      ) : null}
      <AnnahmenFelder titel="Deine Annahmen" annahmen={annahmen} einspaltig>
        <p className="mt-0 mb-3 text-sm text-muted">
          Geschätzt, vor Steuern: Miete minus Kosten, Zins, Tilgung, Instandhaltung und Mietausfall. Was du
          geprüft hast, zählt vor den Angaben im Exposé.
        </p>
      </AnnahmenFelder>
      <Link
        to="/rechner/kalkulator"
        search={{ spiel: SPIEL_ID, angebot: sicht.id } as never}
        className={`${knopfPrimaer} mt-2`}
      >
        Im Kalkulator rechnen
      </Link>
      <p className="mt-3 mb-0">
        <Link
          to="/spiel/$spielId/markt/$angebotId/muster"
          params={{ spielId: SPIEL_ID, angebotId: sicht.id } as { spielId: string; angebotId: string }}
          search={{ stufe: 1 } as never}
          className={textLink}
        >
          Geführte Prüfung in fünf Schritten
        </Link>
      </p>
    </section>
  );
}
