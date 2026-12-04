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
      <table className="tabular w-full border-collapse text-left">
        <caption className="sr-only">Wann welcher Betrag abgeht oder eingeht</caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-1 pr-3 font-medium">
              Wann
            </th>
            <th scope="col" className="py-1 pr-3 font-medium">
              Was
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Betrag
            </th>
          </tr>
        </thead>
        <tbody>
          {t.zahlungen.map((z) => (
            <tr key={z.id} className="border-b border-border-decor align-top">
              <td className="py-2 pr-3">{z.zeit}</td>
              <td className="py-2 pr-3">{z.text}</td>
              <td className="py-2 text-right">{euroMitVorzeichen(z.betragCent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
