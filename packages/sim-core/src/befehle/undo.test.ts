import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { bucheSofort } from '../buch/konto.ts';
import { PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents } from '../kern/geld.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { anwenden, type BefehlDaten, type BefehlTyp, befehl } from './befehle.ts';
import { istIrreversibel, KATALOG } from './katalog.ts';
import { neuesSpiel } from './neuesSpiel.ts';
import { letzterRueckgaengigBefehl, rueckgaengig, undoGrenze } from './undo.ts';

const SEED = '00112233445566778899aabbccddeeff';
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

function start(): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
  return bucheSofort(
    { ...s, spieler: { ...s.spieler, nettoMonatCent: 800_000 } },
    {
      art: 'START',
      betragCent: 2_000_000_00,
    },
  );
}
function tue(s: Spielstand, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), WELT);
}
function angebotId(s: Spielstand, n = 0): string {
  return aktiveAngebotIds(s, 'R01')[n] as string;
}

describe('Katalog (02 §1.4)', () => {
  it('jeder Befehlstyp ist klassifiziert, Informationsgewinn und Gegenreaktion sind irreversibel', () => {
    const typen: BefehlTyp[] = Object.keys(KATALOG) as BefehlTyp[];
    const irr = typen.filter((t) => KATALOG[t].irreversibel === true).sort();
    expect(irr).toEqual(
      [
        'angebotAnnehmen',
        'beurkunden',
        'besichtigungBuchen',
        'bestaetigungAnfragen',
        'bewerberPruefen',
        'frageStellen',
        'gegenangebotAnnehmen',
        'dokumentLesen',
        'dokumenteAbschliessen',
        'genauerHinsehen',
        'gutachtenBeauftragen',
        'gutachterBestellen',
        'kaufangebot',
        'kreditanfrage',
        'stelleAnsehen',
        'unterlagenAnfordern',
        'verkaufAbbrechen',
      ].sort(),
    );
    for (const t of ['merken', 'dealStarten', 'kreditangebotAnnehmen'] as const) {
      expect(KATALOG[t].irreversibel).toBe(false);
    }
  });
});

