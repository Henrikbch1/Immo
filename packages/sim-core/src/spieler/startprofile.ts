/**
 * Startprofile S1 bis S6 für das freie Spiel (01 §5.2). Alle Zahlen kommen aus der Parameter-Registry
 * (`SPIELER_PARAMETER`), hier stehen nur Struktur und Verweise.
 */
import { type ParameterId, pw } from '../parameter/parameter.ts';

export type StartprofilId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';
export type Haushalt = 'SINGLE' | 'PAAR';
export type Beschaeftigung = 'ANGESTELLT' | 'SELBSTAENDIG';

export const STARTPROFIL_IDS: readonly StartprofilId[] = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

/**
 * Startregion aller Vorlagen: Stadt Bremen, Referenzregion R01. ARS auf der Ebene der Referenzregion
 * (Kreis-ARS der kreisfreien Stadt, wie `referenzregionen` in `@immo/data`; Test in apps/web prüft den Gleichlauf).
 */
export const START_REGION = { id: 'R01', ars: '04011', name: 'Bremen' } as const;

export interface StartprofilDefinition {
  id: StartprofilId;
  haushalt: Haushalt;
  beschaeftigung: Beschaeftigung;
  /** S5: geerbte ETW, schuldenfrei. Angelegt von `bestand/erbe.ts`, sobald es eine Welt gibt. */
  geerbteEtw: boolean;
  /** S6: Spieler gibt eigene Werte ein, die Vorgaben dienen nur als Vorbelegung. */
  eigeneAngaben: boolean;
  param: {
    netto: ParameterId;
    eigenkapital: ParameterId;
    lebenshaltung: ParameterId;
    alter: ParameterId;
    wohnkosten: ParameterId;
    dispoRahmen: ParameterId;
    kartenRahmen: ParameterId;
    /** Nur S4: Jahre der Selbständigkeit. */
    jahreSelbststaendig?: ParameterId;
    /** Nur S4: Schwankungsbreite des Nettos in Basispunkten (±). */
    nettoSchwankung?: ParameterId;
  };
}

function paramVon(p: 'S1' | 'S2' | 'S3' | 'S4' | 'S5'): StartprofilDefinition['param'] {
  return {
    netto: `spieler.${p}.netto`,
    eigenkapital: `spieler.${p}.eigenkapital`,
    lebenshaltung: `spieler.${p}.lebenshaltung`,
    alter: `spieler.${p}.alter`,
    wohnkosten: `spieler.${p}.wohnkosten`,
    dispoRahmen: `spieler.${p}.dispoRahmen`,
    kartenRahmen: `spieler.${p}.kartenRahmen`,
  };
}

export const STARTPROFILE: Readonly<Record<StartprofilId, StartprofilDefinition>> = {
  S1: {
    id: 'S1',
    haushalt: 'SINGLE',
    beschaeftigung: 'ANGESTELLT',
    geerbteEtw: false,
    eigeneAngaben: false,
    param: paramVon('S1'),
  },
  S2: {
    id: 'S2',
    haushalt: 'PAAR',
    beschaeftigung: 'ANGESTELLT',
    geerbteEtw: false,
    eigeneAngaben: false,
    param: paramVon('S2'),
  },
  S3: {
    id: 'S3',
    haushalt: 'SINGLE',
    beschaeftigung: 'ANGESTELLT',
    geerbteEtw: false,
    eigeneAngaben: false,
    param: paramVon('S3'),
  },
  S4: {
    id: 'S4',
    haushalt: 'SINGLE',
    beschaeftigung: 'SELBSTAENDIG',
    geerbteEtw: false,
    eigeneAngaben: false,
    param: {
      ...paramVon('S4'),
      nettoSchwankung: 'spieler.S4.nettoSchwankung',
      jahreSelbststaendig: 'spieler.S4.jahreSelbststaendig',
    },
  },
  S5: {
    id: 'S5',
    haushalt: 'PAAR',
    beschaeftigung: 'ANGESTELLT',
    geerbteEtw: true,
    eigeneAngaben: false,
    param: paramVon('S5'),
  },
  S6: {
    id: 'S6',
    haushalt: 'SINGLE',
    beschaeftigung: 'ANGESTELLT',
    geerbteEtw: false,
    eigeneAngaben: true,
    param: paramVon('S1'),
  },
};

/** Aufgelöste Startwerte eines Profils (Cent, Jahre, Basispunkte). */
export interface Startwerte {
  profilId: StartprofilId;
  haushalt: Haushalt;
  erwachsene: number;
  beschaeftigung: Beschaeftigung;
  nettoMonatCent: number;
  nettoSchwankungBp: number;
  eigenkapitalCent: number;
  lebenshaltungMonatCent: number;
  alter: number;
  wohnkostenMonatCent: number;
  dispoRahmenCent: number;
  kartenRahmenCent: number;
  /** Nur Selbständige. */
  jahreSelbststaendig?: number;
  regionId: string;
  regionArs: string;
  regionName: string;
  geerbteEtw: boolean;
}

export function erwachseneVon(h: Haushalt): number {
  return h === 'PAAR' ? 2 : 1;
}

export function startwerte(id: StartprofilId): Startwerte {
  const d = STARTPROFILE[id];
  return {
    profilId: id,
    haushalt: d.haushalt,
    erwachsene: erwachseneVon(d.haushalt),
    beschaeftigung: d.beschaeftigung,
    nettoMonatCent: pw(d.param.netto),
    nettoSchwankungBp: d.param.nettoSchwankung ? pw(d.param.nettoSchwankung) : 0,
    eigenkapitalCent: pw(d.param.eigenkapital),
    lebenshaltungMonatCent: pw(d.param.lebenshaltung),
    alter: pw(d.param.alter),
    wohnkostenMonatCent: pw(d.param.wohnkosten),
    dispoRahmenCent: pw(d.param.dispoRahmen),
    kartenRahmenCent: pw(d.param.kartenRahmen),
    ...(d.param.jahreSelbststaendig ? { jahreSelbststaendig: pw(d.param.jahreSelbststaendig) } : {}),
    regionId: START_REGION.id,
    regionArs: START_REGION.ars,
    regionName: START_REGION.name,
    geerbteEtw: d.geerbteEtw,
  };
}
