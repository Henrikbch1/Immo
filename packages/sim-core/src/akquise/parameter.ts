/**
 * Parameter der Aufdeckung (02 §2.4 „Kosten/Dauer“ und Tabelle „Parameter“; ADR 0009). Dauer und Kosten GESCHÄTZT
 * (LR-13, LR-10), Genauigkeit und Erkennungsrate Spielmechanik (DESIGN).
 */
import type { VerkaeuferMotiv } from '../angebote/typen.ts';
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import type { MarktPhase } from '../region/typen.ts';

const QUELLE =
  '02 §2.4 (Kosten/Dauer: Besichtigung 1 Monat, Unterlagen 1 bis 2 Monate); Zahlenwert Annahme Z6';
const STAND = '2026-12-04';

export type AkquiseParameterId =
  | 'acq.dauer.besichtigung'
  | 'acq.dauer.unterlagen.min'
  | 'acq.dauer.unterlagen.max'
  | 'acq.kosten.besichtigung'
  | 'acq.kosten.unterlagen'
  | 'acq.kosten.unterlagen.makler'
  | 'acq.kosten.gutachter'
  | 'acq.dauer.gutachter'
  | 'acq.mfh.gutachter.jeEinheit'
  | 'acq.genauigkeit.unterlagen'
  | 'acq.verhandlung.befund.anteil'
  | 'acq.mfh.unterlagen.jeEinheit'
  | 'acq.mfh.unterlagen.dauerPlus'
  | 'acq.genauigkeit.besichtigung'
  | 'acq.genauigkeit.besichtigung.flaeche'
  | 'acq.genauigkeit.geprueft'
  | 'acq.besichtigung.verdacht.feuchte'
  | 'acq.dauer.notar'
  | 'acq.dauer.faelligkeit.min'
  | 'acq.dauer.faelligkeit.max'
  | 'acq.dauer.knkNachBeurkundung'
  | 'acq.dauer.grundbuch.min'
  | 'acq.dauer.grundbuch.max'
  | `acq.verhandlung.${MarktPhase}.${'min' | 'max'}`
  | `acq.verhandlung.motiv.${VerkaeuferMotiv}`
  | 'acq.verhandlung.verweildauer'
  | 'acq.verhandlung.deckel'
  | 'acq.verhandlung.annahme.min'
  | 'acq.verhandlung.ablehnungsabstand'
  | 'acq.verhandlung.rundung'
  | 'acq.frist.gegenangebot'
  | 'acq.frist.beurkundung'
  | 'acq.wegkauf.verhandlungsBonus'
  | 'acq.verhandlung.runden.zuegig'
  | 'acq.wegkauf.rundenAufschlag'
  | 'acq.wegkauf.rundenFaktorMax';

function p(
  id: AkquiseParameterId,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  o: { luecke?: string; hinweis?: string; quelle?: string } = {},
): [AkquiseParameterId, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: o.quelle ?? QUELLE,
      stand: STAND,
      ...(o.hinweis ? { hinweis: o.hinweis } : {}),
      ...(o.luecke ? { luecke: o.luecke } : {}),
    },
  ];
}

const MATRIX = '02 §2.4 Aufdeckungsmatrix und Parameter acq.genauigkeit.*';

const QUELLE_KAUF = '02 §2.4 „Kosten/Dauer“ und „Verkäuferreaktion“; Zahlenwert Annahme Z7';
const NACHLASS: Record<MarktPhase, [number, number]> = {
  TAL: [300, 1_000],
  KORREKTUR: [200, 700],
  ERHOLUNG: [100, 500],
  BOOM: [0, 300],
  UEBERHITZUNG: [0, 200],
};
const MOTIV_FAKTOR: Record<VerkaeuferMotiv, number> = {
  EILIG: 15_000,
  NORMAL: 10_000,
  FISHING: 5_000,
  ERBE: 12_000,
};

