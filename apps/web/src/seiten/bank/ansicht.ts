/**
 * Aufbereitung der Bankseite (S-29): Kreditrahmen je Bank, Haushaltsrechnung nach Bankansatz, Beleihung je Objekt,
 * Portfoliobetrachtung als Checkliste. „Rahmen frei“ kommt ausschließlich aus `kreditrahmen` (AK-S29-1).
 */
import {
  type Bank,
  eigeneBanken,
  type Kennzahl,
  type Kreditrahmen,
  kontaktId,
  kontaktSicht,
  kreditrahmen,
  marktwertVon,
  pw,
  restschuldVon,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/ansicht.ts';
import { type KontaktZeile, kontaktZeile } from '../kontakte/ansicht.ts';

export interface BankRahmenZeile {
  bankId: string;
  name: string;
  rahmen: Kreditrahmen;
  /** Anteil des genutzten Rahmens am Gesamtrahmen in Basispunkten, für das Band. */
  genutztBp: number;
  satz: string;
}

export interface BeleihungZeile {
  objektId: string;
  restschuldCent: number;
  marktwertCent: number;
  beleihungBp: number;
  schwelleBp: number;
  unter: boolean;
}

export interface Kriterium {
  id: 'objekte' | 'gesamt' | 'einkommen' | 'cashflow';
  titel: string;
  erfuellt: boolean;
  text: string;
}

export interface BankAnsicht {
  hausbankId: string;
  banken: BankRahmenZeile[];
  haushalt: Array<{ zeile: string; kennzahl: Kennzahl }>;
  beleihung: BeleihungZeile[];
  kriterien: Kriterium[] | null;
  portfolioTraegt: boolean | null;
  /** Nur bei erschöpftem Rahmen: die zwei Hebel in Worten. */
  hebel: string[] | null;
  erklaerung: Record<string, Kennzahl>;
  /** Bankberater als Kontakte (02 §2.7), je Bank des Spiels. */
  berater: Array<Pick<KontaktZeile, 'id' | 'name' | 'stand' | 'heute' | 'hinweise'> & { bank: string }>;
}

function rahmenSatz(r: Kreditrahmen): string {
  if (r.freiCent <= 0)
    return `Dein Rahmen ist ausgeschöpft: ${euro(r.genutztCent, true)} Schulden, nichts mehr frei.`;
  return `${euro(r.genutztCent, true)} sind genutzt, ${euro(r.freiCent, true)} sind noch frei.`;
}

export function bankAnsicht(s: Spielstand, welt: Welt | null): BankAnsicht {
  // Banken des Vermittlers stehen hier erst, wenn du dort ein Darlehen hast.
  const eigene = eigeneBanken(s).map((b) => b.id);
  const mitDarlehen = Object.values(s.darlehen)
    .filter((d) => d.status !== 'ABGELOEST' && s.bank.banken[d.bankId]?.ueber === 'VERMITTLER')
    .map((d) => d.bankId);
  const ids = [...eigene, ...[...new Set(mitDarlehen)].sort()];
  const haus =
    Object.values(s.darlehen)
      .filter((d) => d.status !== 'ABGELOEST')
      .map((d) => d.bankId)
      .sort()[0] ??
    ids[0] ??
    '';
  const banken = ids.map<BankRahmenZeile>((id) => {
    const b = s.bank.banken[id] as Bank;
    const rahmen = kreditrahmen(s, b, welt);
    return {
      bankId: id,
      name: bankName(id),
      rahmen,
      genutztBp: rahmen.rahmenCent > 0 ? Math.floor((rahmen.genutztCent * 10_000) / rahmen.rahmenCent) : 0,
      satz: rahmenSatz(rahmen),
    };
  });
  const hausZeile = banken.find((b) => b.bankId === haus) ?? banken[0];
  const r = hausZeile?.rahmen;
  const rechnung = r?.rechnung;
  const haushalt = rechnung
    ? [
        { zeile: 'Einnahmen im Bankansatz', kennzahl: rechnung.einnahmen },
        { zeile: 'Ausgaben im Bankansatz', kennzahl: rechnung.ausgaben },
        { zeile: 'Überschuss', kennzahl: rechnung.ueberschuss },
        { zeile: 'Höchstes Darlehen nach Haushaltsrechnung', kennzahl: rechnung.haushaltsMax },
      ]
    : [];
  const schwelle = pw('bank.portfolio.beleihungSchwelleBp');
  const hausFaktorBp = (s.bank.banken[haus] as Bank | undefined)?.werte.bwFaktorBp ?? 10_000;
  const beleihung = Object.keys(s.objekte)
    .sort()
    .map<BeleihungZeile | null>((id) => {
      const rest = restschuldVon(s, id);
      const mw = Math.round(
        (marktwertVon(s, id, welt) * (pw('bank.portfolio.bezug') === 1 ? hausFaktorBp : 10_000)) / 10_000,
      );
      if (rest <= 0 || mw <= 0) return null;
      const bpWert = Math.floor((rest * 10_000) / mw);
      return {
        objektId: id,
        restschuldCent: rest,
        marktwertCent: mw,
        beleihungBp: bpWert,
        schwelleBp: schwelle,
        unter: bpWert < schwelle,
      };
    })
    .filter((x): x is BeleihungZeile => x !== null);

  const p = r?.portfolio ?? null;
  const kriterien: Kriterium[] | null = p
    ? [
        {
          id: 'objekte',
          titel: 'Jedes Objekt liegt unter der Beleihungsschwelle',
          erfuellt: p.kriterien.objekteUnterSchwelle,
          text: `Das höchste Objekt ist zu ${formatProzentAusBp(p.zahlen.hoechsteBeleihungBp, 1)} beliehen, die Schwelle liegt bei ${formatProzentAusBp(p.zahlen.schwelleBp, 1)}.`,
        },
        {
          id: 'gesamt',
          titel: 'Der ganze Bestand bleibt im Rahmen der Gesamtbeleihung',
          erfuellt: p.kriterien.gesamtBeleihungOk,
          text: `Alle Objekte zusammen sind zu ${formatProzentAusBp(p.zahlen.gesamtBeleihungBp, 1)} beliehen, erlaubt sind im Spiel ${formatProzentAusBp(p.zahlen.gesamtMaxBp, 1)} (geschätzt).`,
        },
        {
          id: 'einkommen',
          titel: 'Deine Schulden passen zu deinem Einkommen',
          erfuellt: p.kriterien.einkommenOk,
          text: `Deine Schulden von ${euro(p.zahlen.schuldenNachKaufCent, true)} sollen unter ${euro(p.zahlen.schuldenGrenzeCent, true)} bleiben, das ist ${pw('bank.portfolio.einkommensVielfaches')} mal dein Jahresnetto (geschätzte Grenze).`,
        },
        {
          id: 'cashflow',
          titel: 'Der Bestand trägt sich zum heutigen Zins',
          erfuellt: p.kriterien.cashflowOk,
          text: `Der Bestand bringt zum heutigen Zins ${euroMitVorzeichen(p.zahlen.portfolioCashflowMonatCent, true)} im Monat.`,
        },
      ]
    : null;

  const berater = eigene.flatMap((bankId) => {
    const k = kontaktSicht(s, kontaktId('BANKBERATER', bankId));
    return k ? [{ ...kontaktZeile(s, k, (x) => x), bank: bankName(bankId) }] : [];
  });

  const erschoepft = (r?.freiCent ?? 1) <= 0;
  return {
    hausbankId: haus,
    banken,
    haushalt,
    beleihung,
    kriterien,
    portfolioTraegt: p ? p.traegt : null,
    hebel: erschoepft
      ? [
          'Mehr Einkommen: Die Bank rechnet nur mit dem Nettoeinkommen und der angerechneten Miete. Wächst dein Einkommen oder deine Miete, wächst der Rahmen.',
          `Beleihungsdisziplin: Tilgst du Darlehen oder wächst der Marktwert, sinkt die Beleihung. Liegt jedes Objekt unter ${formatProzentAusBp(schwelle, 1)}, kann dein Bestand einen neuen Kauf tragen, auch wenn dein Haushalt allein nicht reicht.`,
        ]
      : null,
    berater,
    erklaerung: rechnung
      ? {
          [r?.explain.schluessel ?? 'bank.kreditrahmen']: r?.explain as Kennzahl,
          ...rechnung.zwischen,
          [rechnung.einnahmen.schluessel]: rechnung.einnahmen,
          [rechnung.ausgaben.schluessel]: rechnung.ausgaben,
          [rechnung.ueberschuss.schluessel]: rechnung.ueberschuss,
          [rechnung.haushaltsMax.schluessel]: rechnung.haushaltsMax,
        }
      : {},
  };
}
