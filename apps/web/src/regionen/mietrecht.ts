/**
 * Mietrecht eines Gebiets für Karte, Tabelle und Profil (Z4). Reine Aufbereitung, ohne React.
 * Je Thema und Land steht die Abdeckung fest: erfasst (Landesregel geprüft), keine Landesverordnung (Bundesregel
 * gilt) oder Landesverordnung noch nicht geprüft (Bundeswert, als geschätzt gekennzeichnet).
 */
import {
  type Bundesregel,
  GUELTIG_AB_UNBEKANNT,
  MIETRECHT_THEMEN,
  type MietrechtThema,
  type MietrechtThemaLage,
  mietrechtFuerGemeinde,
  type RegionalRegel,
} from '@immo/data';
import type { Gebiet, GebieteIndex } from '@immo/geo';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { formatDatum } from '../daten/aufbereitung.ts';

const NBSP = ' ';

export const THEMA_TITEL: Readonly<Record<MietrechtThema, string>> = {
  mietpreisbremse: 'Mietpreisbremse',
  kappungsgrenze: 'Kappungsgrenze',
  kuendigungssperrfrist: 'Kündigungssperrfrist nach Umwandlung',
  umwandlung250: 'Umwandlungsschutz § 250 BauGB',
  zweckentfremdung: 'Zweckentfremdungsverbot',
};

export const NICHT_ERFASST = 'nicht erfasst';
export const KEINE_VERORDNUNG = 'keine Landesverordnung';
export const UNGEPRUEFT_HINWEIS = 'Landesverordnung noch nicht geprüft.';

/** Abdeckung einer Regel je Land (Vertrag mit @immo/data). */
export type Abdeckung = 'erfasst' | 'keine-verordnung' | 'ungeprueft';

/** Ob eine Regel als unsicher gilt (Sicherheit C oder geschätzt). */
export function regelUnsicher(regel: RegionalRegel | Bundesregel): boolean {
  return regel.sicherheit === 'C' || regel.status === 'GESCHAETZT';
}

/** Gültigkeit als Text. Unbekannter Beginn: nur „bis …“ oder nichts. */
export function gueltigText(lage: Pick<MietrechtThemaLage, 'gueltigAb' | 'gueltigBis'>): string {
  const ab = lage.gueltigAb === GUELTIG_AB_UNBEKANNT ? undefined : formatDatum(lage.gueltigAb);
  const bis = lage.gueltigBis === undefined ? undefined : formatDatum(lage.gueltigBis);
  if (ab && bis) return `${ab} bis ${bis}`;
  if (ab) return `seit ${ab}`;
  if (bis) return `bis ${bis}`;
  return '';
}

/** Wert einer Lage als Text, unabhängig davon, ob Landes- oder Bundesregel. */
export function wertText(thema: MietrechtThema, lage: Pick<MietrechtThemaLage, 'gilt' | 'wert'>): string {
  switch (thema) {
    case 'kappungsgrenze':
      return formatProzentAusBp(lage.wert, 0);
    case 'kuendigungssperrfrist':
      return `${formatZahl(lage.wert)}${NBSP}${lage.wert === 1 ? 'Jahr' : 'Jahre'}`;
    case 'umwandlung250':
      return lage.gilt ? `ja, ab ${formatZahl(lage.wert)}${NBSP}Wohnungen` : 'nein';
    default:
      return lage.gilt ? 'ja' : 'nein';
  }
}

/** Themen mit Zahlenwert; dort gilt ohne Landesregel der Bundeswert. */
const ZAHLENTHEMEN: readonly MietrechtThema[] = ['kappungsgrenze', 'kuendigungssperrfrist'];

export interface MietrechtZeile {
  thema: MietrechtThema;
  regel: string;
  wert: string;
  gueltig: string;
  grundlage: string;
  /** Hinweis aus der Regel (bei unsicheren Einträgen und Zweckentfremdung), Beispiele bei Gebieten. */
  hinweis?: string;
  geschaetzt: boolean;
  abdeckung: Abdeckung;
}

export interface MietrechtAnzeige {
  /** Mindestens eine Regel beruht auf dem Bundeswert, weil die Landesverordnung noch nicht geprüft ist. */
  ungeprueft: boolean;
  /** Satz über noch nicht geprüfte Landesverordnungen, nur wenn ungeprueft. */
  hinweis?: string;
  zeilen: MietrechtZeile[];
}

export function ungeprueftSatz(landName: string): string {
  return `Die Landesverordnungen für ${landName} sind noch nicht für alle Regeln geprüft. Dort steht der Bundeswert, geschätzt.`;
}

