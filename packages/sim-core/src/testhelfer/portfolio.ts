/**
 * Fixture für Portfolio-Tests (Z14): ein großer Bestand aus Kopien eines echten Kaufs (Objekt O1, Einheiten, Mieter,
 * Mietverträge, Darlehen). Nur für Tests, nicht aus `index.ts` exportiert. Die Kopien teilen sich das Angebot (Wert und
 * Mängel), unterscheiden sich in Kennung, Region-Zuordnung und Darlehen; das reicht für Zeilenzahl und Laufzeit.
 */
import { mfhEinheitId } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { bp, cents } from '../kern/geld.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Einheit, Mieter, Mietvertrag } from '../vermietung/typen.ts';
import type { Welt } from '../welt/typen.ts';
import { startMitObjekt, weltMit } from './bestand.ts';

export interface PortfolioFixture {
  s: Spielstand;
  welt: Welt;
}

/** Bestand mit `n` Mehrfamilienhäusern (je Haus die Einheiten des echten Kaufs). */
export function portfolioFixture(
  n: number,
  mpb?: Parameters<typeof weltMit>[0],
  eigeneWelt?: Welt,
): PortfolioFixture {
  const welt = eigeneWelt ?? weltMit(mpb);
  const basis = startMitObjekt(welt, undefined, 'MFH');
  const o1 = basis.objekte.O1 as Objekt;
  const einheiten = Object.values(basis.einheiten).filter((e) => e.objektId === 'O1');
  const objekte: Record<string, Objekt> = { O1: o1 };
  const eMap: Record<string, Einheit> = { ...basis.einheiten };
  const mvMap: Record<string, Mietvertrag> = { ...basis.mietvertraege };
  const mieter: Record<string, Mieter> = { ...basis.mieter };
  const darlehen = { ...basis.darlehen };
  let mv = Object.keys(basis.mietvertraege).length;
  for (let i = 2; i <= n; i++) {
    const id = `O${i}`;
    const darlehenId = `K${i}`;
    objekte[id] = { ...o1, id, darlehenIds: i % 3 === 0 ? [] : [darlehenId] };
    if (i % 3 !== 0) {
      darlehen[darlehenId] = {
        id: darlehenId,
        bankId: i % 2 === 0 ? 'B1' : 'B2',
        dealId: o1.dealId,
        objektId: id,
        ursprungCent: cents(15_000_000 + (i % 7) * 1_000_000),
        restschuldCent: cents(14_000_000 + (i % 7) * 1_000_000),
        sollzinsBp: bp(380 + (i % 5) * 20),
        anfTilgungBp: bp(200),
        rateCent: cents(70_000),
        bindungEnde: (basis.uhr.monat + 6 + (i % 40)) as never,
        auszahlung: o1.nlw,
        status: 'AUSGEZAHLT',
      };
    }
    einheiten.forEach((e, k) => {
      const eid = mfhEinheitId(id, k + 1);
      let neu: Einheit = { ...e, id: eid, objektId: id, bewerberIds: [] };
      const alt = e.mvId ? basis.mietvertraege[e.mvId] : undefined;
      if (alt) {
        mv += 1;
        const mvId = `MV${mv}`;
        const mieterId = `M-${id}-${k + 1}`;
        mvMap[mvId] = { ...alt, id: mvId, einheitId: eid, mieterId };
        const m = basis.mieter[alt.mieterId];
        if (m) mieter[mieterId] = { ...m, id: mieterId };
        neu = { ...neu, mvId };
      }
      eMap[eid] = neu;
    });
  }
  const s: Spielstand = {
    ...basis,
    objekte,
    einheiten: eMap,
    mietvertraege: mvMap,
    mieter,
    darlehen,
  };
  return { s, welt };
}
