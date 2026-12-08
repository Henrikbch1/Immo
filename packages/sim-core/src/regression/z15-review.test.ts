/**
 * Regressionen aus dem Opus-Review von Z15: Kündigungsrecht nach Anschluss, gescheiterte Ablösung, zugesagte Darlehen in PS7,
 * Tilgung im Kreditrahmen, Liquidität der Umschuldung, Bankbeziehung nach Ablösung.
 */
import { describe, expect, it } from 'vitest';
import { anschlussUebersicht } from '../bank/anschluss.ts';
import { neueKondition } from '../bank/anschlussAnwenden.ts';
import { beziehung } from '../bank/beziehung.ts';
import { portfolioTraegt } from '../bank/portfolio.ts';
import { profilMitte } from '../bank/profile.ts';
import { kreditrahmen } from '../bank/rahmen.ts';
import { kostenlosAb } from '../bank/sondertilgung.ts';
import type { Bank, Darlehen } from '../bank/typen.ts';
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { monate, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';

const WELT = weltMit();

function mitEnde(bis: number, tweak: Partial<Darlehen> = {}): Spielstand {
  const basis = standMitDarlehen(WELT, 0);
  return standMitDarlehen(WELT, 108, { bindungEnde: (basis.uhr.monat + bis) as MonthIndex, ...tweak });
}

describe('Z15 Review', () => {
  it('nach Prolongation zählt das Kündigungsrecht ab der neuen Vereinbarung, nicht ab der Auszahlung', () => {
    const s = standMitDarlehen(WELT, 120, {});
    const d = s.darlehen.L1 as Darlehen;
    const monat = d.bindungEnde;
    const neu = neueKondition(d, monat, {
      option: 'PROLONGATION',
      bankId: d.bankId,
      zinsBp: bp(380),
      bindungJahre: 10,
      gewaehlt: (monat - 6) as MonthIndex,
    }).darlehen;
    const frist = pw('bank.kuendigung.jahre') * 12 + pw('bank.kuendigung.fristMonate');
    expect(neu.vereinbart).toBe(monat - 6);
    expect(kostenlosAb(neu)).toBe(monat - 6 + frist);
    expect(kostenlosAb(neu)).toBeGreaterThan(monat + 12);
  });

  it('gescheiterte Ablösung: Standardfolge mit Hinweis, nicht „keinen Anschluss gewählt“', () => {
    let x = mitEnde(4);
    x = tue(x, WELT, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'ABLOESUNG' });
    x = { ...x, konten: { ...x.konten, giroCent: cents(0) } };
    x = monate(x, WELT, 4);
    const n = Object.values(x.posteingang).find((m) => m.code === 'ANSCHLUSS_STANDARDFOLGE');
    expect(n?.params.abloesungGescheitert).toBe(1);
    expect((x.darlehen.L1 as Darlehen).variabel).toBe(true);
  });

  it('Umschuldung ist gesperrt, wenn der Giro ihre Kosten nicht deckt', () => {
    const x = mitEnde(8);
    const leer = { ...x, konten: { ...x.konten, giroCent: cents(0) } };
    const u = anschlussUebersicht(leer, 'L1', WELT)?.optionen.find((o) => o.option === 'UMSCHULDUNG');
    if (pw('bank.umschuldung.kostenBp') > 0) {
      expect(u).toMatchObject({ verfuegbar: false, sperrGrund: 'LIQUIDITAET' });
    }
  });

  it('Bankbeziehung: ein abgelöstes Darlehen sammelt keine Jahre mehr', () => {
    const s = standMitDarlehen(WELT, 60, { status: 'ABGELOEST', restschuldCent: cents(0) });
    const b = beziehung(s, (s.darlehen.L1 as Darlehen).bankId);
    expect(b.darlehen).toBe(0);
    expect(b.punkte).toBe(0);
  });

  it('Kreditrahmen rechnet bei Stresszins plus Tilgung mit der Standardtilgung', () => {
    const s = standMitDarlehen(WELT, 12);
    const bank = s.bank.banken[Object.keys(s.bank.banken).sort()[0] as string] as Bank;
    const nur: Bank = { ...bank, werte: { ...bank.werte, stressModus: 'NUR_STRESSZINS' } };
    const plus: Bank = { ...bank, werte: { ...bank.werte, stressModus: 'STRESSZINS_PLUS_TILGUNG' } };
    const a = kreditrahmen(s, nur, WELT);
    const b = kreditrahmen(s, plus, WELT);
    if (a.freiCent > 0) expect(b.freiCent).toBeLessThan(a.freiCent);
  });

  it('PS7: zugesagte, noch nicht ausgezahlte Darlehen zählen in die Einkommensgrenze', () => {
    const bank: Bank = { id: 'B1', typ: 'REGIONAL', profil: 'A', werte: profilMitte('A') };
    const e: AntragEingabe = {
      objekt: {
        kaufpreisCent: eur(100_000),
        marktwertCent: eur(100_000),
        bundesland: 'HB',
        nkmIstMonatCent: eur(600),
        kalteBkMonatCent: eur(80),
        mietvertragVorhanden: true,
        maklerSatzBp: null,
      },
      darlehenWunschCent: eur(70_000),
      zinsbindungJahre: 10,
      anfTilgungBp: bp(200),
      ekEinsatzCent: eur(38_000),
      person: {
        nettoMonatCent: eur(2_000),
        beschaeftigung: 'UNBEFRISTET',
        personen: 1,
        wohnkostenMonatCent: eur(800),
        lebenshaltungIstMonatCent: eur(1_000),
        ratenMonatCent: cents(0),
        dispoRahmenCent: cents(0),
        kartenRahmenCent: cents(0),
        schufaNegativ: false,
      },
      liquideCent: eur(80_000),
      bestand: [
        {
          nkmIstMonatCent: eur(900),
          kalteBkMonatCent: eur(60),
          kapitaldienstMonatCent: eur(300),
          nuKostenMonatCent: eur(40),
          restschuldCent: eur(50_000),
          marktwertCent: eur(100_000),
        },
      ],
      unterlagen: [],
    };
    const neu = { sollzinsBp: bp(400), anrechenbareMieteMonatCent: eur(600), marktwertCent: eur(100_000) };
    const ohne = portfolioTraegt(e, bank, neu);
    const mit = portfolioTraegt({ ...e, zugesagtCent: eur(600_000) }, bank, neu);
    expect(mit.zahlen.schuldenNachKaufCent).toBe(ohne.zahlen.schuldenNachKaufCent + eur(600_000));
    expect(ohne.kriterien.einkommenOk).toBe(true);
    expect(mit.kriterien.einkommenOk).toBe(false);
    expect(mit.traegt).toBe(false);
  });
});