/** Zeile für eine Regel ohne Landesregel: Bundeswert, bei ungeprüftem Land geschätzt mit Hinweis. */
function zeileOhneLandesregel(
  thema: MietrechtThema,
  abdeckung: Exclude<Abdeckung, 'erfasst'>,
  bund: MietrechtThemaLage,
): MietrechtZeile {
  const zahl = ZAHLENTHEMEN.includes(thema);
  const wert = wertText(thema, { gilt: false, wert: bund.wert });
  const ungeprueft = abdeckung === 'ungeprueft';
  const bundGrundlage = zahl ? bund.regel.rechtsgrundlage : '';
  return {
    thema,
    regel: THEMA_TITEL[thema],
    wert: zahl ? `${wert} nach Bundesrecht` : wert,
    gueltig: zahl ? gueltigText(bund) : '',
    grundlage: ungeprueft ? bundGrundlage : [KEINE_VERORDNUNG, bundGrundlage].filter(Boolean).join('; '),
    ...(ungeprueft ? { hinweis: UNGEPRUEFT_HINWEIS } : {}),
    geschaetzt: ungeprueft,
    abdeckung,
  };
}

function anzeigeAusZeilen(zeilen: MietrechtZeile[], landName: string): MietrechtAnzeige {
  const ungeprueft = zeilen.some((z) => z.abdeckung === 'ungeprueft');
  return { ungeprueft, ...(ungeprueft ? { hinweis: ungeprueftSatz(landName) } : {}), zeilen };
}

function zeileGemeinde(thema: MietrechtThema, lage: MietrechtThemaLage): MietrechtZeile {
  const { regel } = lage;
  if (lage.abdeckung !== 'erfasst') return zeileOhneLandesregel(thema, lage.abdeckung, lage);
  const unsicher = regelUnsicher(regel);
  const zeigeHinweis =
    regel.hinweis !== undefined && (unsicher || thema === 'zweckentfremdung' || !lage.gilt);
  return {
    thema,
    regel: THEMA_TITEL[thema],
    wert: wertText(thema, lage),
    gueltig: gueltigText(lage),
    grundlage: regel.rechtsgrundlage,
    ...(zeigeHinweis && regel.hinweis ? { hinweis: regel.hinweis } : {}),
    geschaetzt: unsicher,
    abdeckung: 'erfasst',
  };
}

/** Anzeige für eine einzelne Gemeinde (12-stellige ARS). */
export function mietrechtGemeinde(gemeindeArs: string, landName: string, stichtag: string): MietrechtAnzeige {
  const lage = mietrechtFuerGemeinde(gemeindeArs, stichtag);
  return anzeigeAusZeilen(
    MIETRECHT_THEMEN.map((t) => zeileGemeinde(t, lage[t])),
    landName,
  );
}

const MAX_BEISPIELE = 3;

function eindeutig(werte: readonly string[]): string[] {
  return [...new Set(werte.filter((w) => w !== ''))];
}

/** Anteil als Text: „in allen 5 Gemeinden“, „in keiner der 5 Gemeinden“, „in 2 von 5 Gemeinden“. */
export function anteilText(betroffen: number, gesamt: number): string {
  if (betroffen === 0) return `in keiner der ${formatZahl(gesamt)} Gemeinden`;
  if (betroffen === gesamt) return `in allen ${formatZahl(gesamt)} Gemeinden`;
  return `in ${formatZahl(betroffen)} von ${formatZahl(gesamt)} Gemeinden`;
}

/**
 * Anzeige für ein Gebiet mit mehreren Gemeinden (Land, Kreis, Gemeindeverband). Hat das Gebiet genau eine
 * Gemeinde (kreisfreie Stadt), wird die Gemeinde-Anzeige verwendet.
 */
export function mietrechtGebiet(
  gemeinden: readonly Pick<Gebiet, 'ars' | 'name'>[],
  landName: string,
  stichtag: string,
): MietrechtAnzeige {
  const erste = gemeinden[0];
  if (gemeinden.length === 1 && erste) return mietrechtGemeinde(erste.ars, landName, stichtag);
  const lagen = gemeinden.map((g) => ({ g, lage: mietrechtFuerGemeinde(g.ars, stichtag) }));
  const gesamt = gemeinden.length;
  const zeilen = MIETRECHT_THEMEN.map((thema): MietrechtZeile => {
    const alle = lagen.map((l) => ({ g: l.g, lage: l.lage[thema] }));
    const treffer = alle.filter((l) => l.lage.gilt);
    const bund = alle.find((l) => !l.lage.gilt)?.lage ?? alle[0]?.lage;
    const zahl = ZAHLENTHEMEN.includes(thema);
    const regeln = [...new Set(treffer.map((l) => l.lage.regel))];
    const unsicher = regeln.some(regelUnsicher);
    const bundWert = bund ? wertText(thema, { gilt: false, wert: bund.wert }) : '';

    const abdeckung = alle[0]?.lage.abdeckung ?? 'erfasst';
    if (abdeckung !== 'erfasst' && bund) return zeileOhneLandesregel(thema, abdeckung, bund);

    const anteil = anteilText(treffer.length, gesamt);
    const werteLand = eindeutig(treffer.map((l) => wertText(thema, l.lage)));
    let wert: string;
    if (treffer.length === 0) wert = zahl ? `${bundWert} ${anteil}` : `nein, ${anteil}`;
    else if (thema === 'umwandlung250')
      wert = `${werteLand.map((w) => w.replace(/^ja, /, '')).join(' oder ')} ${anteil}`;
    else if (zahl) {
      wert = `${werteLand.join(' oder ')} ${anteil}`;
      if (treffer.length < gesamt) wert += `, sonst ${bundWert}`;
    } else wert = `ja, ${anteil}`;

    const beispiele =
      treffer.length > 0 && treffer.length < gesamt
        ? `Zum Beispiel ${treffer
            .slice(0, MAX_BEISPIELE)
            .map((l) => l.g.name)
            .join(', ')}.`
        : undefined;
    const regelHinweise = eindeutig(
      regeln.filter((r) => regelUnsicher(r) || thema === 'zweckentfremdung').map((r) => r.hinweis ?? ''),
    );
    const hinweis = [beispiele, ...regelHinweise].filter(Boolean).join(' ');
    const gueltig = eindeutig(treffer.map((l) => gueltigText(l.lage)));
    return {
      thema,
      regel: THEMA_TITEL[thema],
      wert,
      gueltig: gueltig.length > 1 ? 'unterschiedlich je Gemeinde' : (gueltig[0] ?? ''),
      grundlage:
        regeln.length > 0
          ? eindeutig(regeln.map((r) => r.rechtsgrundlage)).join('; ')
          : (bund?.regel.rechtsgrundlage ?? ''),
      ...(hinweis ? { hinweis } : {}),
      geschaetzt: unsicher,
      abdeckung: 'erfasst',
    };
  });
  return anzeigeAusZeilen(zeilen, landName);
}

