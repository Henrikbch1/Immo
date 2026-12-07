/**
 * Befehle der Steuer (02 §2.13, Z12): Erklärung abgeben, Kaufpreisaufteilung setzen, Variante und Grenzsteuersatz wählen. Die
 * Befehle ändern nur Zustand; Bescheid, Zahlung und Änderung laufen im Monatswechsel (`engine.ts`, B05).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { bodenanteilGueltig } from './aufteilung.ts';
import { eingabeVon, veranlagung } from './jahr.ts';
import { objektOrNull, steuerjahrOrNull } from './select.ts';
import type { Steuerjahr } from './typen.ts';

export type SteuerBefehl = Extract<
  Befehl,
  { typ: 'steuererklaerungAbgeben' | 'kaufpreisaufteilungSetzen' | 'grenzsteuersatzSetzen' }
>;

/** Nachricht „Steuererklärung fällig“ eines Jahres: Id aus Code, Januar des Folgejahres (Monat der Anlage) und Jahr. */
export function faelligId(jahr: number): string {
  return `STEUERERKLAERUNG_FAELLIG-${monthIndex(jahr + 1, 1)}-${jahr}`;
}

/** Hat eine erklärte oder festgesetzte Veranlagung das Objekt schon erfasst? Dann bleibt die Aufteilung unverändert. */
function aufteilungGesperrt(s: Spielstand, objektId: string): boolean {
  return Object.keys(s.steuer.jahre).some((k) => {
    const j = s.steuer.jahre[k] as Steuerjahr;
    return j.status !== 'ERKLAERUNG_OFFEN' && j.objekte.some((o) => o.objektId === objektId);
  });
}

export function steuerFehler(s: Spielstand, b: SteuerBefehl): Fehler | null {
  if (b.typ === 'steuererklaerungAbgeben') {
    const j = Number.isInteger(b.jahr) ? steuerjahrOrNull(s, b.jahr) : undefined;
    if (!j) return { code: 'STEUERJAHR_UNBEKANNT', params: { jahr: String(b.jahr) } };
    if (j.status !== 'ERKLAERUNG_OFFEN')
      return { code: 'STEUERJAHR_STATUS', params: { jahr: j.jahr, status: j.status } };
    if (s.uhr.monat > j.frist) return { code: 'FRIST_ABGELAUFEN', params: { jahr: j.jahr } };
    return null;
  }
  if (b.typ === 'kaufpreisaufteilungSetzen') {
    if (!objektOrNull(s, b.objektId)) return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
    if (!Number.isSafeInteger(b.bodenanteilBp) || !bodenanteilGueltig(b.bodenanteilBp))
      return {
        code: 'BODENANTEIL_UNGUELTIG',
        params: {
          bodenanteilBp: String(b.bodenanteilBp),
          minBp: pw('tax.aufteilung.bodenanteil.min'),
          maxBp: pw('tax.aufteilung.bodenanteil.max'),
        },
      };
    if (aufteilungGesperrt(s, b.objektId))
      return { code: 'AUFTEILUNG_GESPERRT', params: { objektId: b.objektId } };
    return null;
  }
  if (b.variante !== 'A_GRENZSTEUERSATZ' && b.variante !== 'TARIF')
    return { code: 'MODUS_UNGUELTIG', params: { modus: String(b.variante) } };
  const min = pw('tax.est.grenzsteuersatz.min');
  const max = pw('tax.est.grenzsteuersatz.max');
  if (!Number.isSafeInteger(b.grenzsteuersatzBp) || b.grenzsteuersatzBp < min || b.grenzsteuersatzBp > max)
    return {
      code: 'GRENZSTEUERSATZ_UNGUELTIG',
      params: { grenzsteuersatzBp: String(b.grenzsteuersatzBp), minBp: min, maxBp: max },
    };
  return null;
}

export function wendeSteuerBefehlAn(s: Spielstand, b: SteuerBefehl): Spielstand {
  const monat = s.uhr.monat;
  if (b.typ === 'kaufpreisaufteilungSetzen') {
    return {
      ...s,
      steuer: {
        ...s.steuer,
        objekte: {
          ...s.steuer.objekte,
          [b.objektId]: { bodenanteilBp: b.bodenanteilBp, gesetztMonat: monat },
        },
      },
    };
  }
  if (b.typ === 'grenzsteuersatzSetzen') {
    return {
      ...s,
      spieler: {
        ...s.spieler,
        steuer: { ...s.spieler.steuer, variante: b.variante, grenzsteuersatzBp: b.grenzsteuersatzBp },
      },
    };
  }
  const j = s.steuer.jahre[String(b.jahr)] as Steuerjahr;
  const eingabe = eingabeVon(s);
  const v = veranlagung(s, j.jahr, eingabe, monat);
  const neu: Steuerjahr = {
    ...j,
    status: 'ERKLAERT',
    eingabe,
    abgegebenMonat: monat,
    ...v,
    summeVvCent: v.summeVvCent,
  };
  const id = faelligId(j.jahr);
  const n = Object.hasOwn(s.posteingang, id) ? (s.posteingang[id] as Nachricht) : undefined;
  const posteingang =
    n && n.status === 'OFFEN'
      ? {
          ...s.posteingang,
          [id]: { ...n, gelesen: true, gewaehlt: 'abgeben', status: 'ENTSCHIEDEN' as const, stoppt: false },
        }
      : s.posteingang;
  return { ...s, posteingang, steuer: { ...s.steuer, jahre: { ...s.steuer.jahre, [String(j.jahr)]: neu } } };
}