/** Parameter des Kaufprozesses (Z7 T3): Notar, Fälligkeit, Grundbuch, Verhandlung, Fristen. */
function kaufprozessParameter(): [AkquiseParameterId, Parameter][] {
  const k = { quelle: QUELLE_KAUF };
  const liste: [AkquiseParameterId, Parameter][] = [
    p('acq.dauer.notar', 'Dauer bis zum Kaufvertragsentwurf des Notars', 1, 'monate', 'GESCHÄTZT', {
      ...k,
      luecke: 'LR-13',
    }),
    p(
      'acq.dauer.faelligkeit.min',
      'Dauer von der Beurkundung bis zur Kaufpreisfälligkeit, mindestens',
      1,
      'monate',
      'GESCHÄTZT',
      { ...k, luecke: 'LR-13' },
    ),
    p(
      'acq.dauer.faelligkeit.max',
      'Dauer von der Beurkundung bis zur Kaufpreisfälligkeit, höchstens',
      2,
      'monate',
      'GESCHÄTZT',
      { ...k, luecke: 'LR-13' },
    ),
    p(
      'acq.dauer.knkNachBeurkundung',
      'Monate von der Beurkundung bis zur Fälligkeit der Kaufnebenkosten',
      1,
      'monate',
      'GESCHÄTZT',
      {
        ...k,
        luecke: 'LR-13',
        hinweis:
          'Aufgelöst (Q18): Notarrechnung und GrESt-Bescheid kommen etwa einen Monat nach der Beurkundung, also vor oder mit der Kaufpreisfälligkeit (1 bis 2 Monate nach Beurkundung). 02 und 03 sind darauf angeglichen.',
      },
    ),
    p(
      'acq.dauer.grundbuch.min',
      'Monate von der Kaufpreisfälligkeit bis zum Grundbucheintrag, mindestens',
      2,
      'monate',
      'GESCHÄTZT',
      {
        ...k,
        luecke: 'LR-13',
        hinweis:
          'Nur Anzeige im Tracker; Besitz, Nutzen und Lasten gehen mit dem Nutzen-Lasten-Wechsel über, Eigentümer wird man erst mit dem Grundbucheintrag.',
      },
    ),
    p(
      'acq.dauer.grundbuch.max',
      'Monate von der Kaufpreisfälligkeit bis zum Grundbucheintrag, höchstens',
      4,
      'monate',
      'GESCHÄTZT',
      { ...k, luecke: 'LR-13' },
    ),
  ];
  for (const ph of Object.keys(NACHLASS) as MarktPhase[]) {
    const [min, max] = NACHLASS[ph];
    // Tal und Boom nennt 02 §2.4; die Phasen dazwischen sind daraus abgeleitet (Fachprüfung Z7, Befund 20).
    const randphase = ph === 'TAL' || ph === 'BOOM';
    const hinweis = randphase
      ? 'Spanne laut 02 §2.4: Tal 3 bis 10 %, Boom 0 bis 3 %.'
      : 'Zwischen den Spannen für Tal und Boom aus 02 §2.4 abgeleitet.';
    const status = randphase ? 'GESCHÄTZT' : 'ABGELEITET';
    liste.push(
      p(
        `acq.verhandlung.${ph}.min`,
        `Verhandlungsnachlass in der Phase ${ph}, untere Grenze`,
        min,
        'bp',
        status,
        { ...k, luecke: 'LR-14', hinweis },
      ),
      p(
        `acq.verhandlung.${ph}.max`,
        `Verhandlungsnachlass in der Phase ${ph}, obere Grenze`,
        max,
        'bp',
        status,
        { ...k, luecke: 'LR-14' },
      ),
    );
  }
  for (const m of Object.keys(MOTIV_FAKTOR) as VerkaeuferMotiv[]) {
    liste.push(
      p(
        `acq.verhandlung.motiv.${m}`,
        `Faktor auf den Verhandlungsnachlass bei Motiv ${m} (10 000 = 1)`,
        MOTIV_FAKTOR[m],
        'bp',
        'DESIGN',
        { ...k, hinweis: 'Vorschlag Z7.' },
      ),
    );
  }
  liste.push(
    p('acq.verhandlung.verweildauer', 'Zusätzlicher Nachlass je Monat auf dem Markt', 50, 'bp', 'DESIGN', {
      ...k,
      hinweis: 'Vorschlag Z7.',
    }),
    p('acq.verhandlung.deckel', 'Höchster Verhandlungsnachlass insgesamt', 2_500, 'bp', 'DESIGN', {
      ...k,
      hinweis: 'Vorschlag Z7.',
    }),
    p(
      'acq.verhandlung.annahme.min',
      'Annahmewahrscheinlichkeit bei einem Gebot genau auf dem Reservationspreis',
      3_000,
      'bp',
      'DESIGN',
      { ...k, hinweis: 'Steigt linear bis 100 % beim Angebotspreis. Vorschlag Z7.' },
    ),
    p(
      'acq.verhandlung.ablehnungsabstand',
      'Abstand unter dem Reservationspreis, ab dem der Verkäufer ablehnt',
      1_000,
      'bp',
      'DESIGN',
      { ...k, hinweis: 'Vorschlag Z7.' },
    ),
    p(
      'acq.verhandlung.rundung',
      'Gegenangebote werden auf diesen Betrag aufgerundet',
      100_000,
      'cent',
      'DESIGN',
      { ...k, hinweis: 'Vorschlag Z7.' },
    ),
    p(
      'acq.verhandlung.befund.anteil',
      'Anteil belegter Mängelkosten, um den der Verkäufer im Preis nachgibt',
      8_000,
      'bp',
      'GESCHÄTZT',
      {
        ...k,
        luecke: 'LR-14',
        hinweis:
          'Annahme ZF: 02 §2.4 nennt den Nachlass auf den Mängelbarwert, ohne Zahl. Ein Verdacht zählt nicht.',
      },
    ),
    p('acq.frist.gegenangebot', 'Gültigkeit eines Gegenangebots des Verkäufers', 1, 'monate', 'DESIGN', {
      ...k,
      hinweis: 'Vorschlag Z7.',
    }),
    p('acq.frist.beurkundung', 'Zeit für den Notartermin nach dem fertigen Entwurf', 2, 'monate', 'DESIGN', {
      ...k,
      hinweis: 'Danach springt der Verkäufer ab. Vorschlag Z7.',
    }),
    p(
      'acq.wegkauf.verhandlungsBonus',
      'Minderung der Wegkaufrate, solange du verbindlich verhandelst',
      5_000,
      'bp',
      'DESIGN',
      { ...k, hinweis: '02 §2.4: zügiges, verbindliches Auftreten senkt die Rate. Vorschlag Z7.' },
    ),
    p(
      'acq.verhandlung.runden.zuegig',
      'Gebotsrunden, bis zu denen eine Verhandlung als zügig gilt',
      2,
      'anzahl',
      'DESIGN',
      {
        ...k,
        hinweis: '02 §3.2 Verhandlungs-Exploit: Dauerverhandeln kostet Wegkaufrisiko. Vorschlag Z16 T9.',
      },
    ),
    p(
      'acq.wegkauf.rundenAufschlag',
      'Aufschlag auf die Wegkaufrate je Gebotsrunde über der zügigen Zahl',
      2_500,
      'bp',
      'DESIGN',
      { ...k, hinweis: 'Ab der dritten Runde steigt die Rate statt zu sinken. Vorschlag Z16 T9.' },
    ),
    p(
      'acq.wegkauf.rundenFaktorMax',
      'Höchster Faktor auf die Wegkaufrate durch viele Gebotsrunden',
      20_000,
      'bp',
      'DESIGN',
      { ...k, hinweis: 'Deckel: höchstens die doppelte Rate. Vorschlag Z16 T9.' },
    ),
  );
  return liste;
}

