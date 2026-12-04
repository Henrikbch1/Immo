import {
  type AngebotSicht,
  AUFDECKUNGSMATRIX,
  type Hilfestufe,
  PRUEF_ARTEN,
  type PruefArt,
  pruefVorschau,
  type Spielstand,
} from '@immo/sim-core';
import { useMemo, useState } from 'react';
import { Dialog } from '../../komponenten/Dialog.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { type BefehlErgebnis, useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { dauerText, fertigText, MERKMAL_NAME, PRUEF_NAME } from './ansicht.ts';

const BEFEHL_TYP = { BESICHTIGUNG: 'besichtigungBuchen', UNTERLAGEN: 'unterlagenAnfordern' } as const;

function deckAuf(art: PruefArt): string {
  const namen = Object.keys(AUFDECKUNGSMATRIX[art]).map((m) => MERKMAL_NAME[m as keyof typeof MERKMAL_NAME]);
  return namen.join(', ');
}

const KURZ_AUFDECKT: Readonly<Record<PruefArt, string>> = {
  BESICHTIGUNG: 'Mikrolage, Wohnfläche und Sanierungsbedarf als Spanne, Verdacht auf Feuchte.',
  UNTERLAGEN: 'Wohnfläche, Ist-Miete, Sanierungsbedarf, Sonderumlage und Baulast mit Beleg.',
};

/**
 * Prüfschritte (S-13): je Schritt Kosten und Dauer im Knopf. Gebucht wird über den Entscheidungsdialog (O-04) mit
 * Folgenvorschau; der Befehl läuft über `useBefehl`.
 */
