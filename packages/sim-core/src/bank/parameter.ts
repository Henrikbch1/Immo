/**
 * Parameter der Bank (02 §2.6, research/10 §2.3 bis §2.5; ADR 0009). Zwei Profile: A „2021“ (leicht, historisch) und
 * B „2026“ (Standard). Spannen stehen als `.min`/`.max`; die Banken des Spiels ziehen ihre Werte beim Start daraus
 * (`profile.ts`, Strom `BANK`). Wahrheitswerte und Aufzählungen sind als 0/1 kodiert (Hinweis am Parameter).
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

export type BankProfilKey = 'A' | 'B';

const QUELLE_PROFIL =
  '02 §2.6 Tabelle „Profile“, research/10 §2.3 ([[Beleihungswert]], [[Haushaltsrechnung]], [[Prozess-Finanzierungsdossier-Bank]])';
const QUELLE_GES = '02 §2.6, research/10 §2.3 (Wert im Vault nicht belegt, Annahme Z7)';
const STAND_BEL = '2026-09-30';
const STAND_GES = '2026-12-04';
/** Profil A beschreibt den Markt vom Frühjahr 2021; die Belege dazu haben diesen Stand (Fachprüfung Z7, Befund 12). */
const STAND_PROFIL_A = '2021-04-30';

/** Abweichung eines Profils vom Status oder Hinweis der Zeile (Fachprüfung Z7, Befunde 13 bis 15). */
interface Abweichung {
  status: ParameterStatus;
  hinweis: string;
}

type EinzelFeld =
  | 'bwFaktor'
  | 'mietBasis'
  | 'mietAnrechnungOhneVertrag'
  | 'stressModus'
  | 'vollfinanzierungNurTopBonitaet'
  | 'verlangtUnbefristet'
  | 'knkFinanzierbarBis';
type SpannenFeld = 'mietAnrechnung' | 'stresszins' | 'ekQuoteWunsch' | 'minPuffer' | 'minJahreSelbststaendig';

export type BankProfilParameterId =
  | `bank.profil.${BankProfilKey}.${EinzelFeld}`
  | `bank.profil.${BankProfilKey}.${SpannenFeld}.${'min' | 'max'}`;

export type BankParameterId =
  | BankProfilParameterId
  | `bank.bearbeitung.monate.${BankProfilKey}.${'min' | 'max'}`
  | 'bank.lebenshaltung.pauschale.1'
  | 'bank.lebenshaltung.pauschale.2'
  | 'bank.lebenshaltung.pauschale.4'
  | 'bank.rahmen.belastungsquote'
  | `bank.spread.beleihung.${'bis60' | 'bis80' | 'bis90' | 'bis100' | 'bis110'}`
  | 'bank.spread.ueberMarktwert'
  | 'bank.spread.vollfinanzierung'
  | `bank.basiszins.aufschlag.${5 | 10 | 15 | 20}`
  | 'bank.kalibrierung.zielband10j.min'
  | 'bank.kalibrierung.zielband10j.max'
  | 'bank.sehrGuteBonitaet.reserve'
  | 'bank.angebot.gueltigMonate'
  | 'bank.rueckfrage.verzugMonate'
  | 'weg.umlagequote';

interface Zeile {
  titel: string;
  einheit: Parameter['einheit'];
  status: ParameterStatus;
  quelle?: string;
  luecke?: string;
  hinweis?: string;
  A: number | [number, number];
  B: number | [number, number];
  /** Profil B weicht im Beleg ab (etwa abgeleitet statt wörtlich belegt). */
  abweichungB?: Abweichung;
}

