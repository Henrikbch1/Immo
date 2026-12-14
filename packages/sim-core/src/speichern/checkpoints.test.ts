import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { anwenden, type BefehlDaten, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { pw } from '../parameter/parameter.ts';
import { MPB_GILT, weltMit } from '../testhelfer/bestand.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import {
  anlassJahresbeginn,
  anlassVorBefehl,
  checkpointsAktiv,
  checkpointsVon,
  checkpointZurueck,
  type Keyframe,
  letzterKeyframe,
  mitCheckpoint,
  mitKeyframe,
} from './keyframes.ts';
import { type Spielstand, spielstandHash } from './spielstand.ts';

const WELT = weltMit(MPB_GILT);
const SEED = '00112233445566778899aabbccddeeff';

function lern(): Spielstand {
  return neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT, hilfestufe: 1 });
}
const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), WELT);

/** Wie der Spielstand-Store: vor einem unumkehrbaren Befehl ein Checkpoint, dann der Befehl. */
function mitAnlass(
  s: Spielstand,
  kf: readonly Keyframe[],
  d: BefehlDaten,
): { s: Spielstand; kf: readonly Keyframe[] } {
  const b = befehl(s, d);
  const a = anlassVorBefehl(s, b);
  return { s: anwenden(s, b, WELT), kf: a ? mitCheckpoint(kf, s, a) : kf };
}

describe('Checkpoints im Lernmodus', () => {
  it('nur bei Hilfestufe 1 gibt es Checkpoints', () => {
    expect(checkpointsAktiv(lern())).toBe(true);
    expect(checkpointsAktiv(neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT }))).toBe(false);
    const s = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
    const b = befehl(s, { typ: 'besichtigungBuchen', angebotId: aktiveAngebotIds(s, 'R01')[0] as string });
    expect(anlassVorBefehl(s, b)).toBeNull();
  });

  it('vor jeder unumkehrbaren Aktion mit Angebot im Anlass, vor umkehrbaren keiner', () => {
    const s = lern();
    const id = aktiveAngebotIds(s, 'R01')[0] as string;
    expect(anlassVorBefehl(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: id }))).toEqual({
      art: 'ENTSCHEIDUNG',
      befehlTyp: 'besichtigungBuchen',
      angebotId: id,
    });
    expect(anlassVorBefehl(s, befehl(s, { typ: 'merken', angebotId: id }))).toBeNull();
    const k = tue(s, { typ: 'dealStarten', angebotId: id });
    expect(anlassVorBefehl(k, befehl(k, { typ: 'kaufangebot', dealId: 'D1', preisCent: 1 }))?.angebotId).toBe(
      id,
    );
  });

  it('Jahresbeginn: nur im Januar, nur einmal je Monat', () => {
    let s = lern();
    expect(anlassJahresbeginn(s, [])).toBeNull(); // November
    s = monatsSchritt(monatsSchritt(s, WELT), WELT); // Januar
    const a = anlassJahresbeginn(s, []);
    expect(a).toEqual({ art: 'JAHRESBEGINN' });
    const kf = mitCheckpoint([], s, a as NonNullable<typeof a>);
    expect(anlassJahresbeginn(s, kf)).toBeNull();
  });

  it('Zurückspringen ergibt denselben Hash wie der damalige Stand, Wiederholung dasselbe Zufallsergebnis (INV-07)', () => {
    let s = lern();
    let kf: readonly Keyframe[] = mitKeyframe([], s);
    const id = aktiveAngebotIds(s, 'R01')[0] as string;
    const vorher = spielstandHash(s);
    ({ s, kf } = mitAnlass(s, kf, { typ: 'besichtigungBuchen', angebotId: id }));
    const nachErsterLauf = (() => {
      let x = monatsSchritt(s, WELT);
      x = monatsSchritt(x, WELT);
      return spielstandHash(x);
    })();
    const z = checkpointZurueck(kf, 0);
    expect(z).not.toBeNull();
    const zurueck = z as NonNullable<typeof z>;
    expect(spielstandHash(zurueck.stand)).toBe(vorher);
    // dieselben Befehle noch einmal: dasselbe Ergebnis
    let y = tue(zurueck.stand, { typ: 'besichtigungBuchen', angebotId: id });
    y = monatsSchritt(monatsSchritt(y, WELT), WELT);
    expect(spielstandHash(y)).toBe(nachErsterLauf);
    // der Zielpunkt selbst und spätere Checkpoints fallen weg, der Startkeyframe bleibt
    expect(checkpointsVon(zurueck.keyframes)).toHaveLength(0);
    expect(zurueck.keyframes.filter((k) => !k.anlass)).toHaveLength(1);
  });

  it('ein Jahresbeginn-Checkpoint bleibt nach dem Rücksprung erhalten, damit du erneut dorthin kannst', () => {
    const s = lern();
    const kf = mitCheckpoint(mitKeyframe([], s), s, { art: 'JAHRESBEGINN' });
    const z = checkpointZurueck(kf, 0);
    expect(z).not.toBeNull();
    const nochmal = checkpointZurueck((z as NonNullable<typeof z>).keyframes, 0);
    expect(nochmal?.ziel.anlass?.art).toBe('JAHRESBEGINN');
    expect(spielstandHash(nochmal?.stand as typeof s)).toBe(spielstandHash(s));
  });

  it('ohne Lernmodus oder mit unbekannter Nummer gibt es kein Zurück', () => {
    const frei = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
    expect(
      checkpointZurueck([{ monat: frei.uhr.monat, stand: frei, anlass: { art: 'JAHRESBEGINN' } }], 0),
    ).toBeNull();
    expect(checkpointZurueck([], 0)).toBeNull();
  });

  it('Speicherbudget: höchstens `lernmodus.checkpoint.max`, die ältesten fallen zuerst weg, Jahres-Keyframes bleiben', () => {
    const s = lern();
    let kf: readonly Keyframe[] = mitKeyframe([], s);
    const max = pw('lernmodus.checkpoint.max');
    let x = s;
    for (let i = 0; i < max + 5; i++) {
      x = monatsSchritt(x, WELT);
      kf = mitCheckpoint(kf, x, { art: 'JAHRESBEGINN' });
    }
    const cps = checkpointsVon(kf);
    expect(cps).toHaveLength(max);
    expect(cps[0]?.monat).toBe(s.uhr.monat + 6);
    expect(kf.filter((k) => !k.anlass)).toHaveLength(1);
    expect(letzterKeyframe(kf, x.uhr.monat)?.monat).toBe(s.uhr.monat);
  });

  it('jährliche Keyframes zählen unabhängig von Checkpoints im gleichen Monat', () => {
    const s = lern();
    const kf = mitCheckpoint([], s, { art: 'ENTSCHEIDUNG', befehlTyp: 'besichtigungBuchen' });
    expect(mitKeyframe(kf, s)).toHaveLength(2);
  });
});
