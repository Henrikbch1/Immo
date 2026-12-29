import {
  type Monatsbericht as BerichtDaten,
  type Kennzahl,
  type MonthIndex,
  monatsbericht,
  monatsSchluessel,
  offeneEntscheidungen,
  plusMonate,
} from '@immo/sim-core';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { spielStore, useSpiel } from '../../spiel/app.ts';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';
import { titelVon } from '../../texte/kennzahlen.ts';
import { kopfsatz, ursacheText } from './ansicht.ts';
import { Ereignisse } from './Ereignisse.tsx';
import { ErsteMiete } from './ErsteMiete.tsx';
import { Kontobewegung } from './Kontobewegung.tsx';
import { type BerichtSuche, monatAusSchluessel } from './suche.ts';

/** Alle Kennzahlen des Berichts nach Schlüssel, damit die Erklär-Karte verschachtelt antippbar ist. */
function kennzahlenVon(b: BerichtDaten): Record<string, Kennzahl> {
  const alle: Record<string, Kennzahl> = {};
  for (const k of [b.kopf.anfang, b.kopf.delta, b.kopf.ende, ...b.bewegung.map((z) => z.wert)])
    alle[k.schluessel] = k;
  for (const z of b.kennzahlen) {
    alle[z.wert.schluessel] = z.wert;
    alle[z.delta.schluessel] = z.delta;
  }
  return alle;
}

