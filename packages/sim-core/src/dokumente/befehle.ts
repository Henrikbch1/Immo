/** Befehle der Unterlagen (Z25): Lesen kostet nichts, bezahlt ist die Anforderung. */
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { Fehler } from '../befehle/befehle.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { lese, schliesseAb, stapelNachCheckliste, stapelZu, streicheStelleAn } from './logik.ts';
import { stapelChecklisteBereit } from './select.ts';
import type { DokumentArt, StellenId } from './typen.ts';

export type DokumentBefehlDaten =
  /** Ein Dokument öffnen: Ab jetzt weißt du, was darin steht. */
  | { typ: 'dokumentLesen'; angebotId: string; art: DokumentArt }
  | { typ: 'dokumentAnstreichen'; angebotId: string; stelle: StellenId; an: boolean }
  /** Mit `checkliste` arbeitest du den Stapel nach deiner Checkliste ab, statt selbst zu lesen. */
  | { typ: 'dokumenteAbschliessen'; angebotId: string; checkliste?: true };

export function dokumentFehler(s: Spielstand, b: DokumentBefehlDaten): Fehler | null {
  const { angebotId } = b;
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) return { code: 'ANGEBOT_UNBEKANNT', params: { angebotId } };
  const w = Object.hasOwn(s.wissen, angebotId) ? s.wissen[angebotId] : undefined;
  if (!w?.dokumente?.offen) return { code: 'KEIN_STAPEL', params: { angebotId } };
  const { gelesen } = w.dokumente;
  if (b.typ === 'dokumenteAbschliessen') {
    if (b.checkliste)
      return stapelChecklisteBereit(s) && gelesen.length === 0
        ? null
        : { code: 'CHECKLISTE_GESPERRT', params: { angebotId } };
    return gelesen.length > 0 ? null : { code: 'DOKUMENT_UNGELESEN', params: { angebotId } };
  }
  const st = stapelZu(w, a, s.meta.seed);
  if (b.typ === 'dokumentLesen') {
    const params = { angebotId, art: b.art };
    if (!st.some((d) => d.art === b.art)) return { code: 'DOKUMENT_UNBEKANNT', params };
    return gelesen.includes(b.art) ? { code: 'DOKUMENT_GELESEN', params } : null;
  }
  const params = { angebotId, stelle: b.stelle };
  const d = st.find((x) => b.stelle.startsWith(`${x.art}.`));
  // Zuerst die Frage nach dem Öffnen: Der Fehler verrät nicht, ob die Stelle in einem ungelesenen Dokument steht.
  if (d && !gelesen.includes(d.art)) return { code: 'DOKUMENT_UNGELESEN', params };
  return d?.stellen.some((x) => x.id === b.stelle) ? null : { code: 'STELLE_UNBEKANNT', params };
}

export function wendeDokumentAn(s: Spielstand, b: DokumentBefehlDaten): Spielstand {
  const a = s.angebote[b.angebotId] as Angebot;
  const w = s.wissen[b.angebotId] as AngebotsWissen;
  const seed = s.meta.seed;
  const neu =
    b.typ === 'dokumentLesen'
      ? lese(w, b.art)
      : b.typ === 'dokumentAnstreichen'
        ? streicheStelleAn(w, a, b.stelle, b.an, seed)
        : b.checkliste
          ? stapelNachCheckliste(w, a, seed, s.uhr.monat).wissen
          : schliesseAb(w, a, seed, s.uhr.monat);
  return { ...s, wissen: { ...s.wissen, [a.id]: neu } };
}
