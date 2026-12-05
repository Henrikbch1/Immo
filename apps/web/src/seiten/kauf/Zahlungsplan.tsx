import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import type { TrackerAnsicht } from './ansicht.ts';

/** Zahlungsplan mit Liquidität danach (03 S-19, AK-S19-4): Bandbreite je Zahlung, Warnung unter der Reserve. */
export function Zahlungsplan({ t }: { t: TrackerAnsicht }) {
  if (t.zahlungen.length === 0) {
    return (
      <section aria-labelledby="zahlungsplan-titel">
        <h2 id="zahlungsplan-titel" className="mt-0 mb-2 text-xl">
          Zahlungsplan
        </h2>
        <p className="m-0 text-muted">
          {t.phase === 'ABGEBROCHEN' || t.phase === 'VERLOREN'
            ? 'Für diesen Kauf fließt kein Geld mehr.'
            : 'Der Zahlungsplan erscheint, sobald ihr euch auf einen Preis geeinigt habt.'}
        </p>
      </section>
    );
  }
  return (
    <section aria-labelledby="zahlungsplan-titel">
      <h2 id="zahlungsplan-titel" className="mt-0 mb-2 text-xl">
        Zahlungsplan
      </h2>
      {/* Liste statt Tabelle: Wann und Was stehen über dem Betrag, sodass nichts bei 320 px abgeschnitten wird. */}
      <ul aria-label="Wann welcher Betrag abgeht oder eingeht" className="tabular m-0 list-none p-0">
        {t.zahlungen.map((z) => (
          <li key={z.id} className="border-b border-border-decor py-2">
            <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-medium">{z.text}</span>
              <span className="text-right">{euroMitVorzeichen(z.betragCent)}</span>
            </p>
            <p className="m-0 text-sm text-muted">{z.zeit}</p>
          </li>
        ))}
      </ul>
      {t.liquiditaetDanachCent !== null ? (
        <p className="tabular mt-3 mb-0">
          <span className="font-medium">Kontostand danach:</span> {euro(t.liquiditaetDanachCent, true)}.{' '}
          {t.unterReserve
            ? `Das ist weniger als deine Reserve von ${euro(t.reserveCent, true)}. Ein Puffer fehlt, falls etwas Unerwartetes kommt.`
            : `Deine Reserve von ${euro(t.reserveCent, true)} bleibt erhalten.`}
        </p>
      ) : null}
    </section>
  );
}
