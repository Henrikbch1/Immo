/** Befehle des Rundgangs (ZR): Blicke kosten nichts, bezahlt ist der Termin. */
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { Fehler } from '../befehle/befehle.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { beende, nachCheckliste, seheAn, seheGenauerHin, streicheAn } from './logik.ts';
import { checklisteBereit } from './select.ts';
import { STELLEN, type Stelle } from './typen.ts';

export type RundgangBefehlDaten =
  /** Eine Stelle ansehen: Das Zeichen steht danach in deiner Akte. */
  | { typ: 'stelleAnsehen'; angebotId: string; stelle: Stelle }
  /** Einmal je Stelle und nur bei einem Zeichen. */
  | { typ: 'genauerHinsehen'; angebotId: string; stelle: Stelle }
  | { typ: 'stelleAnstreichen'; angebotId: string; stelle: Stelle; an: boolean }
  /** Mit `checkliste` arbeitest du den Termin nach deiner Checkliste ab, statt selbst zu gehen. */
  | { typ: 'rundgangBeenden'; angebotId: string; checkliste?: true };

function wissenZu(s: Spielstand, id: string): AngebotsWissen | undefined {
  return Object.hasOwn(s.wissen, id) ? s.wissen[id] : undefined;
}

export function rundgangFehler(s: Spielstand, b: RundgangBefehlDaten): Fehler | null {
  const { angebotId } = b;
  if (!Object.hasOwn(s.angebote, angebotId)) return { code: 'ANGEBOT_UNBEKANNT', params: { angebotId } };
  const r = wissenZu(s, angebotId)?.rundgang;
  if (r?.offenSeit === undefined) return { code: 'KEIN_TERMIN', params: { angebotId } };
  if (b.typ === 'rundgangBeenden') {
    if (b.checkliste && (!checklisteBereit(s) || Object.keys(r.gesehen).length > 0))
      return { code: 'CHECKLISTE_GESPERRT', params: { angebotId } };
    return null;
  }
  const params = { angebotId, stelle: b.stelle };
  if (!STELLEN.includes(b.stelle)) return { code: 'STELLE_UNBEKANNT', params };
  const blick = r.gesehen[b.stelle];
  if (b.typ === 'stelleAnsehen') return blick ? { code: 'STELLE_GESEHEN', params } : null;
  if (!blick) return { code: 'STELLE_UNGESEHEN', params };
  if (blick.stufe === 'UNAUFFAELLIG') return { code: 'STELLE_OHNE_ZEICHEN', params };
  if (b.typ === 'genauerHinsehen' && blick.genauer) return { code: 'STELLE_GESEHEN', params };
  return null;
}

export function wendeRundgangAn(s: Spielstand, b: RundgangBefehlDaten): Spielstand {
  const a = s.angebote[b.angebotId] as Angebot;
  const w = s.wissen[b.angebotId] as AngebotsWissen;
  const seed = s.meta.seed;
  const neu =
    b.typ === 'stelleAnsehen'
      ? seheAn(w, a, b.stelle, seed, s.uhr.monat)
      : b.typ === 'genauerHinsehen'
        ? seheGenauerHin(w, a, b.stelle, seed)
        : b.typ === 'stelleAnstreichen'
          ? streicheAn(w, a, b.stelle, b.an)
          : b.checkliste
            ? nachCheckliste(w, a, seed, s.uhr.monat)
            : beende(w);
  return { ...s, wissen: { ...s.wissen, [a.id]: neu } };
}