const EINZEL: Record<EinzelFeld, Zeile> = {
  bwFaktor: {
    titel: 'Beleihungswert als Anteil des Marktwerts',
    einheit: 'bp',
    status: 'BELEGT',
    hinweis: 'Sicherheit C. A: „meist 80 % des Marktpreises“, B: „oft rund 10 % unter Verkehrswert“.',
    A: 8_000,
    B: 9_000,
    abweichungB: {
      status: 'ABGELEITET',
      hinweis: 'Sicherheit C. 90 % abgeleitet aus „oft rund 10 % unter Verkehrswert“.',
    },
  },
  mietBasis: {
    titel: 'Mietbasis der Bank (0 = Jahresbruttokaltmiete, 1 = Jahresnettokaltmiete)',
    einheit: 'anteil',
    status: 'BELEGT',
    hinweis: 'A: Jahresbruttokaltmiete (Nettokaltmiete plus kalte Betriebskosten), B: Jahresnettokaltmiete.',
    A: 0,
    B: 1,
  },
  mietAnrechnungOhneVertrag: {
    titel: 'Anrechnung der Miete ohne Mietvertrag',
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: QUELLE_GES,
    luecke: 'LR-17',
    hinweis: 'Höhe im Vault offen, Annahme: ohne Mietvertrag zählt keine Miete.',
    A: 0,
    B: 0,
  },
  stressModus: {
    titel: 'Stressmodus (0 = nur Stresszins, 1 = Stresszins plus Tilgung)',
    einheit: 'anteil',
    status: 'GESCHÄTZT',
    quelle: QUELLE_GES,
    luecke: 'LR-17',
    hinweis:
      'Ob der Stresszins nur als Zins oder als Gesamtbelastung gemeint ist, ist offen (research/10 K34).',
    A: 0,
    B: 0,
  },
  vollfinanzierungNurTopBonitaet: {
    titel: 'Vollfinanzierung nur bei sehr guter Bonität (0 = nein, 1 = ja)',
    einheit: 'anteil',
    status: 'BELEGT',
    hinweis: 'Sicherheit C, Profil B laut Finanzierungsdossier.',
    A: 0,
    B: 1,
  },
  verlangtUnbefristet: {
    titel: 'Bank verlangt unbefristetes Arbeitsverhältnis nach der Probezeit (0 = nein, 1 = ja)',
    einheit: 'anteil',
    status: 'BELEGT',
    hinweis: 'Sicherheit C, „viele Banken“.',
    A: 1,
    B: 1,
  },
  knkFinanzierbarBis: {
    titel: 'Kaufpreis, bis zu dem die Bank die Kaufnebenkosten mitfinanziert',
    einheit: 'cent',
    status: 'GESCHÄTZT',
    quelle: QUELLE_GES,
    luecke: 'LR-17',
    hinweis: 'Im Vault nur „nur wenige“ und „Ausnahme sehr niedriger Kaufpreis“; Schwelle ist eine Annahme.',
    A: 2_500_000,
    B: 5_000_000,
  },
};

const SPANNE: Record<SpannenFeld, Zeile> = {
  mietAnrechnung: {
    titel: 'Anrechnung der Miete (Sicherheitsabschlag)',
    einheit: 'bp',
    status: 'BELEGT',
    hinweis: 'Sicherheit C. A: 75 % der Jahresbruttokaltmiete, B: 60 bis 80 % der Jahresnettokaltmiete.',
    A: [7_500, 7_500],
    B: [6_000, 8_000],
  },
  stresszins: {
    titel: 'Stresszins (kalkulatorische Belastung nach Zinsbindung)',
    einheit: 'bp',
    status: 'BELEGT',
    hinweis: 'Sicherheit C. A: 8 %, B: 5 bis 6 % ([[Kalkulatorischer-Stresszins]]).',
    A: [800, 800],
    B: [500, 600],
  },
  ekQuoteWunsch: {
    titel: 'Gewünschte Eigenkapitalquote (Anteil am Kaufpreis, ohne Nebenkosten)',
    einheit: 'bp',
    status: 'BELEGT',
    hinweis: 'Sicherheit C. A: 0 (100 % des Kaufpreises finanzierbar), B: 20 bis 30 %.',
    A: [0, 0],
    B: [2_000, 3_000],
    abweichungB: {
      status: 'ABGELEITET',
      hinweis:
        'Sicherheit C. 20 bis 30 % abgeleitet aus dem üblichen Wunsch der Banken, nicht als feste Grenze belegt.',
    },
  },
  minPuffer: {
    titel: 'Mindest-Liquidität nach dem Kauf',
    einheit: 'cent',
    status: 'GESCHÄTZT',
    quelle: QUELLE_GES,
    luecke: 'LR-17',
    hinweis: '10 bis 20 T€ sind eine Empfehlung (Immocation), keine belegte Banknorm.',
    A: [1_000_000, 2_000_000],
    B: [1_000_000, 2_000_000],
  },
  minJahreSelbststaendig: {
    titel: 'Mindestjahre der Selbständigkeit (Jahresabschlüsse)',
    einheit: 'jahre',
    status: 'BELEGT',
    hinweis: 'Sicherheit C. A: 2 bis 3 Abschlüsse, B: strenger bei Selbständigen (3).',
    A: [2, 3],
    B: [3, 3],
    abweichungB: {
      status: 'DESIGN',
      hinweis: 'Vault: Profil B ist „strenger bei Selbständigen“; die Zahl 3 ist eine Festlegung des Spiels.',
    },
  },
};

