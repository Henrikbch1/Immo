import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bp } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import type { MakroZustand } from '../makro/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { regionSchritt, regionStart } from './logik.ts';
import { regionParameter } from './parameter.ts';

const SEED = '00112233445566778899aabbccddeeff';
const P = regionParameter();
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const WELT = baueWelt([BREMEN]);
const START = makroStart(makroParameter());
const makro = (faktor: number): MakroZustand => ({
  ...START,
  vpiJahresrateBp: bp(200),
  preisIdxNat: Math.max(1, Math.round(START.preisIdxNat * faktor)),
});

describe('Phasenautomat v2: Wechsel nur aus den Eingängen (Z17 T3)', () => {
  it('ohne Bewegung des nationalen Preises wechselt die Phase nie, phaseSeit bleibt leer', () => {
    let z = regionStart(BREMEN, P);
    for (let t = 1; t <= 60; t++) {
      const n = regionSchritt(z, BREMEN, makro(1), P, strom(SEED, 'REGION', t, BREMEN.ars), t);
      if (n.phase !== z.phase) expect(n.phaseSeit).toBe(t);
      z = n;
    }
    expect(z.phaseSeit).toBeUndefined();
  });

  it('ein Preisrutsch des nationalen Index führt in die KORREKTUR und setzt phaseSeit auf diesen Monat', () => {
    let z = regionStart(BREMEN, P);
    let nat = 1;
    let kippMonat: number | undefined;
    for (let t = 1; t <= 24; t++) {
      nat *= 0.97;
      const n = regionSchritt(z, BREMEN, makro(nat), P, strom(SEED, 'REGION', t, BREMEN.ars), t);
      if (n.phase === 'KORREKTUR' && z.phase !== 'KORREKTUR') kippMonat = t;
      z = n;
    }
    expect(kippMonat).toBeDefined();
    expect(z.phaseSeit).toBeGreaterThanOrEqual(kippMonat as number);
  });

  it('Angebotsdruck: in KORREKTUR und TAL höher als im BOOM (antizyklische Chancen, 02 §2.2)', () => {
    expect(P.druckBp.KORREKTUR).toBeGreaterThan(P.druckBp.BOOM);
    expect(P.druckBp.TAL).toBeGreaterThan(P.druckBp.BOOM);
    expect(P.druckBp.TAL).toBeGreaterThan(P.druckBp.UEBERHITZUNG);
  });
});

describe('„Region kippt“ erscheint mit Verzug als Zeitungsmeldung (Z17 T3)', () => {
  it('die Nachricht kommt genau `region.kippt.verzug` Monate nach dem Wechsel der Heimatregion', () => {
    let s: Spielstand = { ...neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT }), makro: makro(1) };
    let nat = 1;
    let seit: number | undefined;
    for (let i = 0; i < 18; i++) {
      nat *= 0.97;
      s = monatsSchritt({ ...s, makro: makro(nat) }, WELT);
      seit ??= s.regionen[s.spieler.regionId]?.phaseSeit;
    }
    expect(seit).toBeDefined();
    const meldungen = Object.values(s.posteingang).filter((n) => n.code === 'REGION_KIPPT');
    expect(meldungen.length).toBeGreaterThan(0);
    const m = meldungen[0];
    expect(m?.monat).toBe((seit as number) + P.kipptVerzugMonate);
    expect(m?.params.phase).toBeDefined();
  });
});
