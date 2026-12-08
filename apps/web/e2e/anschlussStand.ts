/**
 * E2E-Stände für Kredite, Anschluss und Bank (Z15): Objekt O1 mit einem Darlehen L1, dessen Zinsbindung in `monateBisEnde`
 * Monaten endet. Der Zins des Darlehens liegt unter dem Marktzins ("Zins gestiegen"), ein Anschluss wird also teurer.
 */
import {
  aktiveAngebotIds,
  anwenden,
  type BefehlDaten,
  befehl,
  bp,
  type Cents,
  cents,
  type Darlehen,
  eur,
  type MonthIndex,
  monatsrate,
  monatsSchritt,
  OBJEKT_UNTERLAGEN,
  PERSOENLICHE_UNTERLAGEN,
  type Spielstand,
} from '@immo/sim-core';
import { weltDerApp } from '../src/spiel/welt.ts';
import { entsperrePost, standMitLeererEinheit, verpacke } from './bestandStand.ts';

const ZINS_BP = 210;
const TILGUNG_BP = 200;

export function standMitBindungsende(monateBisEnde: number): {
  stand: Spielstand;
  envelope: Record<string, unknown>;
} {
  const { stand: basis } = standMitLeererEinheit();
  const bankId = Object.keys(basis.bank.banken).sort()[0] as string;
  const ende = (basis.uhr.monat + monateBisEnde) as MonthIndex;
  const auszahlung = (ende - 120) as MonthIndex;
  const ursprung = eur(150_000);
  const darlehen: Darlehen = {
    id: 'L1',
    bankId,
    dealId: 'D1',
    objektId: 'O1',
    ursprungCent: ursprung,
    restschuldCent: eur(125_000),
    sollzinsBp: bp(ZINS_BP),
    anfTilgungBp: bp(TILGUNG_BP),
    rateCent: monatsrate(ursprung, bp(ZINS_BP), bp(TILGUNG_BP)),
    bindungEnde: ende,
    auszahlung,
    status: 'AUSGEZAHLT',
    bindungJahre: 10,
  };
  const s: Spielstand = { ...basis, darlehen: { ...basis.darlehen, L1: darlehen } };
  return verpacke(entsperrePost(s));
}

/** Wie `standMitBindungsende`, aber die Fenster 12, 6 und 3 Monate vorher sind schon gemeldet und gelesen. */
export function standKurzVorBindungsende(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const { stand } = standMitBindungsende(2);
  const post = { ...stand.posteingang };
  for (const stufe of [12, 6, 3]) {
    const id = `ANSCHLUSS_FENSTER-L1-${stufe}`;
    post[id] = {
      id,
      code: 'ANSCHLUSS_FENSTER',
      monat: stand.uhr.monat,
      params: { darlehenId: 'L1', monateBisEnde: stufe },
      gelesen: true,
      stoppt: false,
      status: 'VERFALLEN',
    } as never;
  }
  return verpacke({ ...stand, posteingang: post });
}

/**
 * Kaufserie mit leerem Rahmen: ein niedriges Einkommen, ein zweiter Kauf D2 mit großem Darlehenswunsch und die Antworten
 * aller Banken. Die Banken lehnen ab, die Bankseite erklärt den ausgeschöpften Rahmen.
 */
export function standMitAbsage(): { stand: Spielstand; envelope: Record<string, unknown> } {
  const welt = weltDerApp();
  const tue = (x: Spielstand, d: BefehlDaten) => anwenden(x, befehl(x, d), welt);
  const { stand: basis } = standMitBindungsende(60);
  let s: Spielstand = {
    ...basis,
    spieler: { ...basis.spieler, nettoMonatCent: cents(eur(1_400)) as Cents },
  };
  const region = Object.keys(s.regionen)[0] as string;
  const angebotId = aktiveAngebotIds(s, region)[0];
  if (!angebotId) throw new Error('E2E-Stand: kein Angebot');
  s = tue(s, { typ: 'dealStarten', angebotId });
  const dealId = Object.keys(s.deals).sort().at(-1) as string;
  const preis = s.angebote[angebotId]?.preisCent as number;
  s = tue(s, {
    typ: 'kreditanfrage',
    dealId,
    bankIds: Object.keys(s.bank.banken).sort(),
    wunsch: {
      darlehenCent: Math.round(preis * 0.9) as never,
      zinsbindungJahre: 10,
      anfTilgungBp: 200 as never,
    },
    unterlagen: [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN],
  });
  for (let i = 0; i < 8 && Object.values(s.bank.antraege).some((k) => k.status === 'LAEUFT'); i++)
    s = monatsSchritt(s, welt);
  return verpacke(entsperrePost(s));
}
