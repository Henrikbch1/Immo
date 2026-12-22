/**
 * Befehl `netzwerkPflegen` (02 §1.4, §2.7): ein Treffen mit einem Kontakt. Es kostet Aktionspunkte und etwas Geld, wirkt sofort
 * auf die Beziehung und geht erst nach einer Pause wieder. Beim ersten Treffen zählen frühere gemeinsame Geschäfte mit.
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { nachTreffen, startBeziehung, zaehleGeschaefte } from './logik.ts';
import { kontaktMoeglich, kontaktOrNull, treffenWiederAb } from './select.ts';
import { type Kontakt, teileKontaktId } from './typen.ts';

export type NetzwerkBefehl = Extract<Befehl, { typ: 'netzwerkPflegen' }>;

export function netzwerkFehler(s: Spielstand, b: NetzwerkBefehl): Fehler | null {
  if (!kontaktMoeglich(s, b.kontaktId))
    return { code: 'KONTAKT_UNBEKANNT', params: { kontaktId: String(b.kontaktId) } };
  const ab = treffenWiederAb(s, kontaktOrNull(s, b.kontaktId));
  if (ab !== null) return { code: 'KONTAKT_PAUSE', params: { kontaktId: b.kontaktId, ab } };
  const kostenCent = pw('player.netzwerk.treffen.kostenCent');
  if (s.konten.giroCent < kostenCent)
    return { code: 'GELD_FEHLT', params: { kostenCent, kontoCent: s.konten.giroCent } };
  return null;
}

export function wendeNetzwerkBefehlAn(s: Spielstand, b: NetzwerkBefehl): Spielstand {
  const teile = teileKontaktId(b.kontaktId);
  if (!teile) return s;
  const monat = s.uhr.monat;
  const alt = kontaktOrNull(s, b.kontaktId);
  const gezaehlt = zaehleGeschaefte(s, b.kontaktId);
  const neu: Kontakt = alt
    ? {
        ...alt,
        beziehung: nachTreffen(alt.beziehung, alt.geschaefte),
        letzterKontakt: monat,
        letztesTreffen: monat,
      }
    : {
        beziehung: startBeziehung(teile.rolle, gezaehlt),
        letzterKontakt: monat,
        letztesTreffen: monat,
        geschaefte: gezaehlt,
        gezaehlt,
      };
  const gebucht = bucheSofort(s, {
    art: 'NETZWERK',
    betragCent: cents(-pw('player.netzwerk.treffen.kostenCent')),
  });
  return { ...gebucht, netzwerk: { kontakte: { ...s.netzwerk?.kontakte, [b.kontaktId]: neu } } };
}