function mitDefaults(
  id: string,
  z: Zeile,
  wert: number,
  profil: BankProfilKey,
  zusatz = '',
): [string, Parameter] {
  const ab = profil === 'B' ? z.abweichungB : undefined;
  const status = ab?.status ?? z.status;
  const hinweis = ab?.hinweis ?? z.hinweis;
  const stand =
    status === 'GESCHÄTZT' || status === 'DESIGN' ? STAND_GES : profil === 'A' ? STAND_PROFIL_A : STAND_BEL;
  const p: Parameter = {
    id,
    titel: `${z.titel}, Profil ${profil}${zusatz}`,
    wert,
    einheit: z.einheit,
    status,
    quelle: z.quelle ?? QUELLE_PROFIL,
    stand,
    ...(hinweis ? { hinweis } : {}),
    ...(z.luecke ? { luecke: z.luecke } : {}),
  };
  return [id, p];
}

const profilEintraege: [string, Parameter][] = [];
for (const profil of ['A', 'B'] as const) {
  for (const [feld, z] of Object.entries(EINZEL)) {
    profilEintraege.push(mitDefaults(`bank.profil.${profil}.${feld}`, z, z[profil] as number, profil));
  }
  for (const [feld, z] of Object.entries(SPANNE)) {
    const [min, max] = z[profil] as [number, number];
    profilEintraege.push(mitDefaults(`bank.profil.${profil}.${feld}.min`, z, min, profil, ', untere Grenze'));
    profilEintraege.push(mitDefaults(`bank.profil.${profil}.${feld}.max`, z, max, profil, ', obere Grenze'));
  }
}