/** S-07 Monatsbericht: „Was ist im Monat passiert?“ Der Monat steht in der URL (`?monat=2026-12`), Archiv per Auswahl. */
export function Monatsbericht({ suche }: { suche: BerichtSuche }) {
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const h1 = useRef<HTMLHeadingElement>(null);
  const [ansage, setAnsage] = useState('');
  const [erklaerung, setErklaerung] = useState<string | null>(null);

  const gewaehlt: MonthIndex | null =
    monatAusSchluessel(suche.monat) ?? (stand ? plusMonate(stand.uhr.monat, -1) : null);
  const monate = useMemo(
    () => (stand ? stand.historie.map((h) => h.monat).sort((a, b) => b - a) : []),
    [stand],
  );
  const bericht = useMemo(
    () => (stand && gewaehlt !== null && monate.includes(gewaehlt) ? monatsbericht(stand, gewaehlt) : null),
    [stand, gewaehlt, monate],
  );

  // Fokus auf die Überschrift, Kopfsatz einmal höflich ansagen (AK-S07-5). Neu setzen, wenn der Monat wechselt.
  const monatKey = bericht?.monat;
  useEffect(() => {
    if (monatKey === undefined) return;
    h1.current?.focus();
    setAnsage(bericht ? kopfsatz(bericht) : '');
  }, [monatKey]);

  if (!stand) {
    return (
      <div className="max-w-5xl">
        <h1 className="mt-0 text-3xl">Monatsbericht</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Noch kein Bericht</p>
            <p className="mt-1 text-muted">
              Der Bericht entsteht, sobald du im Spiel einen Monat abgeschlossen hast.
            </p>
            <Link to="/neu" className={knopfPrimaer}>
              Neues Spiel starten
            </Link>
          </div>
        )}
      </div>
    );
  }

  const offene = offeneEntscheidungen(stand);
  const profi = stand.einstellungen.hilfestufe === 3;
  const wechsle = (schluessel: string) =>
    void navigate({
      to: '/spiel/$spielId/bericht',
      params: { spielId: SPIEL_ID },
      search: { monat: schluessel },
    });

  return (
    <div className="max-w-5xl">
      <p role="status" aria-live="polite" className="sr-only">
        {ansage}
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 ref={h1} tabIndex={-1} className="mt-0 mb-1 text-3xl outline-none">
          Monatsbericht{bericht ? ` ${monatLang(bericht.monat)}` : ''}
        </h1>
        {monate.length > 0 ? (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Archiv</span>
            <select
              className="min-h-11 rounded-bedien border border-border-control bg-raised px-2"
              value={bericht ? monatsSchluessel(bericht.monat) : ''}
              onChange={(e) => wechsle(e.target.value)}
            >
              {bericht ? null : <option value="">Monat wählen</option>}
              {monate.map((m) => (
                <option key={m} value={monatsSchluessel(m)}>
                  {monatLang(m)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {bericht ? (
        <>
          <p className="mt-0 mb-2 text-lg">{kopfsatz(bericht)}</p>
          <ErsteMiete stand={stand} monat={bericht.monat} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 erweitert:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div>
              <Kontobewegung
                key={bericht.monat}
                bericht={bericht}
                tabelleZuerst={profi}
                onErklaeren={setErklaerung}
              />
              <Kennzahlen bericht={bericht} onErklaeren={setErklaerung} />
            </div>
            <div className="mt-8">
              <Ereignisse bericht={bericht} stand={stand} />
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-end gap-3 border-t border-border-decor pt-4">
            <Link to="/einstellungen" className={`${textLink} mr-auto`}>
              Berichtseinstellungen
            </Link>
            <Link to="/spiel/$spielId/finanzen" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
              Kontoauszug ansehen
            </Link>
            {offene[0] ? (
              <NachrichtLink nachrichtId={offene[0].id} className={knopfPrimaer}>
                Zur Entscheidung ({offene.length})
              </NachrichtLink>
            ) : (
              <button
                type="button"
                className={knopfPrimaer}
                onClick={() => spielStore.weiter({ typ: 'MONAT' })}
              >
                Weiter zu {monatLang(plusMonate(stand.uhr.monat, 1))}
              </button>
            )}
          </div>
          <ErklaerKarte
            kennzahlen={kennzahlenVon(bericht)}
            start={erklaerung}
            onClose={() => setErklaerung(null)}
          />
        </>
      ) : (
        <div className="mt-6 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Für diesen Monat gibt es keinen Bericht</p>
          <p className="mt-1 text-muted">
            Berichte entstehen, wenn ein Monat abgeschlossen ist. Schließe mit „Weiter“ deinen ersten Monat
            ab, dann erscheint er hier.
          </p>
        </div>
      )}
    </div>
  );
}

/** Kennzahlen mit Änderung: Wert, Veränderung zum Vormonat, Grund als Link (AK-S07-3); der Rest steht unter „unverändert“. */
function Kennzahlen({ bericht, onErklaeren }: { bericht: BerichtDaten; onErklaeren: (k: string) => void }) {
  const { stand } = useSpiel();
  if (!stand) return null;
  return (
    <section aria-labelledby="kennzahlen-titel" className="mt-10">
      <h2 id="kennzahlen-titel" className="mt-0 mb-2 text-xl">
        Kennzahlen
      </h2>
      {bericht.kennzahlen.length === 0 ? (
        <p className="m-0 text-muted">Keine Kennzahl hat sich gegenüber dem Vormonat verändert.</p>
      ) : (
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Veränderte Kennzahlen gegenüber dem Vormonat</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Kennzahl
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Wert
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Veränderung
              </th>
            </tr>
          </thead>
          {/* Der Grund steht als zweite Zeile über die ganze Breite, sonst läuft die Tabelle auf dem Handy über. */}
          {bericht.kennzahlen.map((z) => (
            <tbody key={z.wert.schluessel} className="border-b border-border-decor align-top">
              <tr>
                <th scope="row" className="pt-2 pr-4 font-[inherit]">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => onErklaeren(z.wert.schluessel)}
                    className="rounded-bedien text-left text-primary underline hover:no-underline"
                  >
                    {titelVon(z.wert.schluessel)}
                  </button>
                </th>
                <td className="tabular pt-2 pr-4 text-right">{euro(z.wert.wert)}</td>
                <td className="tabular pt-2 text-right">{euroMitVorzeichen(z.delta.wert)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="pt-0.5 pb-2 text-sm">
                  <span className="text-muted">Grund: </span>
                  {z.grund.typ === 'NACHRICHT' ? (
                    <NachrichtLink nachrichtId={z.grund.id} className={textLinkZiel}>
                      {ursacheText(z.grund, stand)}
                    </NachrichtLink>
                  ) : (
                    <Link
                      to="/spiel/$spielId/finanzen"
                      params={{ spielId: SPIEL_ID }}
                      className={textLinkZiel}
                    >
                      {ursacheText(z.grund, stand)}
                    </Link>
                  )}
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      )}
      {bericht.unveraendert > 0 ? (
        <p className="mt-2 mb-0 text-sm text-muted">Unverändert: {bericht.unveraendert} Kennzahlen.</p>
      ) : null}
    </section>
  );
}
