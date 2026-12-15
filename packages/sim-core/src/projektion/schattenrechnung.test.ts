import { describe, expect, it } from 'vitest';
import type { Darlehen, Kreditantrag } from '../bank/typen.ts';
import { berechneDarlehen } from '../kalkulation/darlehen.ts';
import { bp, cents } from '../kern/geld.ts';
import { jahrVon, monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { schattenrechnung, schattenrechnungenImJahr } from './schattenrechnung.ts';

const WELT = weltMit(MPB_GILT);
const s0 = startMitObjekt(WELT);
const MONAT = monthIndex(2026, 4);

function mitZusage(
  s: Spielstand,
  bindung: 5 | 10 | 15 | 20,
  status: Kreditantrag['status'] = 'ANGENOMMEN',
): Spielstand {
  const darlehen = {
    id: 'L1',
    bankId: 'B1',
    dealId: 'D1',
    objektId: 'O1',
    ursprungCent: cents(20_000_000),
    restschuldCent: cents(19_000_000),
    sollzinsBp: bp(350),
    anfTilgungBp: bp(200),
    rateCent: cents(91_667),
    bindungEnde: (MONAT + bindung * 12) as typeof MONAT,
    status: 'AUSGEZAHLT',
  } satisfies Darlehen;
  const antrag = {
    id: 'A1',
    dealId: 'D1',
    bankId: 'B1',
    gestellt: MONAT,
    antwortMonat: MONAT,
    basiszinsBp: bp(330),
    status,
    eingabe: {} as Kreditantrag['eingabe'],
    entscheidung: {
      typ: 'ZUSAGE',
      darlehenCent: cents(20_000_000),
      sollzinsBp: bp(350),
      zinsbindungJahre: bindung,
      anfTilgungBp: bp(200),
      rateCent: cents(91_667),
      gueltigBis: MONAT,
      auflagen: [],
      gruende: [],
    },
  } satisfies Kreditantrag;
  return {
    ...s,
    darlehen: { ...s.darlehen, L1: darlehen },
    bank: { ...s.bank, antraege: { ...s.bank.antraege, A1: antrag } },
  };
}

describe('Schattenrechnung (03 §3.7.4, Z20 T8)', () => {
  it('ohne angenommene Zusage kein Ergebnis (AK-O09-3)', () => {
    expect(schattenrechnung(s0, 'L1')).toBeUndefined();
    expect(schattenrechnung(mitZusage(s0, 10, 'BEANTWORTET'), 'L1')).toBeUndefined();
    const ohneAntrag = mitZusage(s0, 10);
    expect(
      schattenrechnung({ ...ohneAntrag, bank: { ...ohneAntrag.bank, antraege: {} } }, 'L1'),
    ).toBeUndefined();
  });

  it('dein Weg rechnet die Zusage über den Horizont, die Alternative ist die beste andere Zinsbindung', () => {
    const r = schattenrechnung(mitZusage(s0, 10), 'L1');
    if (!r) throw new Error('erwartet');
    const plan = berechneDarlehen({
      betrag: cents(20_000_000),
      sollzins: bp(350),
      anfangstilgung: bp(200),
      zinsbindungJahre: 10,
    });
    const h = pw('debrief.schatten.horizont');
    expect(r.horizontMonate).toBe(h);
    expect(r.deinWeg.zinsenCent).toBe(plan.plan.slice(0, h).reduce((a, z) => a + z.zins, 0));
    expect(r.deinWeg.rateCent).toBe(plan.monatsrate);
    expect(r.alternative.bindungJahre).not.toBe(10);
    const erwarteterZins =
      350 -
      pw('bank.basiszins.aufschlag.10') +
      pw(`bank.basiszins.aufschlag.${r.alternative.bindungJahre as 5}`);
    expect(r.alternative.sollzinsBp).toBe(erwarteterZins);
    expect(r.deltaVermoegenCent).toBe(r.deinWeg.zinsenCent - r.alternative.zinsenCent);
    expect(r.deltaRateCent).toBe(r.alternative.rateCent - r.deinWeg.rateCent);
  });

  it('„damals erkennbar“ folgt den Regeln aus T0 und ist nie leer', () => {
    for (const j of [5, 10, 15, 20] as const) {
      const r = schattenrechnung(mitZusage(s0, j), 'L1');
      if (!r) throw new Error('erwartet');
      if (r.deltaVermoegenCent <= 0)
        expect([r.damalsErkennbar, r.grund]).toEqual(['NEIN', 'DEIN_WEG_GUENSTIGER']);
      else if (r.alternative.bindungJahre < j)
        expect([r.damalsErkennbar, r.grund]).toEqual(['TEILWEISE', 'GUENSTIGER_KUERZERE_BINDUNG']);
      else expect([r.damalsErkennbar, r.grund]).toEqual(['JA', 'GUENSTIGER_GLEICHE_BINDUNG']);
    }
  });

  it('nutzt nur den Snapshot: späterer Zins, Restschuld und Markt ändern nichts', () => {
    const s = mitZusage(s0, 10);
    const r = schattenrechnung(s, 'L1');
    const L1 = s.darlehen.L1 as Darlehen;
    const spaeter: Spielstand = {
      ...s,
      darlehen: { ...s.darlehen, L1: { ...L1, sollzinsBp: bp(700), restschuldCent: cents(1) } },
    };
    expect(schattenrechnung(spaeter, 'L1')).toEqual(r);
  });

  it('rechnet auf einer Kopie: der Hash bleibt (INV-08)', () => {
    const s = mitZusage(s0, 10);
    const vorher = spielstandHash(s);
    schattenrechnung(s, 'L1');
    schattenrechnungenImJahr(s, jahrVon(MONAT));
    expect(spielstandHash(s)).toBe(vorher);
  });

  it('im Debrief höchstens debrief.schatten.anzahl, nur Entscheidungen des Jahres', () => {
    const s = mitZusage(s0, 10);
    expect(schattenrechnungenImJahr(s, jahrVon(MONAT))).toHaveLength(1);
    expect(schattenrechnungenImJahr(s, jahrVon(MONAT) + 1)).toHaveLength(0);
    expect(pw('debrief.schatten.anzahl')).toBe(2);
  });
});