function ges(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  luecke: string,
  hinweis?: string,
  status: ParameterStatus = 'GESCHÄTZT',
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: QUELLE_GES,
      stand: STAND_GES,
      ...(luecke ? { luecke } : {}),
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

const SPREAD_QUELLE = '02 §2.6 „Staffel Beleihungsauslauf“, research/10 §2.5';

export const BANK_PARAMETER = Object.fromEntries([
  ...profilEintraege,
  ges(
    'bank.bearbeitung.monate.A.min',
    'Bearbeitungsdauer Kreditantrag, Profil A, mindestens',
    1,
    'monate',
    'LR-17',
  ),
  ges(
    'bank.bearbeitung.monate.A.max',
    'Bearbeitungsdauer Kreditantrag, Profil A, höchstens',
    2,
    'monate',
    'LR-17',
  ),
  ges(
    'bank.bearbeitung.monate.B.min',
    'Bearbeitungsdauer Kreditantrag, Profil B, mindestens',
    2,
    'monate',
    'LR-17',
    'Profil B: Banken sind „behäbiger“.',
  ),
  ges(
    'bank.bearbeitung.monate.B.max',
    'Bearbeitungsdauer Kreditantrag, Profil B, höchstens',
    3,
    'monate',
    'LR-17',
  ),
  ges(
    'bank.lebenshaltung.pauschale.1',
    'Lebenshaltungspauschale der Bank, 1 Person',
    110_000,
    'cent',
    'LR-17',
    'Bankintern, Spanne ±25 %; Mitte.',
  ),
  ges(
    'bank.lebenshaltung.pauschale.2',
    'Lebenshaltungspauschale der Bank, 2 Personen',
    170_000,
    'cent',
    'LR-17',
  ),
  ges(
    'bank.lebenshaltung.pauschale.4',
    'Lebenshaltungspauschale der Bank, 4 Personen',
    220_000,
    'cent',
    'LR-17',
    'Für 3 Personen gilt das Mittel aus 2 und 4 Personen.',
  ),
  ges(
    'bank.rahmen.belastungsquote',
    'Belastung durch Dispo- und Kartenrahmen je Monat (Anteil am Rahmen)',
    350,
    'bp',
    'LR-17',
    'Vault: Banken rechnen den Rahmen „teils/oft“ als Belastung, auch wenn er ungenutzt ist; die Höhe ist dort nicht belegt, 3,5 % ist eine Annahme.',
  ),
  ...(
    [
      ['bis60', 'Beleihungsauslauf bis 60 %', -15],
      ['bis80', 'Beleihungsauslauf bis 80 % (Bezug)', 0],
      ['bis90', 'Beleihungsauslauf bis 90 %', 20],
      ['bis100', 'Beleihungsauslauf bis 100 %', 45],
      ['bis110', 'Beleihungsauslauf bis 110 % und darüber', 80],
    ] as const
  ).map(([k, t, wert]) =>
    ges(
      `bank.spread.beleihung.${k}`,
      `Zinsaufschlag ${t}`,
      wert,
      'bp',
      'LR-18',
      `Staffel aus ${SPREAD_QUELLE}; Spanne je Stufe offen.`,
    ),
  ),
  ges(
    'bank.spread.ueberMarktwert',
    'Zinsaufschlag bei Kaufpreis über dem Marktwert',
    30,
    'bp',
    'LR-18',
    'Richtung belegt (research/10 §2.5), Höhe offen.',
  ),
  ges(
    'bank.spread.vollfinanzierung',
    'Zinsaufschlag bei Vollfinanzierung',
    25,
    'bp',
    'LR-18',
    'Richtung belegt (Profil B), Höhe offen.',
  ),
  ...(
    [
      [5, -20],
      [10, 0],
      [15, 15],
      [20, 25],
    ] as const
  ).map(([j, wert]) =>
    ges(
      `bank.basiszins.aufschlag.${j}`,
      `Aufschlag auf den 10-Jahres-Bauzins für ${j} Jahre Zinsbindung`,
      wert,
      'bp',
      'LR-18',
      'Zinsstruktur im Vault offen (research/10 §2.5); Annahme: leicht steigende Kurve.',
    ),
  ),
  ges(
    'bank.kalibrierung.zielband10j.min',
    'Zielband Effektivzins 10 Jahre, typischer Antrag, untere Grenze',
    390,
    'bp',
    'LR-18',
    'Marktbeobachtung Ende 09/2026: 3,9 bis 4,5 % effektiv für 10 Jahre (Sicherheit B). Prüfgröße der Kalibrierung, keine Spielregel. Geprüft wird der Sollzins des Spiels, der bei monatlicher Zahlung etwas unter dem Effektivzins liegt.',
  ),
  ges(
    'bank.kalibrierung.zielband10j.max',
    'Zielband Effektivzins 10 Jahre, typischer Antrag, obere Grenze',
    450,
    'bp',
    'LR-18',
  ),
  ges(
    'bank.sehrGuteBonitaet.reserve',
    'Überschuss je Monat zum Stresszins, ab dem die Bank von sehr guter Bonität ausgeht',
    50_000,
    'cent',
    'LR-17',
    'Definition im Vault offen (research/10 §2.4 „LÜCKE → ANNAHME“).',
  ),
  ges(
    'bank.angebot.gueltigMonate',
    'Gültigkeit eines Kreditangebots',
    3,
    'monate',
    'LR-17',
    'Festlegung des Spiels; echte Angebote nennen ihre Frist einzeln.',
    'DESIGN',
  ),
  ges(
    'bank.rueckfrage.verzugMonate',
    'Verzug durch eine Rückfrage der Bank nach dem Nachreichen der Unterlagen',
    1,
    'monate',
    'LR-17',
    'Vault: Unterlagen „tröpfchenweise nachgereicht“ sind ein typischer Fehler; der Zeitverlust ist eine Festlegung des Spiels.',
    'DESIGN',
  ),
  ges(
    'weg.umlagequote',
    'Anteil der umlagefähigen Betriebskosten am Hausgeld',
    6_500,
    'bp',
    'LR-42',
    'Je Baujahr und Ausstattung verschieden; hier ein Mittelwert, bis LR-42 ausgewertet ist. Der Anteil enthält Heizung und Warmwasser; als kalte Betriebskosten (Profil A) überschätzt er sie daher.',
  ),
]) as Record<BankParameterId, Parameter>;
