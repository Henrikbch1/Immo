import type { ReactNode } from 'react';

/**
 * Kennzahl als Zeile eines Kontoauszugs (ADR 0012): Beschriftung links, Betrag rechts in Fira Sans
 * Condensed mit gleich breiten Ziffern, darunter über die ganze Breite Rechenweg oder Veränderung.
 * Gehört in ein `<dl>`.
 */
export function KontoZeile({
  titel,
  wert,
  kritisch = false,
  zusatz,
  wertKlein = false,
  betont = false,
}: {
  titel: ReactNode;
  wert: ReactNode;
  /** Negativer Betrag: Farbe zusätzlich zum Minuszeichen, nie allein. */
  kritisch?: boolean;
  zusatz?: ReactNode;
  /** Für Text statt Betrag (z. B. „Noch kein Monat abgeschlossen“). */
  wertKlein?: boolean;
  /** Hauptzahl eines Blocks (Kontostand): eine Stufe größer. */
  betont?: boolean;
}) {
  return (
    // Die Beschriftung behält ihr längstes Wort. Passt der Betrag nicht mehr daneben (siebenstellig bei 320 px), rutscht er
    // rechtsbündig in die nächste Zeile; Text statt Betrag steht auf schmalen Bildschirmen immer darunter.
    <div className="flex flex-wrap items-baseline gap-x-4 border-b border-border-decor py-3">
      <dt className="flex-1 basis-[min-content] font-medium">{titel}</dt>
      <dd
        className={`m-0 ${wertKlein ? 'basis-full text-base text-muted min-[480px]:basis-auto min-[480px]:text-right' : `ml-auto text-right tabular font-display font-semibold whitespace-nowrap ${betont ? 'text-3xl' : 'text-2xl'}`} ${kritisch ? 'text-critical' : ''}`}
      >
        {wert}
      </dd>
      {zusatz ? <dd className="m-0 mt-1 basis-full text-sm text-muted">{zusatz}</dd> : null}
    </div>
  );
}