export const AKQUISE_PARAMETER = Object.fromEntries([
  p('acq.dauer.besichtigung', 'Dauer Besichtigung inklusive Terminierung', 1, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
  }),
  p('acq.dauer.unterlagen.min', 'Dauer Unterlagen, mindestens', 1, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
  }),
  p('acq.dauer.unterlagen.max', 'Dauer Unterlagen, höchstens', 2, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
    hinweis:
      'Behördenauskünfte und Vorkaufsrecht verzögern; die Dauer wird je Auftrag gleichverteilt gezogen.',
  }),
  p('acq.kosten.besichtigung', 'Kosten einer Besichtigung (Fahrt, Zeit)', 5_000, 'cent', 'GESCHÄTZT', {
    luecke: 'LR-13',
    hinweis: 'Annahme Z6.',
  }),
  p(
    'acq.kosten.unterlagen',
    'Kosten der Unterlagen (Grundbuchauszug, Baulastenauskunft, Behördenauskünfte)',
    15_000,
    'cent',
    'GESCHÄTZT',
    {
      luecke: 'LR-13',
      hinweis:
        'Annahme Z6. Die Gebühren für Grundbuchauszug und Baulastenauskunft sind im Vault nicht belegt (LR-13).',
    },
  ),
  p(
    'acq.kosten.unterlagen.makler',
    'Anteil an den Kosten der Unterlagen, den du bei einem Maklerangebot selbst zahlst',
    0,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-13',
      hinweis:
        'Annahme 08.12.2026 (Nutzerhinweis): Der Makler besorgt Grundbuchauszug, Teilungserklärung, Protokolle und Mietverträge mit Vollmacht des Verkäufers selbst, weil er verkaufen will. Beim Privatverkauf zahlst du die Gebühren selbst.',
    },
  ),
  p(
    'acq.kosten.gutachter',
    'Honorar eines Bausachverständigen für eine Begehung vor dem Kauf (Wohnung)',
    50_000,
    'cent',
    'GESCHÄTZT',
    {
      luecke: 'LR-10',
      hinweis: 'Annahme ZF. Der Vault empfiehlt den Gutachter bei Verdacht, nennt aber kein Honorar.',
    },
  ),
  p('acq.dauer.gutachter', 'Dauer bis zum Bericht des Bausachverständigen', 1, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-13',
  }),
  p(
    'acq.mfh.gutachter.jeEinheit',
    'Begehung eines Mehrfamilienhauses: Zuschlag je weitere Einheit auf das Honorar',
    3_000,
    'bp',
    'GESCHÄTZT',
    { luecke: 'LR-10', hinweis: 'Annahme ZF, gleicher Zuschlag wie bei den Unterlagen.' },
  ),
  p(
    'acq.mfh.unterlagen.jeEinheit',
    'Mieterliste und Mietverträge eines MFH: Zuschlag je weitere Einheit auf die Kosten der Unterlagen',
    3_000,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-83',
      hinweis: 'Annahme Z14: die Prüfung der Mieterliste und der Mietverträge wächst mit der Einheitenzahl.',
    },
  ),
  p(
    'acq.mfh.unterlagen.dauerPlus',
    'Mieterliste und Mietverträge eines MFH: zusätzliche Monate Prüfdauer',
    1,
    'monate',
    'DESIGN',
  ),
  p(
    'acq.genauigkeit.besichtigung',
    'Schätzspanne der Besichtigung für Kosten sichtbarer Mängel, ±',
    2_000,
    'bp',
    'DESIGN',
    { quelle: MATRIX, hinweis: '02 §2.4 nennt für die Besichtigung ±20 %.' },
  ),
  p(
    'acq.genauigkeit.besichtigung.flaeche',
    'Schätzspanne der Besichtigung für die Wohnfläche (grob abgeschritten), ±',
    500,
    'bp',
    'DESIGN',
    { quelle: MATRIX, hinweis: 'Annahme Z6.' },
  ),
  p(
    'acq.genauigkeit.unterlagen',
    'Schätzspanne der Unterlagen für den Sanierungsbedarf (Alter bekannt, Zustand nicht), ±',
    4_000,
    'bp',
    'DESIGN',
    {
      quelle: MATRIX,
      hinweis:
        'ZF: Papier belegt Baujahr und Beschlüsse, den Zustand zeigt erst der Besuch oder der Gutachter.',
    },
  ),
  p(
    'acq.genauigkeit.geprueft',
    'Genauigkeit geprüfter Werte (Unterlage, Mikrolage vor Ort), ±',
    0,
    'bp',
    'DESIGN',
    {
      quelle: MATRIX,
      hinweis:
        'Unterlagen nennen den Wert selbst (Mietvertrag, Aufmaß nach WoFlV); 0 heißt exakt laut Unterlage.',
    },
  ),
  p(
    'acq.besichtigung.verdacht.feuchte',
    'Wahrscheinlichkeit, dass eine Besichtigung vorhandene Feuchte bemerkt (Verdacht)',
    7_000,
    'bp',
    'DESIGN',
    {
      quelle: MATRIX,
      hinweis: 'Annahme Z6. Die Ursache klärt erst ein Gutachter (Matrix: Besichtigung „Verdacht“).',
    },
  ),
  ...kaufprozessParameter(),
]) as Record<AkquiseParameterId, Parameter>;

