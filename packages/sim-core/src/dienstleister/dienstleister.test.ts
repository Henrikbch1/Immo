import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { anwenden, BefehlFehler, befehl, validieren } from '../befehle/befehle.ts';
import { fehlerRateBp } from '../betriebskosten/abrechnung.ts';
import { ARTEN } from '../buch/arten.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import {
  AUFGABEN,
  ROLLEN,
  type Rolle,
  uebernommeneAufgaben,
  WAEHLBARE_ROLLEN,
} from '../spieler/delegation.ts';
import { verwaltungsBedarf } from '../spieler/zeitbudget.ts';
import { STEUER_KLASSE } from '../steuer/klassen.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { honorarMonatCent, istWaehlbar, vergleich } from './logik.ts';
import { qualitaetsMinderungBp } from './qualitaet.ts';

const WELT = weltMit(MPB_GILT);

function mitObjekt(): Spielstand {
  return startMitObjekt(WELT);
}

describe('Delegationsmatrix (Recherche 12 §8.3)', () => {
  const erwartet: Record<Rolle, string[]> = {
    HAUSVERWALTUNG: ['MIETBUCHUNG', 'NKA', 'HAUSORDNUNG', 'RUECKLAGE', 'MAHNWESEN'],
    MIETVERWALTUNG: ['MIETBUCHUNG', 'NKA', 'HAUSORDNUNG', 'MAHNWESEN'],
    SEV: ['MIETBUCHUNG', 'NKA', 'MAHNWESEN'],
    WEG_VERWALTER: ['NKA', 'HAUSORDNUNG', 'RUECKLAGE'],
  };
  it.each(ROLLEN)('%s übernimmt die Aufgaben laut Tabelle', (rolle) => {
    expect([...uebernommeneAufgaben(rolle)]).toEqual(erwartet[rolle]);
  });
  it('Steuerinfos und Mietoptimierung bleiben bei dir: keine Rolle übernimmt eine fremde Aufgabe', () => {
    for (const r of ROLLEN) for (const a of uebernommeneAufgaben(r)) expect(AUFGABEN).toContain(a);
    expect(WAEHLBARE_ROLLEN).not.toContain('WEG_VERWALTER');
    expect(istWaehlbar('WEG_VERWALTER')).toBe(false);
  });
});

describe('Fehlerrate und Qualität', () => {
  it('Property: höhere Qualität, niedrigere oder gleiche Fehlerrate', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 0, max: 20 }),
        (a, b, erf) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          return fehlerRateBp('SONSTIGE', erf, hi) <= fehlerRateBp('SONSTIGE', erf, lo);
        },
      ),
    );
  });
  it('Minderung ist begrenzt durch den Parameter', () => {
    expect(qualitaetsMinderungBp(10_000)).toBe(pw('dienstleister.fehler.minderungMax'));
    expect(qualitaetsMinderungBp(0)).toBe(0);
  });
  it('ohne Dienstleister bleibt die Rate wie bisher', () => {
    expect(fehlerRateBp('SONSTIGE', 3)).toBe(fehlerRateBp('SONSTIGE', 3, undefined));
  });
});

