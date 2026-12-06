/** Befehl `wegAbstimmen` (02 §2.10, Z10): Stimme des Spielers zu einem Beschluss, änderbar bis zur Versammlung. */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import type { Beschluss, Weg } from './typen.ts';

type Abstimmen = Extract<Befehl, { typ: 'wegAbstimmen' }>;

const STIMMEN = ['ZUSTIMMEN', 'ABLEHNEN', 'ENTHALTEN'];

export function wegFehler(s: Spielstand, b: Abstimmen): Fehler | null {
  if (!Object.hasOwn(s.weg, b.wegId)) return { code: 'WEG_UNBEKANNT', params: { wegId: b.wegId } };
  const beschluss = (s.weg[b.wegId] as Weg).beschluesse.find((x) => x.id === b.beschlussId);
  if (!beschluss) return { code: 'BESCHLUSS_UNBEKANNT', params: { beschlussId: b.beschlussId } };
  if (beschluss.ergebnis !== undefined || beschluss.versammlung < s.uhr.monat)
    return { code: 'ABSTIMMUNG_GESCHLOSSEN', params: { beschlussId: b.beschlussId } };
  if (!STIMMEN.includes(b.stimme)) return { code: 'STIMME_UNGUELTIG', params: { stimme: String(b.stimme) } };
  return null;
}

const OPTION = { ZUSTIMMEN: 'zustimmen', ABLEHNEN: 'ablehnen', ENTHALTEN: 'enthalten' } as const;

export function wendeWegBefehlAn(s: Spielstand, b: Abstimmen): Spielstand {
  const weg = s.weg[b.wegId] as Weg;
  const beschluesse = weg.beschluesse.map(
    (x): Beschluss => (x.id === b.beschlussId ? { ...x, spielerStimme: b.stimme } : x),
  );
  const posteingang: Record<string, Nachricht> = { ...s.posteingang };
  for (const [id, n] of Object.entries(s.posteingang)) {
    if (n.code === 'WEG_EINLADUNG' && n.params.beschlussId === b.beschlussId && n.params.wegId === b.wegId) {
      posteingang[id] = {
        ...n,
        gelesen: true,
        gewaehlt: OPTION[b.stimme],
        status: 'ENTSCHIEDEN',
        stoppt: false,
      };
    }
  }
  return { ...s, weg: { ...s.weg, [weg.id]: { ...weg, beschluesse } }, posteingang };
}