export interface AkquiseParameter {
  dauerBesichtigung: number;
  dauerUnterlagenMin: number;
  dauerUnterlagenMax: number;
  kostenBesichtigungCent: number;
  kostenUnterlagenCent: number;
  unterlagenMaklerAnteilBp: number;
  kostenGutachterCent: number;
  dauerGutachter: number;
  mfhGutachterJeEinheitBp: number;
  genauigkeitUnterlagenBp: number;
  befundAnteilBp: number;
  mfhUnterlagenJeEinheitBp: number;
  mfhUnterlagenDauerPlus: number;
  genauigkeitBesichtigungBp: number;
  genauigkeitFlaecheBp: number;
  genauigkeitGeprueftBp: number;
  verdachtFeuchteBp: number;
  dauerNotar: number;
  dauerFaelligkeitMin: number;
  dauerFaelligkeitMax: number;
  dauerKnkNachBeurkundung: number;
  dauerGrundbuchMin: number;
  dauerGrundbuchMax: number;
  verweildauerBp: number;
  deckelBp: number;
  annahmeMinBp: number;
  ablehnungsabstandBp: number;
  rundungCent: number;
  fristGegenangebot: number;
  fristBeurkundung: number;
  wegkaufBonusBp: number;
  rundenZuegig: number;
  rundenAufschlagBp: number;
  wegkaufFaktorMaxBp: number;
  nachlassBp: Record<MarktPhase, readonly [min: number, max: number]>;
  motivFaktorBp: Record<VerkaeuferMotiv, number>;
}

