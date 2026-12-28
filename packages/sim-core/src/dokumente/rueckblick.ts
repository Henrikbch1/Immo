/**
 * Rückblick auf die Unterlagen (Z25 T10): Kommt ein Mangel nach dem Kauf heraus, sagt das Spiel, ob und wo er im Papier stand und was du
 * mit der Stelle gemacht hattest. Den Satz schreibt die Oberfläche.
 */
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import { stapelZu } from './logik.ts';
import type { DokumentStelle, StellenId } from './typen.ts';

/**
 * `NICHT_ABGESCHLOSSEN`: angestrichen, aber der Stapel lag beim Kauf noch offen, also zählte es nicht.
 * `NICHT_GEOEFFNET`: Das Dokument lag da. `UEBERLESEN`: geöffnet, aber nicht angestrichen.
 */
export type PapierStand = 'NICHT_GEOEFFNET' | 'UEBERLESEN' | 'NICHT_ABGESCHLOSSEN' | 'ANGESTRICHEN';

export interface PapierFund {
  stand: PapierStand;
  stelle: StellenId;
  /** Tagesordnungspunkt im Protokoll oder Nummer der Einheit in der Mieterliste; sonst 0. */
  nr: number;
}

function belegt(x: DokumentStelle, code: MangelCode): boolean {
  return (
    x.beitrag?.some(
      (b) =>
        (b.art === 'BEFUND' && b.code === code) ||
        (b.art === 'EINHEIT' && code === 'MIETRUECKSTAND' && b.rueckstandCent > 0),
    ) ?? false
  );
}

/** Wo der Mangel in deinen Unterlagen stand; null, wenn du keine hattest oder er nicht darin stand. */
export function papierZu(
  w: AngebotsWissen | undefined,
  a: Angebot | undefined,
  seed: string,
  code: MangelCode,
): PapierFund | null {
  const d = w?.dokumente;
  if (!w || !d || !a) return null;
  for (const dokument of stapelZu(w, a, seed)) {
    const i = dokument.stellen.findIndex((x) => belegt(x, code));
    const x = dokument.stellen[i];
    if (!x) continue;
    const da = d.angestrichen.includes(x.id);
    return {
      stand: da
        ? d.offen
          ? 'NICHT_ABGESCHLOSSEN'
          : 'ANGESTRICHEN'
        : d.gelesen.includes(dokument.art)
          ? 'UEBERLESEN'
          : 'NICHT_GEOEFFNET',
      stelle: x.id,
      nr: dokument.art === 'PROTOKOLL' ? i + 1 : Number(x.werte.nr ?? 0),
    };
  }
  return null;
}
