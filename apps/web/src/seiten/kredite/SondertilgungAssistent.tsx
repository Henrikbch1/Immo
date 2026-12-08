import { type Spielstand, stFrei, stRecht } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { useMemo, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { Pruefschritt } from '../../komponenten/Pruefschritt.tsx';
import { VorherNachher } from '../../komponenten/VorherNachher.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { sondertilgungAnsicht } from './ansicht.ts';
import { SONDERTILGUNG_FEHLER, wirkungSatz } from './texte.ts';

/**
 * Sondertilgung (S-28): Betrag eingeben, Wirkung sofort sehen. Im Jahresrecht kostenlos, darüber nur mit Entschädigung
 * (Erklär-Karte). Unter der Reserve-Schwelle oder mit Entschädigung öffnet sich der Prüfschritt O-05 (AK-S28-4).
 */
export function SondertilgungAssistent({
  stand,
  darlehenId,
  onVorschau,
}: {
  stand: Spielstand;
  darlehenId: string;
  /** Restschuld nach der Eingabe, für die zweite Linie im Diagramm. */
  onVorschau: (restschuldNeuCent: number | null) => void;
}) {
  const fuehreAus = useBefehl();
  const welt = useMemo(() => weltDerApp(), []);
  const [eingabe, setEingabe] = useState('');
  const [pruef, setPruef] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const d = stand.darlehen[darlehenId];
  const betrag = gueltig(eingabe, 1, 100_000_000, false);
  const cent = betrag === null ? 0 : Math.round(betrag * 100);
  const v = useMemo(
    () => (cent > 0 ? sondertilgungAnsicht(stand, darlehenId, cent, welt) : null),
    [stand, darlehenId, cent, welt],
  );
  const daten = v?.ok ? ({ typ: 'sondertilgungVormerken', darlehenId, betragCent: cent } as const) : null;
  const vorschau = useVorschau(daten);
  if (d?.status !== 'AUSGEZAHLT') return null;
  const freiCent = stFrei(d);
  const rechtCent = stRecht(d);

  const setze = (text: string) => {
    setEingabe(text);
    setFehler(null);
    const w = gueltig(text, 1, 100_000_000, false);
    onVorschau(w === null ? null : Math.max(0, d.restschuldCent - Math.round(w * 100)));
  };
  const buchen = () => {
    if (!daten) return;
    const r = fuehreAus(daten);
    if (!r.ok) {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    setPruef(false);
    setEingabe('');
    setFehler(null);
    onVorschau(null);
  };
  const offenePunkte = v
    ? [
        ...(v.unterReserve
          ? [
              {
                text: `Dein Konto liegt danach bei ${euro(v.giroNachherCent, true)} und damit unter deiner Reserve-Schwelle von ${euro(stand.einstellungen.reserveSchwelleCent, true)}.`,
              },
            ]
          : []),
        ...(v.vfeCent > 0
          ? [{ text: `Die Entschädigung von ${euro(v.vfeCent, true)} ist nicht erstattungsfähig.` }]
          : []),
      ]
    : [];

  return (
    <section aria-labelledby="st-titel" className="mt-8 max-w-2xl">
      <h2 id="st-titel" className="mt-0 mb-1 text-xl">
        Sondertilgung
      </h2>
      <p className="mt-0 mb-3 text-muted">
        Du darfst jedes Darlehensjahr {euro(rechtCent, true)} kostenlos zurückzahlen, im Moment sind{' '}
        {euro(freiCent, true)} frei. Alles darüber kostet in der Zinsbindung eine Entschädigung.
      </p>
      <Zahlenfeld
        label="Betrag der Sondertilgung"
        wert={eingabe}
        onChange={setze}
        einheit="€"
        min={1}
        max={100_000_000}
        hinweis={eingabe === '' ? `Frei: ${euro(freiCent, true)}` : undefined}
      />
      <button
        type="button"
        className={`${knopfUmriss} mt-1`}
        onClick={() => setze(formatZahl(Math.floor(freiCent / 100)))}
      >
        Freies Recht ausschöpfen
      </button>
      {v ? (
        <div className="mt-4" aria-live="polite">
          {v.fehler && v.fehler !== 'GELD_FEHLT' ? (
            <p className="m-0 text-critical">{SONDERTILGUNG_FEHLER[v.fehler](v.freiCent || freiCent)}</p>
          ) : (
            <>
              <p className="mt-0 mb-2">{wirkungSatz(v)}</p>
              <dl className="m-0 grid gap-y-1 text-sm sm:grid-cols-[16rem_minmax(0,1fr)]">
                <dt className="text-muted">Restschuld am Ende der Zinsbindung</dt>
                <dd className="tabular m-0">
                  {euro(v.restschuldEndeVorherCent, true)} wird zu {euro(v.restschuldEndeNachherCent, true)}
                </dd>
                <dt className="text-muted">Konto danach</dt>
                <dd className="tabular m-0">{euro(v.giroNachherCent, true)}</dd>
                {v.vfeCent > 0 ? (
                  <>
                    <dt className="text-muted">Entschädigung der Bank</dt>
                    <dd className="tabular m-0">
                      {euro(v.vfeCent, true)} (geschätzt){' '}
                      <ErklaerLink was="Entschädigung" onClick={() => setErklaerung('bank.vfe')} />
                    </dd>
                  </>
                ) : null}
              </dl>
              {v.fehler === 'GELD_FEHLT' ? (
                <p className="mt-2 mb-0 text-critical">{SONDERTILGUNG_FEHLER.GELD_FEHLT(0)}</p>
              ) : null}
            </>
          )}
          {vorschau?.ok && !v.pruefschrittNoetig ? (
            <div className="mt-3">
              <VorherNachher vorschau={vorschau} />
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mt-4">
        <button
          type="button"
          className={knopfPrimaer}
          aria-disabled={!daten}
          onClick={() => {
            if (!daten) return;
            if (v?.pruefschrittNoetig) setPruef(true);
            else buchen();
          }}
        >
          {betrag !== null && daten ? `${euro(cent, true)} zurückzahlen` : 'Sondertilgung buchen'}
        </button>
        {fehler ? <p className="mt-2 mb-0 text-critical">{fehler}</p> : null}
      </div>
      {pruef && v ? (
        <Pruefschritt
          offen
          onSchliessen={() => setPruef(false)}
          frage={`${euro(cent, true)} Sondertilgung zahlen?`}
          zusammenfassung={[
            `Restschuld danach: ${euro(v.restschuldNeuCent, true)}`,
            `Zinsersparnis bis ${monatLang(d.bindungEnde)}: ${euro(v.zinsersparnisCent, true)}`,
            `Konto danach: ${euro(v.giroNachherCent, true)}`,
          ]}
          vorschau={vorschau}
          offenePunkte={offenePunkte}
          aktionText={`${euro(cent, true)} zurückzahlen`}
          onBestaetigen={buchen}
          fehler={fehler}
        />
      ) : null}
      {v?.vfeErklaerung ? (
        <ErklaerKarte
          kennzahlen={{ 'bank.vfe': v.vfeErklaerung }}
          start={erklaerung}
          onClose={() => setErklaerung(null)}
        />
      ) : null}
    </section>
  );
}
