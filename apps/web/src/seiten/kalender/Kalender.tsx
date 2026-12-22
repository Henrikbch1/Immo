import { useNavigate } from '@tanstack/react-router';
import { PortionsEnde, usePortion } from '../../komponenten/Portion.tsx';
import { useSpiel } from '../../spiel/app.ts';
import { objektName } from '../../spiel/namen.ts';
import { ersteEintraege, type KalenderSuche, kalenderAnsicht, type MonatsGruppe } from './ansicht.ts';
import { FristenListe } from './FristenListe.tsx';

const feld =
  'min-h-11 rounded-bedien border border-border-control bg-raised px-3 text-fg focus-visible:outline-2';

/** Die nächsten Fristen zuerst; was später kommt, holst du dir dazu. */
function Portionsweise({ gruppen, gesamt }: { gruppen: readonly MonatsGruppe[]; gesamt: number }) {
  const { sichtbar, mehr } = usePortion(gesamt);
  return (
    <>
      <FristenListe gruppen={ersteEintraege(gruppen, sichtbar)} />
      <PortionsEnde sichtbar={sichtbar} gesamt={gesamt} was="Einträgen" onMehr={mehr} />
    </>
  );
}

/** S-40 Kalender „Demnächst“: Fristen und Termine aus Vermietung, Abrechnung, Gemeinschaft und Finanzierung. */
export function Kalender({ suche }: { suche: KalenderSuche }) {
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const a = stand ? kalenderAnsicht(stand, suche) : null;
  const setze = (neu: KalenderSuche) => void navigate({ to: '.', search: neu as never, replace: true });

  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Demnächst</h1>
      <p className="mt-0 mb-4 max-w-prose text-lg">
        Fristen und Termine, die auf dich zukommen. Verpasste Fristen kosten Geld, deshalb stehen sie hier
        früh.
      </p>
      {!a ? (
        ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : null
      ) : a.leer ? (
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch keine Fristen</p>
          <p className="mt-1 mb-0 max-w-prose text-muted">
            Sobald du eine Wohnung gekauft, vermietet oder finanziert hast, erscheinen hier die
            Abrechnungsfristen, Versammlungen, Zinsbindungen und Termine deiner Mieter.
          </p>
        </div>
      ) : (
        <>
          <form
            className="mb-2 flex flex-wrap items-end gap-4"
            aria-label="Filter für den Kalender"
            onSubmit={(e) => e.preventDefault()}
          >
            <label className="flex flex-col gap-1 text-sm">
              Art
              <select
                className={feld}
                value={suche.art ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setze({
                    ...(v ? { art: v as never } : {}),
                    ...(suche.objekt ? { objekt: suche.objekt } : {}),
                  });
                }}
              >
                <option value="">Alle Arten</option>
                {a.arten.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.titel} ({x.anzahl})
                  </option>
                ))}
              </select>
            </label>
            {a.objekte.length > 1 ? (
              <label className="flex flex-col gap-1 text-sm">
                Objekt
                <select
                  className={feld}
                  value={suche.objekt ?? ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    setze({ ...(suche.art ? { art: suche.art } : {}), ...(v ? { objekt: v } : {}) });
                  }}
                >
                  <option value="">Alle Objekte</option>
                  {a.objekte.map((o) => (
                    <option key={o} value={o}>
                      {stand ? objektName(stand, o) : o}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </form>
          <p role="status" aria-live="polite" className="mt-0 mb-2 text-sm text-muted">
            {a.gesamt === 1 ? '1 Eintrag' : `${a.gesamt} Einträge`}
          </p>
          {a.gesamt === 0 ? (
            <p className="max-w-prose">
              Mit diesem Filter gibt es keine Einträge. Wähle eine andere Art oder alle Objekte.
            </p>
          ) : (
            <Portionsweise key={JSON.stringify(suche)} gruppen={a.gruppen} gesamt={a.gesamt} />
          )}
        </>
      )}
    </div>
  );
}
