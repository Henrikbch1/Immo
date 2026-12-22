import { type MonthIndex, mietgrenze } from '@immo/sim-core';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { einheitKurz, objektName } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { einheitSicht } from './ansicht.ts';
import { Miethistorie } from './Miethistorie.tsx';
import { Assistent } from './mieterhoehung/Assistent.tsx';
import { Zahlungsleiste } from './Zahlungsleiste.tsx';

export type AssistentSchritt = 1 | 2 | 3 | 4;

const VORMERKUNG_TEXT = {
  VORGEMERKT: 'Eine Mieterhöhung ist vorgemerkt und geht zum Monatswechsel raus.',
  ZUGESTIMMT: 'Die letzte Mieterhöhung wurde akzeptiert.',
  ABGELEHNT: 'Der Mieter hat die letzte Mieterhöhung abgelehnt.',
  KLAGE: 'Die Klage auf Zustimmung läuft.',
} as const;

/** S-22 Einheit mit Mietvertrag; der Mieterhöhungs-Assistent öffnet über den Suchparameter `schritt`. */
export function Einheit({ schritt }: { schritt: AssistentSchritt | undefined }) {
  const { einheitId } = useParams({ strict: false }) as { einheitId: string };
  const navigate = useNavigate();
  const { stand, ladezustand } = useSpiel();
  const sicht = stand ? einheitSicht(stand, einheitId) : null;
  const welt = weltDerApp();

  if (!stand || !sicht) {
    return (
      <div className="max-w-5xl">
        <h1 className="mt-0 text-3xl">Einheit</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Diese Einheit gibt es nicht</p>
            <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Bestand
            </Link>
          </div>
        )}
      </div>
    );
  }

  const zuSchritt = (n: AssistentSchritt) =>
    void navigate({ to: '.', search: { schritt: n }, replace: true });

  return (
    <div className="max-w-3xl">
      <p className="mt-0 mb-1 text-sm">
        <ObjektLink objektId={sicht.objektId} className={textLinkZiel}>
          {objektName(stand, sicht.objektId)}
        </ObjektLink>
      </p>
      <h1 className="mt-0 mb-2 text-3xl">
        {sicht.einheitId.includes('-') ? einheitKurz(sicht.einheitId) : 'Mieter und Miete'}
      </h1>
      {sicht.mvId === null || sicht.kaltmieteCent === null ? (
        <p className="m-0">Diese Einheit ist nicht vermietet. Vermieten kannst du sie im Objekt.</p>
      ) : (
        <>
          <dl className="mt-0 mb-4 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
            <dt className="text-muted">Kaltmiete</dt>
            <dd className="tabular m-0">{euro(sicht.kaltmieteCent, true)}</dd>
            <dt className="text-muted">Vertrag</dt>
            <dd className="m-0">{sicht.vertragsart}</dd>
            <dt className="text-muted">Mietbeginn</dt>
            <dd className="m-0">{monatLang(sicht.beginn as MonthIndex)}</dd>
            <dt className="text-muted">Letzte Erhöhung</dt>
            <dd className="m-0">
              {sicht.letzteErhoehung !== null ? monatLang(sicht.letzteErhoehung) : 'noch nie erhöht'}
            </dd>
            {sicht.rueckstandCent > 0 ? (
              <>
                <dt className="text-muted">Rückstand</dt>
                <dd className="tabular m-0">{euro(sicht.rueckstandCent, true)}</dd>
              </>
            ) : null}
          </dl>
          {sicht.vormerkung ? <p className="mt-0 mb-4">{VORMERKUNG_TEXT[sicht.vormerkung]}</p> : null}
          {schritt === undefined ? (
            <>
              <button type="button" className={knopfPrimaer} onClick={() => zuSchritt(1)}>
                Mieterhöhung prüfen
              </button>
              <Zahlungsleiste reihe={sicht.zahlungen} />
              <Miethistorie
                perioden={sicht.miethistorie}
                vergleichsmieteCent={mietgrenze(stand, welt, sicht.einheitId).vergleichsmieteCent}
              />
            </>
          ) : (
            <Assistent
              stand={stand}
              welt={welt}
              mvId={sicht.mvId}
              schritt={schritt}
              zurueckZu={{ objektId: sicht.objektId, einheitId: sicht.einheitId }}
              zuSchritt={zuSchritt}
            />
          )}
        </>
      )}
    </div>
  );
}