export function PruefSchritte({
  stand,
  sicht,
  hilfestufe,
}: {
  stand: Spielstand;
  sicht: AngebotSicht;
  hilfestufe: Hilfestufe;
}) {
  const befehl = useBefehl();
  const [offen, setOffen] = useState<PruefArt | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<{ art: PruefArt; text: string } | null>(null);
  // Die Buchungsmeldung gilt nur, solange der Auftrag läuft; danach steht das Ergebnis in der Tabelle.
  const meldungText = meldung && sicht.laufend.some((l) => l.art === meldung.art) ? meldung.text : null;

  const vorschauen = useMemo(
    () => PRUEF_ARTEN.map((a) => pruefVorschau(stand, sicht.id, a)),
    [stand, sicht.id],
  );

  const buche = (art: PruefArt) => {
    const v = vorschauen.find((x) => x.art === art);
    const ergebnis: BefehlErgebnis = befehl({ typ: BEFEHL_TYP[art], angebotId: sicht.id });
    if (!ergebnis.ok) {
      setFehler(FEHLER_TEXTE[ergebnis.fehler.code]);
      return;
    }
    setFehler(null);
    setOffen(null);
    if (v) {
      setMeldung({
        art,
        text: `${PRUEF_NAME[art].name} gebucht. Das Ergebnis kommt ${fertigText(stand.uhr.monat, v.dauerMin, v.dauerMax)} in deinen Posteingang.`,
      });
    }
  };

  const dialogVorschau = vorschauen.find((x) => x.art === offen);
  const giro = stand.konten.giroCent;

  return (
    <section aria-labelledby="pruef-titel">
      <h2 id="pruef-titel" className="mt-0 mb-1 text-xl">
        Prüfen
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Jeder Schritt kostet Geld und Zeit und deckt anderes auf. Gebucht wird erst nach deiner Bestätigung.
      </p>
      <p role="status" className="mt-0 mb-3 min-h-0 max-w-prose font-medium empty:hidden">
        {meldungText}
      </p>
      <ul className="m-0 grid list-none gap-3 p-0 mittel:grid-cols-2">
        {vorschauen.map((v) => {
          const laufend = sicht.laufend.find((l) => l.art === v.art);
          const fertig = sicht.erledigt.find((e) => e.art === v.art);
          const gesperrt = v.fehler !== null;
          const grundId = `pruef-grund-${v.art}`;
          return (
            <li key={v.art} className="rounded-blatt border border-border-decor bg-surface p-4">
              <h3 className="m-0 text-lg font-semibold">{PRUEF_NAME[v.art].name}</h3>
              <p className="mt-1 mb-3 text-muted">{KURZ_AUFDECKT[v.art]}</p>
              {laufend ? (
                <p id={grundId} className="m-0 font-medium">
                  Angefordert, das Ergebnis kommt im {monatLang(laufend.fertig)}.
                </p>
              ) : fertig ? (
                <p id={grundId} className="m-0 font-medium">
                  {fertig.ergebnis === 'FERTIG'
                    ? `${PRUEF_NAME[v.art].erledigt}, Ergebnis im ${monatLang(fertig.fertig)}. Es steht in der Tabelle.`
                    : 'Abgebrochen, weil das Angebot nicht mehr verfügbar war.'}
                </p>
              ) : (
                <>
                  <button
                    type="button"
                    aria-disabled={gesperrt}
                    aria-describedby={gesperrt ? grundId : undefined}
                    onClick={() => {
                      if (gesperrt) return;
                      setFehler(null);
                      setOffen(v.art);
                    }}
                    className={`${knopfPrimaer} flex-col py-2 text-left`}
                  >
                    <span>{PRUEF_NAME[v.art].knopf}</span>
                    <span className="tabular text-sm font-normal">
                      {euro(v.kostenCent, true)}, {dauerText(v.dauerMin, v.dauerMax)}
                    </span>
                  </button>
                  {gesperrt && v.fehler ? (
                    <p id={grundId} className="mt-2 mb-0 text-sm text-muted">
                      {FEHLER_TEXTE[v.fehler.code]}
                    </p>
                  ) : null}
                </>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog
        offen={offen !== null}
        onSchliessen={() => {
          setOffen(null);
          setFehler(null);
        }}
        titel={offen ? `${PRUEF_NAME[offen].knopf}?` : ''}
        fuss={
          offen && dialogVorschau ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              {dialogVorschau.fehler ? (
                <p role="alert" className="m-0 mr-auto text-critical">
                  {FEHLER_TEXTE[dialogVorschau.fehler.code]}
                </p>
              ) : fehler ? (
                <p role="alert" className="m-0 mr-auto text-critical">
                  {fehler}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setOffen(null);
                  setFehler(null);
                }}
                className={knopfUmriss}
              >
                Doch nicht
              </button>
              <button
                type="button"
                aria-disabled={dialogVorschau.fehler !== null}
                onClick={() => {
                  if (dialogVorschau.fehler === null) buche(offen);
                }}
                className={knopfPrimaer}
              >
                {PRUEF_NAME[offen].knopf}
              </button>
            </div>
          ) : null
        }
      >
        {offen && dialogVorschau ? (
          <>
            <p className="mt-0 max-w-prose">
              {offen === 'BESICHTIGUNG'
                ? 'Du schaust dir die Wohnung vor Ort an und schätzt, was du siehst.'
                : 'Du forderst beim Makler die Unterlagen an: Mietverträge, Aufmaß, Nachweise und Protokolle.'}
            </p>
            <p className="mb-4 max-w-prose text-muted">Das deckst du auf: {deckAuf(offen)}.</p>
            <h3 className="mt-0 mb-2 text-lg">Folgen</h3>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              <dt className="text-muted">Kosten</dt>
              <dd className="tabular m-0 font-medium">{euro(dialogVorschau.kostenCent)}</dd>
              <dt className="text-muted">Kontostand vorher</dt>
              <dd className="tabular m-0">{euro(giro)}</dd>
              <dt className="text-muted">Kontostand danach</dt>
              <dd
                className={`tabular m-0 font-medium ${giro - dialogVorschau.kostenCent < 0 ? 'text-critical' : ''}`}
              >
                {euro(giro - dialogVorschau.kostenCent)}
              </dd>
              <dt className="text-muted">Fertig im Monat</dt>
              <dd className="m-0 font-medium">
                {fertigText(stand.uhr.monat, dialogVorschau.dauerMin, dialogVorschau.dauerMax)}
              </dd>
            </dl>
            {hilfestufe === 1 ? (
              <p className="mt-4 mb-0 max-w-prose text-sm text-muted">
                Die Kosten werden sofort gebucht. Das Ergebnis erscheint im Posteingang und in der Tabelle der
                Wohnung. Wenn ein anderer Käufer vorher zuschlägt, bleiben die Kosten trotzdem gebucht.
              </p>
            ) : null}
          </>
        ) : null}
      </Dialog>
    </section>
  );
}
