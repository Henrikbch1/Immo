/** Befehle des Telefonats (Z27 T2): Der Anruf kostet Zeit, die Fragen darin nichts mehr. */
import { leeresWissen } from '../akquise/aufdeckung.ts';
import type { Fehler } from '../befehle/befehle.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { type Frage, fragenZu } from './typen.ts';

export type TelefonBefehlDaten =
  | { typ: 'verkaeuferAnrufen'; angebotId: string }
  /** Eine der drei Fragen stellen: Die Antwort steht danach in deiner Akte. */
  | { typ: 'frageStellen'; angebotId: string; frage: Frage };

export function telefonFehler(s: Spielstand, b: TelefonBefehlDaten): Fehler | null {
  const { angebotId } = b;
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) return { code: 'ANGEBOT_UNBEKANNT', params: { angebotId } };
  if (a.status !== 'AKTIV') return { code: 'ANGEBOT_NICHT_AKTIV', params: { angebotId, status: a.status } };
  const t = Object.hasOwn(s.wissen, angebotId) ? s.wissen[angebotId]?.telefonat : undefined;
  if (b.typ === 'verkaeuferAnrufen') return t ? { code: 'SCHON_ANGERUFEN', params: { angebotId } } : null;
  const params = { angebotId, frage: b.frage };
  if (!t) return { code: 'KEIN_ANRUF', params };
  if (!fragenZu(a).includes(b.frage)) return { code: 'FRAGE_UNBEKANNT', params };
  if (t.gefragt.includes(b.frage)) return { code: 'FRAGE_GESTELLT', params };
  return t.gefragt.length < pw('acq.telefon.fragen') ? null : { code: 'FRAGEN_VERBRAUCHT', params };
}

export function wendeTelefonAn(s: Spielstand, b: TelefonBefehlDaten): Spielstand {
  const w = s.wissen[b.angebotId] ?? leeresWissen();
  const t = w.telefonat ?? { monat: s.uhr.monat, gefragt: [] };
  const telefonat = b.typ === 'frageStellen' ? { ...t, gefragt: [...t.gefragt, b.frage] } : t;
  return { ...s, wissen: { ...s.wissen, [b.angebotId]: { ...w, telefonat } } };
}
