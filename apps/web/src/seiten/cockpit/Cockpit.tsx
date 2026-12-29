import { kontoErklaerung, type Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { lazy, Suspense, useState } from 'react';
import { Kontoauszug } from '../../komponenten/Kontoauszug.tsx';
import { textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { BESCHAEFTIGUNG_TEXT, HAUSHALT_TEXT, monatLang, PROFIL_TEXTE } from '../../spiel/texte.ts';
import { Demnaechst } from './Demnaechst.tsx';
import { Konto } from './Konto.tsx';
import { NaechsterSchritt } from './NaechsterSchritt.tsx';
import { NeuereDaten } from './NeuereDaten.tsx';
import { OhneSpiel } from './OhneSpiel.tsx';
import { WoDuWarst } from './WoDuWarst.tsx';
import { Ziel } from './Ziel.tsx';
import { ZuEntscheiden } from './ZuEntscheiden.tsx';

/** Kommt beim ersten „Wie wurde das berechnet?“: Die Texte aller Kennzahlen sind groß (P-03). */
const ErklaerKarte = lazy(async () => ({
  default: (await import('../../komponenten/ErklaerKarte.tsx')).ErklaerKarte,
}));

/** S-06 Cockpit (03 §2, ADR 0012): Konto, Zu entscheiden, Demnächst, Ziel mit Vorsatz, letzte Buchungen. */
export function Cockpit() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Cockpit" laedt={ladezustand === 'laedt'} />;
  return <CockpitMitSpiel stand={stand} />;
}

function CockpitMitSpiel({ stand }: { stand: Spielstand }) {
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const sp = stand.spieler;

  return (
    <div className="max-w-6xl">
      <header className="mb-6">
        <h1 className="mt-0 mb-1 text-3xl">Cockpit</h1>
        <p className="m-0 text-muted">
          {PROFIL_TEXTE[stand.meta.profilId].name}: {HAUSHALT_TEXT[sp.haushalt]},{' '}
          {BESCHAEFTIGUNG_TEXT[sp.beschaeftigung]}, in {sp.regionName}. Spielmonat{' '}
          {monatLang(stand.uhr.monat)}.
        </p>
        <p className="mt-2 mb-0">
          <Link to="/spiel/$spielId/kontakte" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
            Deine Kontakte
          </Link>
        </p>
      </header>

      <NeuereDaten stand={stand} />
      <WoDuWarst stand={stand} />

      <div className="grid gap-x-12 gap-y-10 erweitert:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col gap-10">
          <Konto stand={stand} onErklaeren={() => setErklaerung('konto.giro')} />
          <NaechsterSchritt stand={stand} />
          <Ziel stand={stand} />
        </div>
        <div className="flex flex-col gap-10">
          <ZuEntscheiden stand={stand} />
          <Demnaechst stand={stand} />
        </div>
      </div>

      <section aria-labelledby="auszug-titel" className="mt-10">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 id="auszug-titel" className="m-0 text-xl">
            Kontoauszug
          </h2>
          <Link to="/spiel/$spielId/finanzen" params={{ spielId: SPIEL_ID }} className={textLink}>
            Alle Buchungen
          </Link>
        </div>
        <Kontoauszug
          stand={stand}
          buchungen={stand.journal}
          titelId="auszug-titel"
          jeObjekt={false}
          maxPosten={8}
        />
      </section>

      {erklaerung ? (
        <Suspense fallback={null}>
          <ErklaerKarte
            kennzahlen={{ 'konto.giro': kontoErklaerung(stand) }}
            start={erklaerung}
            onClose={() => setErklaerung(null)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
