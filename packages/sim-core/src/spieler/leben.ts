/**
 * Dein Leben neben den Immobilien (Z29 T7, 02 §2.7): Gehalt und Lebenshaltung steigen jeden Januar, und manchmal ändert sich deine Lage für
 * einige Monate. Alles hängt an `spieler.leben`. Fehlt es (ältere Spielstände, Szenarien, Challenges, abgeschaltet), bleibt alles gleich.
 */
import type { Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { vpiNiveau } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

const BP = 10_000;

export type LageArt = 'KURZARBEIT' | 'KRANKHEIT' | 'PROBEZEIT' | 'OHNE_AUTO' | 'FREIE_TAGE' | 'AUFTRAG';

/** Eine Zeit, in der etwas anders ist als sonst. */
export interface Lage {
  art: LageArt;
  /** Erster Monat, für den sie gilt: der Monat nach deiner Entscheidung. Der laufende bleibt, wie er ist. */
  ab: MonthIndex;
  /** Letzter Monat, für den sie gilt. */
  bis: MonthIndex;
  /** Kurzarbeit: Du gibst in dieser Zeit weniger aus. */
  sparen?: true;
  /** Krankheit: Jemand vertritt dich, das kostet Geld statt Zeit. */
  hilfe?: true;
}

export interface Leben {
  /** Preisniveau beim Spielstart; daran hängen Beträge in Preisen von damals. */
  vpiStart: number;
  /** Letzte Gehaltsanpassung (am Anfang der Spielstart). */
  angepasst: { monat: MonthIndex; vpiIdx: number };
  /** Laufende und vergangene Lagen, die neueste zuletzt. */
  lagen: Lage[];
}

export const LEBENS_WAHLEN = [
  'STELLE_WECHSELN',
  'KURZARBEIT_SPAREN',
  'KURZARBEIT_WEITER',
  'KRANK_HILFE',
  'KRANK_ALLEIN',
  'AUTO_REPARIEREN',
  'AUTO_OHNE',
  'PRAEMIE_GELD',
  'PRAEMIE_ZEIT',
  'AUFTRAG_ANNEHMEN',
] as const;
export type LebensWahl = (typeof LEBENS_WAHLEN)[number];
export type LebensBefehlDaten = { typ: 'lebensereignis'; wahl: LebensWahl };

/** Zu welchem Katalogeintrag eine Wahl gehört: Ohne offenes Ereignis gibt es nichts zu wählen. */
const EREIGNIS_DER_WAHL: Readonly<Record<LebensWahl, string>> = {
  STELLE_WECHSELN: 'E-P2-stelle',
  KURZARBEIT_SPAREN: 'E-P3-kurzarbeit',
  KURZARBEIT_WEITER: 'E-P3-kurzarbeit',
  KRANK_HILFE: 'E-P4-krankheit',
  KRANK_ALLEIN: 'E-P4-krankheit',
  AUTO_REPARIEREN: 'E-P5-auto',
  AUTO_OHNE: 'E-P5-auto',
  PRAEMIE_GELD: 'E-P6-praemie',
  PRAEMIE_ZEIT: 'E-P6-praemie',
  AUFTRAG_ANNEHMEN: 'E-P7-auftrag',
};

type MitSpieler = Pick<Spielstand, 'spieler'>;

export function neuesLeben(monat: MonthIndex, vpiIdx: number): Leben {
  return { vpiStart: vpiIdx, angepasst: { monat, vpiIdx }, lagen: [] };
}

/** Lagen, die im Monat gelten. Meist keine oder eine; treffen zwei Ereignisse in denselben Monat, gelten beide. */
export function lagenIm(s: MitSpieler, monat: MonthIndex): Lage[] {
  return s.spieler.leben?.lagen.filter((l) => l.ab <= monat && monat <= l.bis) ?? [];
}

/** Neue Stelle: Ab der Zusage bis zum Ende der Probezeit gilt dein Arbeitsverhältnis bei Banken als nicht gesichert. */
export function inProbezeit(s: MitSpieler, monat: MonthIndex): boolean {
  return (
    s.spieler.leben?.lagen.some((l) => l.art === 'PROBEZEIT' && l.ab - 1 <= monat && monat <= l.bis) ?? false
  );
}

/** Kein Ereignis offen und keine Lage läuft oder steht bevor: Platz für das nächste Lebensereignis. */
export function lebenRuhig(s: Pick<Spielstand, 'spieler' | 'ereignisse'>, monat: MonthIndex): boolean {
  if (s.spieler.leben?.lagen.some((l) => monat <= l.bis)) return false;
  const eigene = new Set(Object.values(EREIGNIS_DER_WAHL));
  return !Object.values(s.ereignisse.instanzen).some((i) => i.status === 'OFFEN' && eigene.has(i.katalogId));
}

/** Festes Netto im Monat: dein Gehalt, bei Kurzarbeit oder Krankengeld entsprechend weniger. */
export function nettoNachLageCent(s: MitSpieler, monat: MonthIndex): Cents {
  let cent: number = s.spieler.nettoMonatCent;
  for (const l of lagenIm(s, monat)) {
    const anteil =
      l.art === 'KURZARBEIT'
        ? pw('leben.kurzarbeit.netto')
        : l.art === 'KRANKHEIT'
          ? pw('leben.krankheit.netto')
          : l.art === 'AUFTRAG'
            ? pw('leben.auftrag.netto')
            : BP;
    cent = roundHalfAwayFromZero((cent * anteil) / BP);
  }
  return cents(cent);
}

/** Was deine Lebenshaltung im Monat durch die Lage teurer (+) oder günstiger (−) wird. */
export function lebenshaltungNachLageCent(s: MitSpieler, monat: MonthIndex): Cents {
  const ohneMiete = Math.max(0, s.spieler.lebenshaltungMonatCent - s.spieler.finanzen.wohnkostenMonatCent);
  let cent = 0;
  for (const l of lagenIm(s, monat)) {
    if (l.hilfe) cent += pw('leben.krankheit.hilfe');
    if (l.sparen) cent -= roundHalfAwayFromZero((ohneMiete * pw('leben.sparen.anteil')) / BP);
  }
  return cents(cent);
}

function apEiner(l: Lage): number {
  switch (l.art) {
    case 'KURZARBEIT':
      return l.sparen ? -pw('leben.sparen.ap') : 0;
    case 'KRANKHEIT':
      return l.hilfe ? 0 : -pw('leben.krankheit.ap');
    case 'PROBEZEIT':
      return -pw('leben.stelle.ap');
    case 'OHNE_AUTO':
      return -pw('leben.auto.ap');
    case 'FREIE_TAGE':
      return pw('leben.praemie.ap');
    case 'AUFTRAG':
      return -pw('leben.auftrag.ap');
  }
}

/** Aktionspunkte, die dir die Lage im Monat nimmt (−) oder gibt (+). */
export function apNachLage(s: MitSpieler, monat: MonthIndex): number {
  return lagenIm(s, monat).reduce((a, l) => a + apEiner(l), 0);
}

/** Betrag in Preisen vom Spielstart, auf das heutige Preisniveau gebracht. */
export function heutigerPreisCent(s: Pick<Spielstand, 'spieler' | 'makro'>, startCent: number): Cents {
  const basis = s.spieler.leben?.vpiStart;
  return cents(basis ? roundHalfAwayFromZero((startCent * vpiNiveau(s)) / basis) : startCent);
}

/** Preisniveau seit dem Spielstart in Basispunkten (10.000 = unverändert); 10.000, wenn dein Leben nicht mitläuft. */
export function preisniveauBp(s: Pick<Spielstand, 'spieler' | 'makro'>): number {
  return heutigerPreisCent(s, BP);
}

export interface Jahresanpassung {
  gehaltAltCent: Cents;
  gehaltNeuCent: Cents;
  lebenAltCent: Cents;
  lebenNeuCent: Cents;
  spieler: Spielstand['spieler'];
}

/**
 * Anpassung zum Januar: Die Lebenshaltung folgt den Verbraucherpreisen seit der letzten Anpassung, dein Gehalt den Preisen plus Reallohn mit
 * Streuung und nie unter den alten Betrag. Fallen die Preise, bleibt beides stehen. Der Steuertarif des Spiels steht fest auf 2026; deshalb
 * steigt dein übriges Einkommen für die Steuer nur um den Teil über den Preisen.
 */
export function jahresanpassung(
  s: Pick<Spielstand, 'spieler' | 'makro'>,
  monat: MonthIndex,
  zufall: Zufall,
): Jahresanpassung | null {
  const { leben } = s.spieler;
  if (!leben) return null;
  const monate = monat - leben.angepasst.monat;
  if (monate < pw('leben.gehalt.abstand')) return null;
  const vpiIdx = vpiNiveau(s);
  const preiseBp = Math.max(
    0,
    roundHalfAwayFromZero(((vpiIdx - leben.angepasst.vpiIdx) * BP) / leben.angepasst.vpiIdx),
  );
  const streuung = pw('leben.gehalt.streuung');
  const realBp =
    roundHalfAwayFromZero((pw('leben.gehalt.realJahr') * monate) / 12) + zufall.ganz(-streuung, streuung, 0);
  const gehaltBp = Math.max(0, preiseBp + realBp);
  const mal = (cent: number, plusBp: number) => cents(roundHalfAwayFromZero((cent * (BP + plusBp)) / BP));
  const sp = s.spieler;
  const gehaltNeuCent = mal(sp.nettoMonatCent, gehaltBp);
  const lebenNeuCent = mal(sp.lebenshaltungMonatCent, preiseBp);
  return {
    gehaltAltCent: cents(sp.nettoMonatCent),
    gehaltNeuCent,
    lebenAltCent: cents(sp.lebenshaltungMonatCent),
    lebenNeuCent,
    spieler: {
      ...sp,
      nettoMonatCent: gehaltNeuCent,
      lebenshaltungMonatCent: lebenNeuCent,
      finanzen: { ...sp.finanzen, wohnkostenMonatCent: mal(sp.finanzen.wohnkostenMonatCent, preiseBp) },
      steuer: {
        ...sp.steuer,
        zveUebrigJahrCent: mal(sp.steuer.zveUebrigJahrCent, Math.max(0, gehaltBp - preiseBp)),
      },
      leben: { ...leben, angepasst: { monat, vpiIdx } },
    },
  };
}

export function lebensFehler(s: Spielstand, b: LebensBefehlDaten): Fehler | null {
  const katalogId = Object.hasOwn(EREIGNIS_DER_WAHL, b.wahl) ? EREIGNIS_DER_WAHL[b.wahl] : undefined;
  const offen = Object.values(s.ereignisse.instanzen).some(
    (i) => i.katalogId === katalogId && (i.status === 'OFFEN' || i.standardAusstehend === true),
  );
  if (!s.spieler.leben || !offen)
    return { code: 'LEBENSEREIGNIS_NICHT_OFFEN', params: { wahl: String(b.wahl) } };
  if (b.wahl === 'AUTO_REPARIEREN') {
    const kostenCent = heutigerPreisCent(s, pw('leben.auto.kosten'));
    if (s.konten.giroCent < kostenCent)
      return { code: 'GELD_FEHLT', params: { kostenCent, kontoCent: s.konten.giroCent } };
  }
  return null;
}

/** Prämie, die auf dein Konto kommt, wenn du das Geld nimmst. */
export function praemieCent(s: MitSpieler): Cents {
  return cents(roundHalfAwayFromZero((s.spieler.nettoMonatCent * pw('leben.praemie.anteil')) / BP));
}

/** Netto nach dem Wechsel der Stelle. */
export function nettoNachWechselCent(s: MitSpieler): Cents {
  return cents(roundHalfAwayFromZero((s.spieler.nettoMonatCent * (BP + pw('leben.stelle.plus'))) / BP));
}

function mitLage(
  s: Spielstand,
  art: LageArt,
  monate: number,
  extra: Pick<Lage, 'sparen' | 'hilfe'> = {},
): Spielstand {
  const leben = s.spieler.leben as Leben;
  const ab = plusMonate(s.uhr.monat, 1);
  const lage: Lage = { art, ab, bis: plusMonate(ab, monate - 1), ...extra };
  return { ...s, spieler: { ...s.spieler, leben: { ...leben, lagen: [...leben.lagen, lage] } } };
}

export function wendeLebensBefehlAn(s: Spielstand, b: LebensBefehlDaten): Spielstand {
  switch (b.wahl) {
    case 'STELLE_WECHSELN': {
      const sp = s.spieler;
      const zve = (sp.steuer.zveUebrigJahrCent * (BP + pw('leben.stelle.plus'))) / BP;
      const neu = {
        ...s,
        spieler: {
          ...sp,
          nettoMonatCent: nettoNachWechselCent(s),
          steuer: { ...sp.steuer, zveUebrigJahrCent: roundHalfAwayFromZero(zve) },
        },
      };
      return mitLage(neu, 'PROBEZEIT', pw('leben.stelle.monate'));
    }
    case 'KURZARBEIT_SPAREN':
      return mitLage(s, 'KURZARBEIT', pw('leben.kurzarbeit.monate'), { sparen: true });
    case 'KURZARBEIT_WEITER':
      return mitLage(s, 'KURZARBEIT', pw('leben.kurzarbeit.monate'));
    case 'KRANK_HILFE':
      return mitLage(s, 'KRANKHEIT', pw('leben.krankheit.monate'), { hilfe: true });
    case 'KRANK_ALLEIN':
      return mitLage(s, 'KRANKHEIT', pw('leben.krankheit.monate'));
    case 'AUTO_REPARIEREN':
      return bucheSofort(s, {
        art: 'LEBENSHALTUNG',
        betragCent: -heutigerPreisCent(s, pw('leben.auto.kosten')),
      });
    case 'AUTO_OHNE':
      return mitLage(s, 'OHNE_AUTO', pw('leben.auto.monate'));
    case 'PRAEMIE_GELD':
      return bucheSofort(s, { art: 'GEHALT', betragCent: praemieCent(s) });
    case 'PRAEMIE_ZEIT':
      return mitLage(s, 'FREIE_TAGE', pw('leben.praemie.monate'));
    case 'AUFTRAG_ANNEHMEN':
      return mitLage(s, 'AUFTRAG', pw('leben.auftrag.monate'));
  }
}

export interface LebensFolge {
  /** Einmal sofort aufs Konto (+) oder davon weg (−). */
  einmalCent: Cents;
  nettoVorherCent: Cents;
  nettoNachherCent: Cents;
  lebenVorherCent: Cents;
  lebenNachherCent: Cents;
  /** Aktionspunkte mehr oder weniger je Monat. */
  apMonat: number;
  /** Letzter Monat der Lage; `null`, wenn die Wirkung bleibt oder sofort vorbei ist. */
  bis: MonthIndex | null;
}

/** Was eine Wahl im Monat danach ändert, gemessen am selben Monat ohne sie. Ändert den Spielstand nicht. */
export function lebensFolge(s: Spielstand, wahl: LebensWahl): LebensFolge {
  const m = plusMonate(s.uhr.monat, 1);
  const n = wendeLebensBefehlAn(s, { typ: 'lebensereignis', wahl });
  const vorher = s.spieler.leben?.lagen.length ?? 0;
  const neu = n.spieler.leben?.lagen[vorher];
  const leben = (x: Spielstand) => cents(x.spieler.lebenshaltungMonatCent + lebenshaltungNachLageCent(x, m));
  return {
    einmalCent: cents(n.konten.giroCent - s.konten.giroCent),
    nettoVorherCent: nettoNachLageCent(s, m),
    nettoNachherCent: nettoNachLageCent(n, m),
    lebenVorherCent: leben(s),
    lebenNachherCent: leben(n),
    apMonat: apNachLage(n, m) - apNachLage(s, m),
    bis: neu?.bis ?? null,
  };
}
