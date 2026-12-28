/**
 * Inserate und Preisverlauf eines Angebots (Sprint ZP). Reine Ableitung aus dem, was jeder sehen kann: Kanal, Einstellmonat und
 * Preise. Verdecktes (`wahr`, `verkaeufer`) kommt nicht vor, der Typ lässt es nicht zu (INV-09).
 */
import type { Angebot } from '../angebote/typen.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Inserat, Plattform, Preisstand } from './typen.ts';

const EINS = 10_000;

export type AngebotOeffentlich = Pick<
  Angebot,
  'id' | 'kanal' | 'eingestellt' | 'preisCent' | 'preisschritt' | 'preise'
>;

export interface Preisverlauf {
  /** Vom ersten bis zum heutigen Preis. */
  staende: readonly Preisstand[];
  /** Falsch bei Angeboten aus Spielständen vor ZP: Frühere Preise sind dort nicht gespeichert. */
  vollstaendig: boolean;
}

export function preisverlauf(a: AngebotOeffentlich): Preisverlauf {
  const staende = a.preise ?? [{ ab: a.eingestellt, preisCent: a.preisCent }];
  return { staende, vollstaendig: staende.length === a.preisschritt + 1 };
}

/** Preisliste nach einer Senkung im Monat `monat`; der Verlauf beginnt mit dem Preis, der bisher galt. */
export function mitNeuemPreis(
  a: AngebotOeffentlich,
  monat: MonthIndex,
  preisCent: Preisstand['preisCent'],
): Preisstand[] {
  return [...(a.preise ?? [{ ab: a.eingestellt, preisCent: a.preisCent }]), { ab: monat, preisCent }];
}

/**
 * Wo das Angebot steht. Das erste Inserat der Liste ist das älteste: Es nennt den echten Beginn und immer den heutigen Preis.
 * Weitere kommen bis zu einen Monat später, können neu eingestellt sein und nach einer Senkung kurz den alten Preis zeigen.
 * Ohne öffentliches Inserat ist die Liste leer.
 */
export function inserateVon(a: AngebotOeffentlich, seed: string, monat: MonthIndex): Inserat[] {
  if (a.kanal === 'OFFMARKET') return [];
  const r = strom(seed, 'INSERAT', a.id);
  const ja = (k: number, anteilBp: number) => r.zahl(k) * EINS < anteilBp;
  const orte: Plattform[] = [];
  if (a.kanal === 'MAKLER') {
    orte.push('MAKLERSEITE');
    if (ja(0, pw('inserat.makler.portal'))) orte.push('KLINGELSCHILD');
    if (ja(1, pw('inserat.makler.zeitung'))) orte.push('REGIONALZEITUNG');
  } else {
    const portal = ja(0, pw('inserat.privat.portal'));
    const brett = ja(1, pw('inserat.privat.brett')) || !portal;
    if (portal) orte.push('KLINGELSCHILD');
    if (brett) orte.push('SCHWARZES_BRETT');
    // Wer privat verkauft, beginnt mal hier, mal dort.
    if (r.zahl(2) * 2 < 1) orte.reverse();
  }
  const { staende } = preisverlauf(a);
  const vorher = staende.at(-2);
  const geradeGesenkt = vorher !== undefined && staende.at(-1)?.ab === monat;
  return orte.flatMap((plattform, i): Inserat[] => {
    if (i === 0) return [{ plattform, seit: a.eingestellt, preisCent: a.preisCent }];
    const w = strom(seed, 'INSERAT', a.id, plattform);
    const beginn = plusMonate(a.eingestellt, w.ganz(0, pw('inserat.verzug.max'), 0));
    if (beginn > monat) return [];
    const neuAb = plusMonate(beginn, w.ganz(pw('inserat.neu.nach.min'), pw('inserat.neu.nach.max'), 1));
    const neu = w.zahl(2) * EINS < pw('inserat.neu.anteil') && neuAb <= monat;
    const alterPreis = geradeGesenkt && w.zahl(3) * EINS < pw('inserat.preis.verzug');
    return [
      {
        plattform,
        seit: neu ? neuAb : beginn,
        preisCent: alterPreis && vorher ? vorher.preisCent : a.preisCent,
      },
    ];
  });
}