describe('Delegation im Spiel', () => {
  it('delegieren senkt den AP-Bedarf, erhöht die Kosten, bucht nicht umlagefähig und wirkt im Folgemonat', () => {
    const s0 = mitObjekt();
    const bedarf0 = verwaltungsBedarf(s0);
    const s1 = tue(s0, WELT, { typ: 'delegieren', objektId: 'O1', rolle: 'HAUSVERWALTUNG' });
    expect(s1.zeit.delegiert.O1?.rolle).toBe('HAUSVERWALTUNG');
    expect(verwaltungsBedarf(s1)).toBeLessThan(bedarf0);
    const giro = s1.konten.giroCent;
    const s2 = monate(s1, WELT, 2);
    const honorar = s2.journal.filter((b) => b.art === 'VERWALTER_HONORAR');
    expect(honorar.length).toBeGreaterThan(0);
    expect(honorar[0]?.betragCent).toBe(-honorarMonatCent(s2, 'O1', 'HAUSVERWALTUNG'));
    expect(honorar[0]?.betrkvNr).toBeUndefined();
    expect(giro).toBeGreaterThan(0);
    expect(pruefeInvarianten(s2)).toEqual([]);
    expect(s2.zeit.apFrei).toBeGreaterThan(mitObjektNachMonaten(2).zeit.apFrei);
  });

  it('Honorar ist nie umlagefähig und steuerlich sofort abziehbar', () => {
    expect(ARTEN.VERWALTER_HONORAR.stufe).toBe('OPERATIV');
    expect(STEUER_KLASSE.VERWALTER_HONORAR).toBe('WK_SOFORT');
  });

  it('kündigen erst nach der Mindestlaufzeit, dann ist der Vertrag weg', () => {
    const s1 = tue(mitObjekt(), WELT, { typ: 'delegieren', objektId: 'O1', rolle: 'SEV' });
    const k = befehl(s1, { typ: 'delegationKuendigen', objektId: 'O1' });
    expect(validieren(s1, k, WELT)?.code).toBe('VERTRAG_LAEUFT');
    expect(() => anwenden(s1, k, WELT)).toThrow(BefehlFehler);
    const s2 = monate(s1, WELT, pw('dienstleister.laufzeit.min'));
    const s3 = tue(s2, WELT, { typ: 'delegationKuendigen', objektId: 'O1' });
    expect(s3.zeit.delegiert.O1).toBeUndefined();
  });

  it('Fehlerfälle: Rolle ungültig, doppelt, unbekanntes Objekt', () => {
    const s0 = mitObjekt();
    const b = (rolle: Rolle, objektId = 'O1') => befehl(s0, { typ: 'delegieren', objektId, rolle });
    expect(validieren(s0, b('WEG_VERWALTER'), WELT)?.code).toBe('ROLLE_UNGUELTIG');
    expect(validieren(s0, b('SEV', 'O9'), WELT)?.code).toBe('OBJEKT_UNBEKANNT');
    const s1 = tue(s0, WELT, { typ: 'delegieren', objektId: 'O1', rolle: 'SEV' });
    expect(validieren(s1, befehl(s1, { typ: 'delegieren', objektId: 'O1', rolle: 'SEV' }), WELT)?.code).toBe(
      'DELEGATION_EXISTIERT',
    );
    expect(validieren(s0, befehl(s0, { typ: 'delegationKuendigen', objektId: 'O1' }), WELT)?.code).toBe(
      'DELEGATION_UNBEKANNT',
    );
  });

  it('Vergleich liefert alle drei Größen mit Rechenweg und ändert nichts', () => {
    const s = mitObjekt();
    const vorher = JSON.stringify(s);
    const v = vergleich(s, 'O1', 'HAUSVERWALTUNG');
    expect(v.apFreiDelta).toBeGreaterThan(0);
    expect(v.kostenMonatCent).toBe(honorarMonatCent(s, 'O1', 'HAUSVERWALTUNG'));
    expect(v.fehlerrisikoDelta).toBeLessThanOrEqual(0);
    expect(v.erklaerung.ap.wert).toBe(v.apFreiDelta);
    expect(v.erklaerung.kosten.wert).toBe(v.kostenMonatCent);
    expect(v.erklaerung.kosten.enthaeltSchaetzung).toBe(true);
    expect(v.erklaerung.fehler.wert).toBe(v.fehlerrisikoDelta);
    expect(JSON.stringify(s)).toBe(vorher);
    // Mehr Aufgaben, mehr Ersparnis: Hausverwaltung vor Mietverwaltung vor SEV.
    expect(v.apFreiDelta).toBeGreaterThanOrEqual(vergleich(s, 'O1', 'MIETVERWALTUNG').apFreiDelta);
    expect(vergleich(s, 'O1', 'MIETVERWALTUNG').apFreiDelta).toBeGreaterThanOrEqual(
      vergleich(s, 'O1', 'SEV').apFreiDelta,
    );
  });

  it('Determinismus: gleiche Befehle, gleicher Stand', () => {
    const lauf = () =>
      monate(tue(mitObjekt(), WELT, { typ: 'delegieren', objektId: 'O1', rolle: 'MIETVERWALTUNG' }), WELT, 3);
    expect(JSON.stringify(lauf())).toBe(JSON.stringify(lauf()));
  });
});

describe('Mahnwesen bei Delegation', () => {
  function schlechterZahler(): Spielstand {
    const s = mitObjekt();
    const mv = s.mietvertraege.MV1 as Spielstand['mietvertraege'][string];
    const m = s.mieter[mv.mieterId] as Spielstand['mieter'][string];
    return {
      ...s,
      mieter: {
        ...s.mieter,
        [m.id]: {
          ...m,
          latent: { ...m.latent, zahlungsneigungBp: 0 as never, zahlungsfaehigkeitBp: 0 as never },
        },
      },
    };
  }
  function bisVerzug(s0: Spielstand): Spielstand {
    let x = s0;
    for (let i = 0; i < 24 && (x.mietvertraege.MV1 as { rueckstandCent: number }).rueckstandCent === 0; i++)
      x = monate(x, WELT, 1);
    return x;
  }
  it('Mietverwaltung mahnt ohne Entscheidung und berichtet; ohne Vertrag bleibt es deine Entscheidung', () => {
    const mit = bisVerzug(
      tue(schlechterZahler(), WELT, { typ: 'delegieren', objektId: 'O1', rolle: 'MIETVERWALTUNG' }),
    );
    const nachrichten = Object.values(mit.posteingang);
    expect(nachrichten.some((n) => n.code === 'VERWALTER_MAHNUNG')).toBe(true);
    expect(nachrichten.some((n) => n.code === 'MIETER_VERZUG')).toBe(false);
    expect((mit.mietvertraege.MV1 as { stufe?: string }).stufe).toBe('MAHNUNG');
    const ohne = bisVerzug(schlechterZahler());
    expect(Object.values(ohne.posteingang).some((n) => n.code === 'MIETER_VERZUG')).toBe(true);
    expect(Object.values(ohne.posteingang).some((n) => n.code === 'VERWALTER_MAHNUNG')).toBe(false);
  });
});

function mitObjektNachMonaten(n: number): Spielstand {
  return monate(mitObjekt(), WELT, n);
}
