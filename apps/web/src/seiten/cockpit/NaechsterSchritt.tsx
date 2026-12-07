import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { textLink } from '../../komponenten/knopf.ts';

export function NaechsterSchritt({ stand }: { stand: Spielstand }) {
  return (
    <section aria-labelledby="schritt-titel">
      <h2 id="schritt-titel" className="m-0 mb-2 text-xl">
        Nächster Schritt
      </h2>
      <p className="m-0 max-w-prose">
        Sieh dir im Markt die Angebote an und rechne eine Wohnung im Kalkulator durch, bevor du dich
        entscheidest.
      </p>
      {stand.meta.profilId === 'S5' ? (
        <p className="mt-2 mb-0 max-w-prose text-muted">
          Eure geerbte Wohnung kommt mit Sprint Z8 in den Bestand.
        </p>
      ) : null}
      <p className="mt-3 mb-0">
        <Link to="/rechner/kalkulator" className={textLink}>
          Wohnung im Kalkulator durchrechnen
        </Link>
      </p>
    </section>
  );
}
