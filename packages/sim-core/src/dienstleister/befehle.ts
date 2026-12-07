/**
 * Befehle der Delegation (02 §2.7, Z13): Dienstleister für ein Objekt beauftragen und kündigen. Die Befehle ändern nur den
 * Vertrag; Honorar, AP-Wirkung und Fehlerminderung laufen im Monatswechsel (`engine.ts`, `spieler/zeitbudget.ts`).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { delegationOrNull } from '../spieler/delegation.ts';
import { istWaehlbar, neueDelegation } from './logik.ts';

export type DelegationsBefehl = Extract<Befehl, { typ: 'delegieren' | 'delegationKuendigen' }>;

export function delegationsFehler(s: Spielstand, b: DelegationsBefehl): Fehler | null {
  if (!Object.hasOwn(s.objekte, b.objektId))
    return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
  const d = delegationOrNull(s, b.objektId);
  if (b.typ === 'delegieren') {
    if (!istWaehlbar(b.rolle)) return { code: 'ROLLE_UNGUELTIG', params: { rolle: String(b.rolle) } };
    if (d) return { code: 'DELEGATION_EXISTIERT', params: { objektId: b.objektId, rolle: d.rolle } };
    return null;
  }
  if (!d) return { code: 'DELEGATION_UNBEKANNT', params: { objektId: b.objektId } };
  if (d.vertragBis !== undefined && s.uhr.monat <= d.vertragBis)
    return {
      code: 'VERTRAG_LAEUFT',
      params: { objektId: b.objektId, bis: d.vertragBis, mindestMonate: pw('dienstleister.laufzeit.min') },
    };
  return null;
}

export function wendeDelegationsBefehlAn(s: Spielstand, b: DelegationsBefehl): Spielstand {
  if (b.typ === 'delegieren' && istWaehlbar(b.rolle)) {
    return {
      ...s,
      zeit: {
        ...s.zeit,
        delegiert: { ...s.zeit.delegiert, [b.objektId]: neueDelegation(b.rolle, s.uhr.monat) },
      },
    };
  }
  const { [b.objektId]: _weg, ...rest } = s.zeit.delegiert;
  void _weg;
  return { ...s, zeit: { ...s.zeit, delegiert: rest } };
}
