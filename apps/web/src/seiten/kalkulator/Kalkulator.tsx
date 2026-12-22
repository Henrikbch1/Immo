import type { Annahmen as EigeneAnnahmen, Hilfestufe, MonthIndex } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { setzePruefsumme } from '../../shell/pruefsumme.ts';
import { BEISPIEL_EINGABE, type KalkulatorEingabe, kalkulatorAnsicht } from './ansicht.ts';
import { Annahmen, ObjektFormular, type Setze } from './Eingaben.tsx';
import { BierdeckelTeil } from './Ergebnis.tsx';
import { Vollkalkulation } from './Vollkalkulation.tsx';
import type { Herkunft } from './vorbelegung.ts';

export type { KalkulatorEingabe } from './ansicht.ts';
export { BEISPIEL_EINGABE, eingabeAusObjekt } from './ansicht.ts';

/**
 * Seite „Bierdeckel & Kalkulator“ (Sprint Z2, Meilenstein M-A): ein Objekt fachlich durchrechnen, mit Rechenweg.
 * `vorbelegung` setzt nur den Startstand der Felder (Z6: Spielobjekt); für ein anderes Objekt neu mounten (key).
 */
export function Kalkulator({
  vorbelegung = BEISPIEL_EINGABE,
  herkunft = {},
  hilfe = 2,
  monat,
  eigeneAnnahmen,
}: {
  vorbelegung?: KalkulatorEingabe;
  /** Herkunft vorbelegter Felder (Spielobjekt), als Text unter dem Feld. */
  herkunft?: Herkunft;
  /** Hilfestufe aus den Einstellungen: 1 Lernmodus, 2 Standard, 3 Profi. */
  hilfe?: Hilfestufe;
  /** Spielmonat (Z20): Grunderwerbsteuer zum Stand des Spiels. */
  monat?: MonthIndex | undefined;
  /** Eigene Annahmen aus dem Kauf-Review (Z20). */
  eigeneAnnahmen?: EigeneAnnahmen | undefined;
}) {
  const [eingabe, setEingabe] = useState(vorbelegung);
  const [offen, setOffen] = useState<string | null>(null);
  const ansicht = useMemo(
    () => kalkulatorAnsicht(eingabe, monat, eigeneAnnahmen),
    [eingabe, monat, eigeneAnnahmen],
  );
  const ergebnis = ansicht.ergebnis;

  const setze: Setze = (feld) => (wert) => setEingabe((alt) => ({ ...alt, [feld]: wert }));
  const erklaere = (k: { schluessel: string }) => () => setOffen(k.schluessel);

  useEffect(() => {
    setzePruefsumme(ergebnis?.hash ?? null);
  }, [ergebnis?.hash]);
  useEffect(() => () => setzePruefsumme(null), []);

  const annahmen = (
    <Annahmen eingabe={eingabe} ansicht={ansicht} setze={setze} hilfe={hilfe} herkunft={herkunft} />
  );

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 text-3xl font-semibold">Bierdeckel &amp; Kalkulator</h1>
      {hilfe === 3 ? null : (
        <p className="max-w-prose text-muted">
          Rechne eine Wohnung in zwei Stufen durch: erst der schnelle{' '}
          <Begriff id="bierdeckelrechnung">Bierdeckel</Begriff>-Filter, dann die Vollkalkulation mit{' '}
          <Begriff id="kaufnebenkosten">Kaufnebenkosten</Begriff>, Rücklagen und{' '}
          <Begriff id="cashflow">Cashflow</Begriff>. Jede Zahl zeigt dir per Klick, wie sie entsteht.
        </p>
      )}

      <ObjektFormular eingabe={eingabe} ansicht={ansicht} setze={setze} hilfe={hilfe} herkunft={herkunft} />

      {ergebnis ? (
        <>
          <BierdeckelTeil e={ergebnis} erklaere={erklaere} />
          <section aria-labelledby="voll" className="mt-10">
            <h2 id="voll" className="text-2xl font-semibold">
              Vollkalkulation
            </h2>
            {annahmen}
            <Vollkalkulation e={ergebnis} land={eingabe.land} erklaere={erklaere} />
          </section>
        </>
      ) : (
        <>
          <p
            role="alert"
            className="mt-6 rounded-blatt border border-critical bg-critical-tint p-4 text-critical"
          >
            Bitte prüfe die markierten Eingaben.
          </p>
          {annahmen}
        </>
      )}

      <p className="mt-8 max-w-prose text-sm text-muted">
        Der Kalkulator rechnet vor Steuern. Abschreibung, Werbungskosten und deine Steuer zeigt das Spiel
        unter Finanzen, Steuern. Für Rate und Tilgungsplan im Detail:{' '}
        <Link to="/rechner/darlehen" className="text-primary underline">
          Darlehensrechner
        </Link>
        .
      </p>

      <ErklaerKarte kennzahlen={ergebnis?.r.kennzahlen ?? {}} start={offen} onClose={() => setOffen(null)} />
    </div>
  );
}