function wert(id: AkquiseParameterId): number {
  return AKQUISE_PARAMETER[id].wert;
}

export function akquiseParameter(): AkquiseParameter {
  return {
    dauerBesichtigung: wert('acq.dauer.besichtigung'),
    dauerUnterlagenMin: wert('acq.dauer.unterlagen.min'),
    dauerUnterlagenMax: wert('acq.dauer.unterlagen.max'),
    kostenBesichtigungCent: wert('acq.kosten.besichtigung'),
    kostenUnterlagenCent: wert('acq.kosten.unterlagen'),
    unterlagenMaklerAnteilBp: wert('acq.kosten.unterlagen.makler'),
    kostenGutachterCent: wert('acq.kosten.gutachter'),
    dauerGutachter: wert('acq.dauer.gutachter'),
    mfhGutachterJeEinheitBp: wert('acq.mfh.gutachter.jeEinheit'),
    genauigkeitUnterlagenBp: wert('acq.genauigkeit.unterlagen'),
    befundAnteilBp: wert('acq.verhandlung.befund.anteil'),
    mfhUnterlagenJeEinheitBp: wert('acq.mfh.unterlagen.jeEinheit'),
    mfhUnterlagenDauerPlus: wert('acq.mfh.unterlagen.dauerPlus'),
    genauigkeitBesichtigungBp: wert('acq.genauigkeit.besichtigung'),
    genauigkeitFlaecheBp: wert('acq.genauigkeit.besichtigung.flaeche'),
    genauigkeitGeprueftBp: wert('acq.genauigkeit.geprueft'),
    verdachtFeuchteBp: wert('acq.besichtigung.verdacht.feuchte'),
    dauerNotar: wert('acq.dauer.notar'),
    dauerFaelligkeitMin: wert('acq.dauer.faelligkeit.min'),
    dauerFaelligkeitMax: wert('acq.dauer.faelligkeit.max'),
    dauerKnkNachBeurkundung: wert('acq.dauer.knkNachBeurkundung'),
    dauerGrundbuchMin: wert('acq.dauer.grundbuch.min'),
    dauerGrundbuchMax: wert('acq.dauer.grundbuch.max'),
    verweildauerBp: wert('acq.verhandlung.verweildauer'),
    deckelBp: wert('acq.verhandlung.deckel'),
    annahmeMinBp: wert('acq.verhandlung.annahme.min'),
    ablehnungsabstandBp: wert('acq.verhandlung.ablehnungsabstand'),
    rundungCent: wert('acq.verhandlung.rundung'),
    fristGegenangebot: wert('acq.frist.gegenangebot'),
    fristBeurkundung: wert('acq.frist.beurkundung'),
    wegkaufBonusBp: wert('acq.wegkauf.verhandlungsBonus'),
    rundenZuegig: wert('acq.verhandlung.runden.zuegig'),
    rundenAufschlagBp: wert('acq.wegkauf.rundenAufschlag'),
    wegkaufFaktorMaxBp: wert('acq.wegkauf.rundenFaktorMax'),
    nachlassBp: {
      TAL: [wert('acq.verhandlung.TAL.min'), wert('acq.verhandlung.TAL.max')],
      KORREKTUR: [wert('acq.verhandlung.KORREKTUR.min'), wert('acq.verhandlung.KORREKTUR.max')],
      ERHOLUNG: [wert('acq.verhandlung.ERHOLUNG.min'), wert('acq.verhandlung.ERHOLUNG.max')],
      BOOM: [wert('acq.verhandlung.BOOM.min'), wert('acq.verhandlung.BOOM.max')],
      UEBERHITZUNG: [wert('acq.verhandlung.UEBERHITZUNG.min'), wert('acq.verhandlung.UEBERHITZUNG.max')],
    },
    motivFaktorBp: {
      EILIG: wert('acq.verhandlung.motiv.EILIG'),
      NORMAL: wert('acq.verhandlung.motiv.NORMAL'),
      FISHING: wert('acq.verhandlung.motiv.FISHING'),
      ERBE: wert('acq.verhandlung.motiv.ERBE'),
    },
  };
}
