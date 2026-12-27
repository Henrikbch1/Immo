/**
 * Öffentliche Kostenrahmen für Mängel (ZR, 02 §2.4): Fläche laut Exposé mal Kostensatz je m² mit der Streuung aus der Registry. Damit
 * rechnen Besichtigung und Unterlagen. Der wahre Betrag kommt hier nicht vor: Eine Spanne um ihn hätte bei 0 € verraten, dass
 * kein Mangel da ist (Befund B3).
 */
import { GEWERK_BAUTEILE } from '../angebote/parameter.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import type { Bauteil, BauteilTyp } from '../gebaeude/typen.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';

const EINS = 10_000;

/** Mindest- und Höchstkosten eines Mangels bei dieser Fläche in Cent. */
export function kostenrahmen(code: MangelCode, flaecheM2x100: number): [number, number] {
  const mitte = (pw(`offers.maengel.kosten.${code}`) * flaecheM2x100) / 100;
  const streuung = pw('offers.maengel.kosten.streuung');
  return [Math.floor((mitte * (EINS - streuung)) / EINS), Math.ceil((mitte * (EINS + streuung)) / EINS)];
}

/** Einbaujahre der Bauteile, die du selbst zahlst: Sie stehen in Energieausweis, Rechnungen und Nachweisen. */
export function einbauJahre(
  objektart: Angebot['objektart'],
  bauteile: readonly Pick<Bauteil, 'typ' | 'einbauJahr'>[],
): Partial<Record<BauteilTyp, number>> {
  const jahre: Partial<Record<BauteilTyp, number>> = {};
  for (const typ of GEWERK_BAUTEILE[objektart]) {
    const b = bauteile.find((x) => x.typ === typ);
    if (b) jahre[typ] = b.einbauJahr;
  }
  return jahre;
}

/** Bauteile, die ihre übliche Lebensdauer erreicht haben, das älteste zuerst (gemessen an der Lebensdauer). */
export function ueberaltert(jahre: Partial<Record<BauteilTyp, number>>, monat: MonthIndex): BauteilTyp[] {
  const anteil = (typ: BauteilTyp) =>
    (jahrVon(monat) - (jahre[typ] as number)) / pw(`building.lebensdauer.${typ}`);
  return (Object.keys(jahre) as BauteilTyp[])
    .filter((typ) => anteil(typ) >= 1)
    .sort((a, b) => anteil(b) - anteil(a));
}

/**
 * Spanne für den Sanierungsbedarf allein aus dem Alter: Ist etwas überaltert, kann ein Austausch bis zum Höchstsatz kosten. Sonst
 * bleibt es bei einem kleinen Risiko bis zum Mindestsatz, denn auch Junges kann kaputt sein.
 */
export function spanneAusAlter(
  jahre: Partial<Record<BauteilTyp, number>>,
  flaecheM2x100: number,
  monat: MonthIndex,
): [number, number] {
  const [min, max] = kostenrahmen('GEWERK', flaecheM2x100);
  return [0, ueberaltert(jahre, monat).length > 0 ? max : min];
}