describe('Undo im Monat (INV-06, INV-07)', () => {
  it('eine Nachricht zu lesen ist kein eigener Schritt: Rückgängig trifft die Handlung davor, gelesen bleibt gelesen', () => {
    const s0 = start();
    const [n1, n2] = Object.keys(monatsSchritt(s0, WELT).posteingang);
    const s = monatsSchritt(s0, WELT);
    if (!n1) throw new Error('Nachricht fehlt');
    const nurGelesen = tue(s, { typ: 'nachrichtLesen', nachrichtId: n1 });
    expect(letzterRueckgaengigBefehl(s, nurGelesen)).toBeNull();
    expect(rueckgaengig(s, nurGelesen, WELT)).toEqual({ fehler: 'BARRIERE' });
    const gemerkt = tue(s, { typ: 'merken', angebotId: angebotId(s) });
    let danach = tue(gemerkt, { typ: 'nachrichtLesen', nachrichtId: n1 });
    if (n2) danach = tue(danach, { typ: 'nachrichtLesen', nachrichtId: n2 });
    expect(letzterRueckgaengigBefehl(s, danach)?.typ).toBe('merken');
    const zurueck = rueckgaengig(s, danach, WELT);
    if ('fehler' in zurueck) throw new Error(zurueck.fehler);
    expect(zurueck.posteingang[n1]?.gelesen).toBe(true);
    expect(zurueck.befehlslog.map((b) => b.typ)).not.toContain('merken');
    const ids = zurueck.befehlslog.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Wer nur gelesen hat, steht genauso da wie nach dem Zurücknehmen.
    let vergleich = tue(s, { typ: 'nachrichtLesen', nachrichtId: n1 });
    if (n2) vergleich = tue(vergleich, { typ: 'nachrichtLesen', nachrichtId: n2 });
    expect(spielstandHash(zurueck)).toBe(spielstandHash(vergleich));
  });

  it('ohne Befehl im Monat: LEER; über „Weiter“ hinweg ebenfalls', () => {
    const s = start();
    expect(rueckgaengig(s, s, WELT)).toEqual({ fehler: 'LEER' });
    const a = tue(s, { typ: 'merken', angebotId: angebotId(s) });
    const n = monatsSchritt(a, WELT);
    // Der Snapshot des Vormonats gehört nicht mehr zum aktuellen Monat.
    expect(rueckgaengig(s, n, WELT)).toEqual({ fehler: 'LEER' });
    expect(rueckgaengig(n, n, WELT)).toEqual({ fehler: 'LEER' });
  });

  it('umkehrbare Befehle gehen einzeln zurück, der Ausgangszustand kommt wieder (Hash)', () => {
    const s0 = start();
    const id = angebotId(s0);
    const s1 = tue(s0, { typ: 'merken', angebotId: id });
    const s2 = tue(s1, { typ: 'merkNotiz', angebotId: id, text: 'schöne Lage' });
    const u1 = rueckgaengig(s0, s2, WELT) as Spielstand;
    expect(spielstandHash(u1)).toBe(spielstandHash(s1));
    const u2 = rueckgaengig(s0, u1, WELT) as Spielstand;
    expect(spielstandHash(u2)).toBe(spielstandHash(s0));
    expect(rueckgaengig(s0, u2, WELT)).toEqual({ fehler: 'LEER' });
  });

  it('Replay prüft jeden Befehl: passt ein Befehl nicht zum Snapshot, UNGUELTIG statt Ausnahme', () => {
    const s0 = start();
    const id = angebotId(s0);
    const s2 = tue(tue(s0, { typ: 'merken', angebotId: id }), { typ: 'merkNotiz', angebotId: id, text: 'x' });
    const { [id]: _weg, ...ohne } = s0.angebote;
    expect(rueckgaengig({ ...s0, angebote: ohne }, s2, WELT)).toEqual({ fehler: 'UNGUELTIG' });
  });

  it('nach einer Barriere: BARRIERE; davor liegende umkehrbare Befehle bleiben gesperrt', () => {
    const s0 = start();
    const id = angebotId(s0);
    const s1 = tue(s0, { typ: 'merken', angebotId: id });
    const s2 = tue(s1, { typ: 'besichtigungBuchen', angebotId: id });
    expect(istIrreversibel(s2, s2.befehlslog.at(-1) as never)).toBe(true);
    expect(undoGrenze(s2)).toBe(2);
    expect(rueckgaengig(s0, s2, WELT)).toEqual({ fehler: 'BARRIERE' });
    expect(letzterRueckgaengigBefehl(s0, s2)).toBeNull();
    // Nach der Barriere wieder umkehrbar, aber nur bis zur Barriere.
    const s3 = tue(s2, { typ: 'merkNotiz', angebotId: id, text: 'x' });
    expect(letzterRueckgaengigBefehl(s0, s3)?.typ).toBe('merkNotiz');
    const u = rueckgaengig(s0, s3, WELT) as Spielstand;
    expect(spielstandHash(u)).toBe(spielstandHash(s2));
    expect(rueckgaengig(s0, u, WELT)).toEqual({ fehler: 'BARRIERE' });
  });

  it('Kaufangebot und Kreditanfrage sind Barrieren, Kauf starten und Angebot annehmen nicht', () => {
    const s0 = start();
    const id = angebotId(s0);
    const s1 = tue(s0, { typ: 'dealStarten', angebotId: id });
    expect(rueckgaengig(s0, s1, WELT)).not.toHaveProperty('fehler');
    const s2 = tue(s1, {
      typ: 'kreditanfrage',
      dealId: 'D1',
      bankIds: ['B1'],
      wunsch: { darlehenCent: cents(100_000_00), zinsbindungJahre: 10, anfTilgungBp: bp(200) },
      unterlagen: [...PERSOENLICHE_UNTERLAGEN],
    });
    expect(rueckgaengig(s0, s2, WELT)).toEqual({ fehler: 'BARRIERE' });
  });

  it('Undo und derselbe Befehl erneut ergibt denselben Zustand, auch nach „Weiter“ (INV-07)', () => {
    const s0 = start();
    const a = angebotId(s0);
    const befehle: BefehlDaten[] = [
      { typ: 'dealStarten', angebotId: a },
      { typ: 'merken', angebotId: a },
    ];
    let x = s0;
    for (const b of befehle) x = tue(x, b);
    const u = rueckgaengig(s0, x, WELT) as Spielstand;
    const wieder = tue(u, befehle[1] as BefehlDaten);
    expect(spielstandHash(wieder)).toBe(spielstandHash(x));
    expect(spielstandHash(monatsSchritt(wieder, WELT))).toBe(spielstandHash(monatsSchritt(x, WELT)));
  });

  it('Property: Undo des letzten umkehrbaren Befehls ergibt den Stand davor', () => {
    const umkehrbar = fc.constantFrom<number>(0, 1, 2, 3);
    fc.assert(
      fc.property(fc.array(umkehrbar, { minLength: 1, maxLength: 6 }), (folge) => {
        const s0 = start();
        const ids = [angebotId(s0, 0), angebotId(s0, 1)];
        let x = s0;
        let davor = s0;
        for (const k of folge) {
          davor = x;
          const id = ids[k % 2] as string;
          const gemerkt = Object.hasOwn(x.merkliste, id);
          x = tue(
            x,
            k < 2
              ? gemerkt
                ? { typ: 'entmerken', angebotId: id }
                : { typ: 'merken', angebotId: id }
              : gemerkt
                ? { typ: 'merkNotiz', angebotId: id, text: String(k) }
                : { typ: 'merken', angebotId: id },
          );
        }
        const u = rueckgaengig(s0, x, WELT) as Spielstand;
        return spielstandHash(u) === spielstandHash(davor);
      }),
      { numRuns: 30 },
    );
  });
});