/** Mietrecht für ein beliebiges Gebiet des Index. */
export function mietrechtAnzeige(index: GebieteIndex, gebiet: Gebiet, stichtag: string): MietrechtAnzeige {
  const land = gebiet.ebene === 'land' ? gebiet : index.vorfahren(gebiet.ars)[0];
  const landName = land?.name ?? gebiet.name;
  if (gebiet.ebene === 'gemeinde') return mietrechtGemeinde(gebiet.ars, landName, stichtag);
  return mietrechtGebiet(index.gemeindenIn(gebiet.ars), landName, stichtag);
}

/** Mietpreisbremse je Gemeinde: true/false, nicht enthalten bei noch nicht geprüfter Landesverordnung. */
export type MpbGemeinde = ReadonlyMap<string, boolean>;

export function mietpreisbremseJeGemeinde(liste: readonly Gebiet[], stichtag: string): MpbGemeinde {
  const m = new Map<string, boolean>();
  for (const g of liste) {
    if (g.ebene !== 'gemeinde') continue;
    const lage = mietrechtFuerGemeinde(g.ars, stichtag).mietpreisbremse;
    if (lage.abdeckung === 'ungeprueft') continue;
    m.set(g.ars, lage.gilt);
  }
  return m;
}

export interface MpbAnteil {
  betroffen: number;
  gesamt: number;
}

/** Zählt betroffene Gemeinden je Präfix (Land, Kreis, Gemeindeverband) in einem Durchlauf. */
export function mietpreisbremseJeGebiet(
  liste: readonly Gebiet[],
  mpb: MpbGemeinde,
): ReadonlyMap<string, MpbAnteil> {
  const m = new Map<string, MpbAnteil>();
  for (const g of liste) {
    if (g.ebene !== 'gemeinde') continue;
    const gilt = mpb.get(g.ars);
    if (gilt === undefined) continue;
    for (const laenge of [2, 5, 9]) {
      const p = g.ars.slice(0, laenge);
      const a = m.get(p) ?? { betroffen: 0, gesamt: 0 };
      a.gesamt += 1;
      if (gilt) a.betroffen += 1;
      m.set(p, a);
    }
  }
  return m;
}

export type MpbKreisStatus = 'keine' | 'teilweise' | 'ganz' | 'nicht-erfasst';

export const MPB_STATUS_TEXT: Readonly<Record<MpbKreisStatus, string>> = {
  keine: 'keine',
  teilweise: 'in einzelnen Gemeinden',
  ganz: 'im ganzen Kreis',
  'nicht-erfasst': NICHT_ERFASST,
};

/** Status der Mietpreisbremse für einen Kreis (fünfstellige ARS). */
export function mpbKreisStatus(kreisArs: string, anteile: ReadonlyMap<string, MpbAnteil>): MpbKreisStatus {
  const a = anteile.get(kreisArs);
  if (!a) return 'nicht-erfasst';
  if (a.betroffen === 0) return 'keine';
  return a.betroffen === a.gesamt ? 'ganz' : 'teilweise';
}

/** Tabellenspalte Mietpreisbremse: Gemeinde ja/nein, sonst „x von y“, ohne geprüfte Landesverordnung „nicht erfasst“. */
export function mpbTabellenText(
  gebiet: Gebiet,
  mpb: MpbGemeinde,
  anteile: ReadonlyMap<string, MpbAnteil>,
): string {
  if (gebiet.ebene === 'gemeinde') {
    const gilt = mpb.get(gebiet.ars);
    return gilt === undefined ? NICHT_ERFASST : gilt ? 'ja' : 'nein';
  }
  const a = anteile.get(gebiet.ars);
  if (!a) return NICHT_ERFASST;
  return `${formatZahl(a.betroffen)} von ${formatZahl(a.gesamt)}`;
}
