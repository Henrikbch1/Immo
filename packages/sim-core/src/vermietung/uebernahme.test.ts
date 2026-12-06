import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { mieteAm, unveraendertSeit } from './mieterhoehung.ts';
import { vorgeschichte } from './uebernahme.ts';

const UEBERGABE = monthIndex(2027, 3);

describe('Vorgeschichte übernommener Verträge (§ 566 BGB, LR-75)', () => {
  it('Property: Beginn vor der Übergabe, Erhöhung des Verkäufers im Kappungsfenster und höchstens um den Höchstsatz', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 8 }),
        fc.integer({ min: 10_000, max: 300_000 }),
        (seed, miete) => {
          const v = vorgeschichte(seed, 'O1', UEBERGABE, cents(miete));
          const dauer = UEBERGABE - v.beginn;
          expect(dauer).toBeGreaterThanOrEqual(pw('lease.uebernahme.mietdauerMin'));
          expect(dauer).toBeLessThanOrEqual(pw('lease.uebernahme.mietdauerMax'));
          if (v.letzteErhoehung === undefined) {
            expect(v.historie).toBeUndefined();
            return;
          }
          expect(v.letzteErhoehung).toBeGreaterThan(v.beginn);
          expect(v.letzteErhoehung).toBeLessThan(UEBERGABE);
          expect(UEBERGABE - v.letzteErhoehung).toBeLessThanOrEqual(
            pw('lease.mieterhoehung.kappungJahre') * 12,
          );
          const vorher = v.historie?.[0]?.kaltmieteCent ?? 0;
          expect(vorher).toBeLessThan(miete);
          expect((miete - vorher) * 10_000).toBeLessThanOrEqual(
            vorher * pw('lease.uebernahme.erhoehungMaxBp') + 10_000,
          );
        },
      ),
    );
  });

  it('deterministisch je Seed und Objekt; Sperrfrist und Kappungsbasis zählen ab dem Verkäufer', () => {
    const a = vorgeschichte('s', 'O1', UEBERGABE, cents(60_000));
    expect(vorgeschichte('s', 'O1', UEBERGABE, cents(60_000))).toEqual(a);
    let mit: ReturnType<typeof vorgeschichte> | undefined;
    for (let i = 0; i < 50 && !mit; i++) {
      const v = vorgeschichte(`seed-${i}`, 'O1', UEBERGABE, cents(60_000));
      if (v.letzteErhoehung !== undefined) mit = v;
    }
    expect(mit).toBeDefined();
    const mv = { ...mit, kaltmieteCent: cents(60_000) } as Parameters<typeof mieteAm>[0];
    expect(unveraendertSeit(mv)).toBe(mit?.letzteErhoehung);
    expect(mieteAm(mv, (mv.beginn + 0) as MonthIndex)).toBe(mit?.historie?.[0]?.kaltmieteCent);
    expect(mieteAm(mv, UEBERGABE)).toBe(60_000);
  });
});
