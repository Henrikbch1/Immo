import { type AngebotSicht, type Hilfestufe, regionSicht, type Spielstand } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { Streifen } from '../../komponenten/diagramme/Streifen.tsx';
import { weltDerApp } from '../../spiel/welt.ts';
import type { MarktZeile } from '../markt/ansicht.ts';
import { type Mietvergleich as Daten, mietvergleich } from '../markt/mietvergleich.ts';
import { euroGanz } from '../markt/plattformen.ts';

/** Ab diesem Abstand ist von Luft nach oben oder unten die Rede, wie in der Marktliste. */
const NENNENSWERT_BP = 500;

const jeM2 = (cent: number) => `${formatEuro(cent)} je m²`;

/** „9,27 € je m², 11 % weniger als in Hannover üblich.“ */
export function mieteSatz(v: Daten, ort: string): string {
  const abstand = Math.abs(v.abstandBp);
  const lage =
    abstand < 100
      ? `etwa so viel wie in ${ort} üblich`
      : `${formatProzentAusBp(abstand, 0)} ${v.abstandBp < 0 ? 'weniger' : 'mehr'} als in ${ort} üblich`;
  return `${jeM2(v.mieteJeM2Cent)}, ${lage}${v.geprueft ? '' : ', nach Angaben im Exposé'}.`;
}

/** Was der Abstand für dich heißt: Luft nach oben mit ihrer Grenze oder ein Risiko beim nächsten Mieterwechsel. */
export function mieteFolge(v: Daten): string {
  const betrag = euroGanz(Math.abs(v.spielraumCent));
  if (v.abstandBp <= -NENNENSWERT_BP)
    return `Zum üblichen Preis vermietet wären es etwa ${betrag} mehr im Monat. Im laufenden Vertrag geht das nur in Schritten, dort höchstens ${formatProzentAusBp(v.kappungBp, 0)} in drei Jahren.`;
  if (v.abstandBp >= NENNENSWERT_BP)
    return `Zieht der Mieter aus, musst du mit etwa ${betrag} weniger im Monat rechnen.`;
  return 'Viel Luft nach oben ist hier nicht, dafür ist auch ein Mieterwechsel kein großes Risiko.';
}

/** Miete je m² gegen das Übliche der Region und gegen die anderen Angebote (ZP2 T5). */
export function Mietvergleich({
  stand,
  sicht,
  z,
  andere,
  hilfestufe,
}: {
  stand: Spielstand;
  sicht: AngebotSicht;
  z: MarktZeile;
  andere: readonly MarktZeile[];
  hilfestufe: Hilfestufe;
}) {
  const welt = weltDerApp();
  const v = mietvergleich(sicht, regionSicht(stand, welt, sicht.regionId), welt, stand.uhr.monat);
  const vermietet = andere.filter((x) => x.mieteJeM2Cent > 0);
  return (
    <section aria-labelledby="miete-titel" className="min-w-0">
      <h2 id="miete-titel" className="mt-0 mb-1 text-xl">
        Miete im Vergleich
      </h2>
      {v === null ? (
        <p className="m-0 max-w-prose text-muted">
          Das Objekt steht leer. Eine Miete zum Vergleichen gibt es nicht.
        </p>
      ) : (
        <>
          <p className="mt-0 mb-3 max-w-prose">{mieteSatz(v, z.regionName)}</p>
          {vermietet.length > 0 ? (
            <Streifen
              andere={vermietet.map((x) => ({
                id: x.id,
                wert: x.mieteJeM2Cent,
                text: `${x.titel}: ${jeM2(x.mieteJeM2Cent)}`,
              }))}
              eigen={{ id: z.id, wert: v.mieteJeM2Cent, text: `${z.titel}: ${jeM2(v.mieteJeM2Cent)}` }}
              mitte={v.ueblichJeM2Cent}
              mitteName="üblich"
              format={(w) => formatEuro(w)}
              beschreibung={`Mieten je Quadratmeter. ${mieteSatz(v, z.regionName)} Üblich sind ${jeM2(v.ueblichJeM2Cent)}.`}
            />
          ) : null}
          <p className="mt-2 mb-0 max-w-prose">
            {mieteFolge(v)}
            {v.leer > 0
              ? ` Gerechnet ist nur mit den vermieteten Wohnungen, ${v.leer === 1 ? 'eine steht' : `${v.leer} stehen`} leer.`
              : ''}
          </p>
          {hilfestufe !== 3 ? (
            <p className="mt-3 mb-0 max-w-prose text-muted">
              Üblich ist der Durchschnitt neuer Mieten in {z.regionName}
              {v.ueblichGeschaetzt ? ', geschätzt' : ''}. Lage, Zustand und Größe stecken nicht darin.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
