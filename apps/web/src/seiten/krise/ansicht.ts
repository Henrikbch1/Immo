/**
 * Ansichtsmodell der Krise (03 O-08, S-43): Stufe, Zahlen, Optionskarten, Schritte der Bank und die Analyse nach dem
 * Lauf-Ende. Reine Funktionen über den Spielstand, ohne React (INV-10: dieselben Zahlen wie der Kern, nichts gerechnet).
 */
import {
  type Glaeubiger,
  KRISEN_STUFE_NUMMER,
  type KrisenOption,
  type KrisenStufe,
  type KrisenVerlaufEintrag,
  type KrisenZustand,
  krisenOptionen,
  krisenZustand,
  type MonthIndex,
  type OptionId,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { objektName } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';

const NBSP = ' ';

export const STUFE_NAME: Readonly<Record<KrisenStufe, string>> = {
  GRUEN: 'Stabil',
  GELB: 'Frühwarnung',
  ORANGE: 'Angespannt',
  ROT: 'Zahlungen bleiben offen',
  SCHWARZ: 'Darlehen gekündigt oder in Verwertung',
};

export const STUFE_ERKLAERUNG: Readonly<Record<KrisenStufe, string>> = {
  GRUEN: 'Deine Reserve reicht für mindestens sechs Monate.',
  GELB: 'Deine Reserve reicht für drei bis sechs Monate, liegt unter deiner Schwelle oder du nutzt einen kleinen Teil deines Dispos. Noch ist Zeit.',
  ORANGE: 'Du nutzt mehr als die Hälfte deines Dispos oder deine Reserve reicht für weniger als drei Monate.',
  ROT: 'Dein Konto liegt über dem Rahmen der Bank. Was fehlt, bleibt bei Gläubigern offen.',
  SCHWARZ: 'Die Bank hat gekündigt. Es folgt die Verwertung, wenn die Schuld nicht anders beglichen wird.',
};

export const GLAEUBIGER_NAME: Readonly<Record<Glaeubiger, string>> = {
  LEBEN: 'Lebenshaltung',
  BANK: 'Darlehen',
  WEG: 'Hausgeld',
  FINANZAMT: 'Steuern',
  VERSORGER: 'Versicherung und Versorger',
  DL: 'Dienstleister',
};

export interface OptionKarte {
  key: string;
  id: OptionId;
  titel: string;
  beschreibung: string;
  /** Zeilen der Folgenvorschau: Beschriftung und Wert. */
  folgen: Array<{ label: string; wert: string }>;
  status: KrisenOption['status'];
  objektId?: string;
  /** Wie die Option angenommen wird: direkt, mit Darlehen (Stundung) oder mit Objekt (Verkauf). */
  art: 'DIREKT' | 'STUNDUNG' | 'VERKAUF';
}

const OPTION_TITEL: Readonly<Record<OptionId, string>> = {
  STUNDUNG: 'Rate stunden',
  VERKAUF: 'Objekt freihändig verkaufen',
  NEBENJOB: 'Nebenjob annehmen',
  FAMILIENDARLEHEN: 'Familiendarlehen aufnehmen',
};

const OPTION_TEXT: Readonly<Record<OptionId, string>> = {
  STUNDUNG:
    'Die Bank setzt die Raten aus. Die Zinsen laufen weiter und kommen auf die Restschuld. Das verschiebt das Problem, es löst es nicht.',
  VERKAUF:
    'Du verkaufst mit Abschlag, aber ohne Zwang. Im Spiel bringt das mehr als der Verkauf unter Zwang, braucht aber Monate bis zum Vollzug.',
  NEBENJOB: 'Du verdienst für einige Monate zusätzlich. Der Betrag ist klein, entlastet aber jeden Monat.',
  FAMILIENDARLEHEN: 'Du bekommst einen einmaligen Betrag und zahlst ihn in gleichen Raten zurück.',
};

function reichweiteText(h: number | null): string {
  return h === null ? 'unbegrenzt, es gibt keinen Nettoabfluss' : `${formatZahl(h / 100, 1)}${NBSP}Monate`;
}

export function optionsKarten(stand: Spielstand, welt: Welt | null): OptionKarte[] {
  return krisenOptionen(stand, welt).map((o) => {
    const folgen: OptionKarte['folgen'] = [];
    if (o.einmalCent !== 0) folgen.push({ label: 'Einmal auf dem Konto', wert: euro(o.einmalCent, true) });
    if (o.monatseffektCent !== 0)
      folgen.push({
        label: 'Je Monat',
        wert: `${o.monatseffektCent > 0 ? 'entlastet um' : 'belastet mit'} ${euro(Math.abs(o.monatseffektCent), true)}`,
      });
    folgen.push({ label: 'Wirkt ab', wert: monatLang(o.wirkungAb) });
    if (o.verschiebtNur !== undefined)
      folgen.push({ label: 'Verschiebt nur bis', wert: monatLang(o.verschiebtNur) });
    folgen.push({ label: 'Reichweite danach', wert: reichweiteText(o.reichweiteDanachHundert) });
    return {
      key: `${o.id}${o.objektId ? `-${o.objektId}` : ''}`,
      id: o.id,
      titel: o.objektId ? `${OPTION_TITEL[o.id]}: ${objektName(stand, o.objektId)}` : OPTION_TITEL[o.id],
      beschreibung: OPTION_TEXT[o.id],
      folgen,
      status: o.status,
      ...(o.objektId ? { objektId: o.objektId } : {}),
      art: o.id === 'STUNDUNG' ? 'STUNDUNG' : o.id === 'VERKAUF' ? 'VERKAUF' : 'DIREKT',
    };
  });
}

export interface BankSchritt {
  name: string;
  stand: 'erledigt' | 'aktuell' | 'offen';
  monat?: MonthIndex;
}

/** Die Kette der Bank als Schritte mit Stand (03 O-08, Tracker). Ohne Darlehen geht es nur um den Kontorahmen. */
export function bankSchritte(k: KrisenZustand, mitDarlehen = true): BankSchritt[] {
  const reihe = ['NORMAL', 'MAHNUNG', 'KUENDIGUNG', 'VERWERTUNG'] as const;
  const namen = [
    mitDarlehen ? 'Darlehen wird bedient' : 'Konto im Rahmen',
    'Mahnung',
    'Kündigung',
    'Verwertung',
  ];
  const i = reihe.indexOf(k.bankStatus);
  return reihe.map((_, n) => ({
    name: namen[n] as string,
    stand: n < i ? 'erledigt' : n === i ? 'aktuell' : 'offen',
    ...(n === i && n > 0 && k.bankSeit !== undefined ? { monat: k.bankSeit } : {}),
  }));
}

export interface KrisenAnsicht {
  stufe: KrisenStufe;
  stufeNr: 0 | 1 | 2 | 3 | 4;
  name: string;
  erklaerung: string;
  reichweite: string;
  dispoText: string;
  dispoAnteilProzent: number;
  rueckstaende: Array<{ name: string; betrag: string; seit: string }>;
  prioritaet: Glaeubiger[];
  bank: BankSchritt[];
  optionen: OptionKarte[];
  alleEntschieden: boolean;
  lauflende: boolean;
  /** Nichts offen, Konto im Plus, Stufe 0: keine Notwege zeigen, sondern sagen, dass alles in Ordnung ist. */
  ruhig: boolean;
  /** Standardfolge, wenn du nichts tust (Text). */
  nichtsTun: string;
}

export function krisenAnsicht(stand: Spielstand, welt: Welt | null): KrisenAnsicht {
  const k = krisenZustand(stand);
  const giro = stand.konten.giroCent;
  const optionen = optionsKarten(stand, welt);
  const genutzt = Math.max(0, -giro);
  const anteil =
    k.dispoRahmenCent > 0
      ? Math.min(100, Math.round((genutzt * 100) / k.dispoRahmenCent))
      : genutzt > 0
        ? 100
        : 0;
  const mitDarlehen = Object.values(stand.darlehen).some((d) => d.status === 'AUSGEZAHLT');
  const ruhig = k.stufe === 'GRUEN' && k.bankStatus === 'NORMAL' && k.rueckstaende.length === 0 && giro >= 0;
  const ueberRahmen = giro < -k.dispoRahmenCent || k.rueckstaende.length > 0;
  const naechster: Record<string, string> = {
    NORMAL: ruhig
      ? mitDarlehen
        ? 'Du bedienst dein Darlehen, die Bank unternimmt nichts. Erst wenn eine Zahlung offen bleibt oder dein Konto über den Rahmen rutscht, mahnt sie. Danach folgen Kündigung und Verwertung.'
        : 'Du hast kein laufendes Darlehen, die Bank unternimmt nichts. Erst wenn dein Konto über den Rahmen rutscht, mahnt sie.'
      : ueberRahmen
        ? 'Bleibt es bei dieser Lage, mahnt die Bank die offene Zahlung an.'
        : 'Noch mahnt die Bank nicht. Das tut sie erst, wenn dein Konto über den Rahmen rutscht oder eine Zahlung offen bleibt.',
    MAHNUNG:
      'Bleibt es bei dieser Lage, kündigt die Bank das Darlehen, sobald du über alle Optionen entschieden hast.',
    KUENDIGUNG: 'Bleibt es bei dieser Lage, lässt die Bank die beliehenen Objekte verwerten.',
    VERWERTUNG:
      'Die Verwertung läuft. Bleibt das Konto im Minus, endet der Lauf, vereinfacht als Privatinsolvenz.',
  };
  return {
    stufe: k.stufe,
    stufeNr: KRISEN_STUFE_NUMMER[k.stufe],
    name: STUFE_NAME[k.stufe],
    erklaerung: STUFE_ERKLAERUNG[k.stufe],
    reichweite: reichweiteText(k.reichweiteHundert),
    dispoText:
      genutzt > 0
        ? `${euro(genutzt, true)} von ${euro(k.dispoRahmenCent, true)} genutzt`
        : `Rahmen ${euro(k.dispoRahmenCent, true)}, nicht genutzt`,
    dispoAnteilProzent: anteil,
    rueckstaende: k.rueckstaende.map((r) => ({
      name: GLAEUBIGER_NAME[r.gl],
      betrag: euro(r.betragCent, true),
      seit: monatLang(r.seit),
    })),
    prioritaet: k.prioritaet,
    bank: bankSchritte(k, mitDarlehen),
    optionen,
    alleEntschieden: optionen.every((o) => o.status !== 'VERFUEGBAR'),
    lauflende: k.lauflende !== undefined,
    ruhig,
    nichtsTun: naechster[k.bankStatus] as string,
  };
}

/** Banner (O-08): ab Stufe 2 sichtbar, nicht wegklickbar, nur einklappbar. `null` bei Stufe 0 und 1 (dort kein Modal). */
export function krisenBanner(stand: Spielstand): { stufeNr: number; titel: string; text: string } | null {
  const k = krisenZustand(stand);
  if (k.lauflende) {
    return { stufeNr: 5, titel: 'Dein Lauf ist beendet', text: 'Die Krisenanalyse zeigt, wie es dazu kam.' };
  }
  const nr = KRISEN_STUFE_NUMMER[k.stufe];
  if (nr < 2) return null;
  return { stufeNr: nr, titel: STUFE_NAME[k.stufe], text: STUFE_ERKLAERUNG[k.stufe] };
}

export interface ZeitstrahlEintrag {
  monat: MonthIndex;
  art: 'ENTSCHEIDUNG' | 'FOLGE';
  text: string;
}

const EREIGNIS_TEXT: Readonly<Record<string, string>> = {
  STUFE_HOEHER: 'Die Stufe stieg',
  STUFE_NIEDRIGER: 'Die Stufe sank',
  BANK_MAHNUNG: 'Die Bank mahnte',
  BANK_NACHFRIST: 'Die Bank setzte eine Nachfrist',
  BANK_KUENDIGUNG: 'Die Bank kündigte das Darlehen',
  BANK_VERWERTUNG: 'Die Verwertung begann',
  ENTSPANNUNG: 'Die Bank nahm den Druck zurück',
  LAUFENDE: 'Der Lauf endete (im Spiel vereinfacht als Privatinsolvenz)',
};

const BEFEHL_TEXT: Readonly<Record<string, string>> = {
  optionWaehlen: 'Du hast über eine Option entschieden',
  stundungBeantragen: 'Du hast eine Stundung beantragt',
  freihandverkauf: 'Du hast einen Freihandverkauf gestartet',
  prioritaetSetzen: 'Du hast die Zahlungsreihenfolge geändert',
};

/** Zeitstrahl der Krise: deine Entscheidungen und die Folgen, nach Monat geordnet (S-43). */
export function zeitstrahl(stand: Spielstand): ZeitstrahlEintrag[] {
  const k = krisenZustand(stand);
  const aus: ZeitstrahlEintrag[] = [];
  for (const v of k.verlauf) {
    for (const code of (v.ereignis ?? '').split(',').filter(Boolean)) {
      const text = EREIGNIS_TEXT[code];
      if (text)
        aus.push({
          monat: v.monat,
          art: 'FOLGE',
          text: code.startsWith('STUFE_') ? `${text} auf ${STUFE_NAME[v.stufe]}` : text,
        });
    }
  }
  const start = k.ersteWarnung ?? (k.verlauf[0]?.monat as MonthIndex | undefined);
  for (const b of stand.befehlslog) {
    const text = BEFEHL_TEXT[b.typ];
    if (text && (start === undefined || b.monat >= start))
      aus.push({ monat: b.monat, art: 'ENTSCHEIDUNG', text });
  }
  return aus.sort((a, b) => a.monat - b.monat || (a.art === b.art ? 0 : a.art === 'ENTSCHEIDUNG' ? -1 : 1));
}

export interface Lehre {
  titel: string;
  text: string;
}

/** Drei Lehren aus dem Verlauf, sachlich und ohne Schuldzuweisung (03 3.6.3). */
export function lehren(stand: Spielstand): Lehre[] {
  const k = krisenZustand(stand);
  const erste: KrisenVerlaufEintrag | undefined = k.verlauf.find((v) => v.stufe !== 'GRUEN');
  const abgelehnt = Object.values(k.optionen).filter((s) => s === 'ABGELEHNT').length;
  const gewaehlt = Object.values(k.optionen).filter((s) => s === 'GEWAEHLT').length;
  const l: Lehre[] = [];
  l.push({
    titel: 'Reserve und Frühwarnung',
    text: erste
      ? `Die erste Warnung kam im ${monatLang(erste.monat)}, bei einer Reichweite von ${reichweiteText(erste.reichweiteHundert)}. Eine höhere Reserve-Schwelle gibt mehr Vorlauf.`
      : 'Die Krise kam ohne längere Vorwarnung. Eine Reserve-Schwelle über deinem Nettoabfluss gibt dir mehr Vorlauf.',
  });
  l.push({
    titel: 'Optionen früh nutzen',
    text:
      gewaehlt === 0
        ? `Du hast keine Option gewählt${abgelehnt > 0 ? ` und ${abgelehnt} ausdrücklich abgelehnt` : ''}. Der Verkauf wirkt erst nach Monaten, die anderen Wege entlasten sofort, aber nur in kleinen Beträgen. Deshalb zählt der frühe Zeitpunkt.`
        : `Du hast ${gewaehlt} Option${gewaehlt === 1 ? '' : 'en'} gewählt. Der Zeitpunkt entscheidet, wie viel sie ändern: Ein Verkauf wirkt erst nach Monaten, die anderen Wege entlasten sofort, aber nur in kleinen Beträgen.`,
  });
  const mitDarlehen = Object.values(stand.darlehen).some((d) => d.status === 'AUSGEZAHLT');
  l.push(
    mitDarlehen
      ? {
          titel: 'Hebel und Zinsbindung',
          text: 'Hohe Beleihung und auslaufende Zinsbindungen verkleinern deinen Spielraum, wenn der Zins steigt. Stresstests im Szenario-Labor zeigen das, bevor es passiert.',
        }
      : {
          titel: 'Annahmen vorher testen',
          text: 'Leerstand, Mietausfall und Sonderumlagen treffen jeden Bestand. Das Szenario-Labor zeigt, wie weit dein Geld dann reicht, bevor es passiert.',
        },
  );
  return l;
}
