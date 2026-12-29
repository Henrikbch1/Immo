/** Sicht auf die Unterlagen (Z25): nur, was du geöffnet hast, und kein Urteil vor dem Abschluss (INV-09). */
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { stapelZu, traegtNach } from './logik.ts';
import type {
  Dokument,
  DokumentArt,
  DokumentStelle,
  DokumentWerte,
  DokumentWissen,
  StellenId,
  StellenUrteil,
} from './typen.ts';

export interface StelleImBlatt {
  id: StellenId;
  variante: number;
  werte: DokumentWerte;
  angestrichen: boolean;
  /** Erst nach dem Abschluss, für deine Anstriche und für Überlesenes, das du schon wissen darfst. */
  aufloesung: { urteil: StellenUrteil; werte: DokumentWerte; ueberlesen: boolean } | null;
}

export interface DokumentSicht {
  art: DokumentArt;
  gelesen: boolean;
  /** null: noch nicht geöffnet. Von einem ungelesenen Dokument kennst du nur die Art. */
  blatt: { kopf: DokumentWerte; stellen: StelleImBlatt[] } | null;
  /** Lernmodus: Zahl der wichtigen Stellen, sobald du das Dokument öffnest. Sinkt nicht beim Anstreichen. */
  wichtig: number | null;
}

export interface DokumenteSicht {
  geliefert: MonthIndex;
  offen: boolean;
  /** false: Deine Checkliste hat den Stapel abgearbeitet. */
  selbst: boolean;
  dokumente: DokumentSicht[];
}

/** Ist der Kauf entschieden, gekauft oder das Angebot weg? Dann ändert ein Hinweis auf Überlesenes nichts mehr (Q27). */
function entschieden(s: Pick<Spielstand, 'angebote' | 'deals'>, angebotId: string): boolean {
  return (
    s.angebote[angebotId]?.status !== 'AKTIV' ||
    Object.values(s.deals).some(
      (d) =>
        d.angebotId === angebotId &&
        (d.status === 'BESTAND' || d.unter === 'BEURKUNDET' || d.unter === 'BEZAHLT'),
    )
  );
}

function aufloesung(x: DokumentStelle, d: DokumentWissen, alles: boolean): StelleImBlatt['aufloesung'] {
  if (d.offen || !d.selbst) return null;
  const da = (id: StellenId) => d.angestrichen.includes(id);
  const ueberlesen = !da(x.id);
  if (ueberlesen && !(alles && x.urteil === 'WICHTIG')) return null;
  const verraet = !alles && x.nurMit !== undefined && !da(x.nurMit);
  return { urteil: verraet ? 'GUT_ZU_WISSEN' : x.urteil, werte: x.loesung ?? {}, ueberlesen };
}

/** Dein Stapel zu einem Angebot; null vor der Lieferung und bei Unterlagen von vor Z25. */
export function dokumenteSicht(
  s: Pick<Spielstand, 'angebote' | 'wissen' | 'deals' | 'meta'>,
  angebotId: string,
): DokumenteSicht | null {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  const w: AngebotsWissen | undefined = Object.hasOwn(s.wissen, angebotId) ? s.wissen[angebotId] : undefined;
  const d = w?.dokumente;
  if (!a || !w || !d) return null;
  const alles = !d.offen && (traegtNach(d) || entschieden(s, angebotId));
  const sicht = (x: Dokument): DokumentSicht => {
    const gelesen = d.gelesen.includes(x.art);
    const sichtbar = gelesen || alles;
    return {
      art: x.art,
      gelesen,
      blatt: sichtbar
        ? {
            kopf: x.kopf,
            stellen: x.stellen.map((y) => ({
              id: y.id,
              variante: y.variante,
              werte: y.werte,
              angestrichen: d.angestrichen.includes(y.id),
              aufloesung: aufloesung(y, d, alles),
            })),
          }
        : null,
      wichtig: sichtbar && traegtNach(d) ? x.stellen.filter((y) => y.urteil === 'WICHTIG').length : null,
    };
  };
  return {
    geliefert: d.geliefert,
    offen: d.offen,
    selbst: d.selbst,
    dokumente: stapelZu(w, a, s.meta.seed).map(sicht),
  };
}

/** Stapel, die du selbst gelesen und abgeschlossen hast. */
export function eigeneStapel(s: Pick<Spielstand, 'wissen'>): number {
  return Object.values(s.wissen).filter(
    (w) => w.dokumente?.selbst && !w.dokumente.offen && w.dokumente.gelesen.length > 0,
  ).length;
}

/** Kannst du Unterlagen nach deiner Checkliste abarbeiten? Erst, wenn du ein paar Stapel selbst gelesen hast. */
export function stapelChecklisteBereit(s: Pick<Spielstand, 'wissen'>): boolean {
  return eigeneStapel(s) >= pw('dokument.checkliste.ab');
}
