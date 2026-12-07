/**
 * Befehle des Debriefs (03 S-36, O-09, Z12): später fortsetzen, überspringen und den Vorsatz speichern. Überspringen wird nie
 * bestraft: der Debrief bleibt abrufbar und lässt sich fortsetzen (AK-O09-2). Ein Vorsatz schließt den Debrief ab und erscheint
 * im nächsten Debrief unter „Was war geplant?“ (AK-S36-4).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { jahresabschlussOrNull } from './jahresabschluss.ts';
import type { JahresabschlussZustand } from './jahresabschlussTypen.ts';

export type DebriefBefehl = Extract<
  Befehl,
  { typ: 'debriefPausieren' | 'debriefUeberspringen' | 'vorsatzSpeichern' }
>;

/** Letzte Karte der Sequenz (0 bis 4: Zahlen, geplant, passiert, Raster, Vorsatz). */
export const LETZTE_KARTE = 4;

export function debriefFehler(s: Spielstand, b: DebriefBefehl): Fehler | null {
  const z = jahresabschlussOrNull(s, b.jahr);
  if (!z || z.bereitMonat > s.uhr.monat)
    return { code: 'JAHRESABSCHLUSS_UNBEKANNT', params: { jahr: String(b.jahr) } };
  if (b.typ === 'debriefPausieren' && (!Number.isInteger(b.karte) || b.karte < 0 || b.karte > LETZTE_KARTE))
    return { code: 'KARTE_UNGUELTIG', params: { karte: String(b.karte) } };
  if (b.typ === 'vorsatzSpeichern') {
    const t = typeof b.vorsatz === 'string' ? b.vorsatz.trim() : '';
    if (t.length === 0 || t.length > pw('debrief.vorsatz.zeichen'))
      return { code: 'VORSATZ_UNGUELTIG', params: { max: pw('debrief.vorsatz.zeichen') } };
  }
  return null;
}

export function wendeDebriefBefehlAn(s: Spielstand, b: DebriefBefehl): Spielstand {
  const z = jahresabschlussOrNull(s, b.jahr) as JahresabschlussZustand;
  // Ein abgeschlossener Rückblick bleibt es: erneutes Pausieren oder Überspringen ändert nichts.
  if (z.debrief === 'ABGESCHLOSSEN' && b.typ !== 'vorsatzSpeichern') return s;
  const neu: JahresabschlussZustand =
    b.typ === 'debriefPausieren'
      ? { ...z, debrief: 'OFFEN', karte: b.karte }
      : b.typ === 'debriefUeberspringen'
        ? { ...z, debrief: 'UEBERSPRUNGEN' }
        : {
            ...z,
            debrief: 'ABGESCHLOSSEN',
            karte: LETZTE_KARTE,
            vorsatz: b.vorsatz.trim(),
            vorsatzMonat: b.monat,
          };
  return { ...s, jahresabschluss: { ...s.jahresabschluss, [String(b.jahr)]: neu } };
}
