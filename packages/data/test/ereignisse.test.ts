import { describe, expect, it } from 'vitest';
import vermietung from '../src/ereignisse/katalog/vermietung.json' with { type: 'json' };
import weg from '../src/ereignisse/katalog/weg.json' with { type: 'json' };
import { KatalogFehler, type LintKontext, ladeKatalog, sortiereKatalog } from '../src/index.ts';

/** Zwei Einträge des echten Katalogs als Muster; der ganze Katalog wird in `apps/web` mit den echten Schlüsseln geprüft. */
const KATALOG_DATEIEN: unknown[] = [[(vermietung as unknown[])[0]], [(weg as unknown[])[0]]];

const KONTEXT: LintKontext = {
  befehle: {
    mahnen: ['mvId'],
    stunden: ['mvId', 'monate'],
    kuendigenWegenVerzug: ['mvId'],
    wegAbstimmen: ['wegId', 'beschlussId', 'stimme'],
  },
  felder: new Set(['mv.kuendigungsreif', 'mv.rueckstandMonate', 'einheit.leer', 'weg.ruecklageKnapp']),
  textSchluessel: new Set([
    'ev.E01.titel',
    'ev.E01.text',
    'ev.E22.titel',
    'ev.E22.text',
    'ev.X.titel',
    'ev.X.text',
    'lern.mietausfall',
    'lern.sonderumlage',
  ]),
  parameter: new Set(['events.rate.E99', 'events.geld.x']),
};

/** Kopie des ersten Beispiels mit einer Änderung; jedes kaputte Beispiel ändert genau eine Regel. */
function eintrag(aenderung: (e: Record<string, unknown>) => void): unknown[] {
  const e = structuredClone((KATALOG_DATEIEN[0] as Record<string, unknown>[])[0]) as Record<string, unknown>;
  aenderung(e);
  return [[e]];
}
const meldungen = (dateien: unknown[]): string => {
  try {
    ladeKatalog(dateien, KONTEXT);
  } catch (f) {
    if (f instanceof KatalogFehler) return f.meldungen.join('\n');
    throw f;
  }
  return '';
};
const opt = (e: Record<string, unknown>, i = 0) =>
  (e.optionen as Record<string, unknown>[])[i] as Record<string, unknown>;

describe('Ereigniskatalog: Schema und Linter (02 §2.15)', () => {
  it('die mitgelieferten Beispiele sind gültig und nach ID sortiert', () => {
    const k = ladeKatalog(KATALOG_DATEIEN, KONTEXT);
    expect(k.map((e) => e.id)).toEqual(['E-01-zahlungsverzug', 'E-22-sonderumlage']);
    expect(sortiereKatalog([...k].reverse()).map((e) => e.id)).toEqual(k.map((e) => e.id));
  });

  it('jedes Ereignis hat Optionen mit Folgenvorschau, Quelle oder Lücke und Status', () => {
    for (const e of ladeKatalog(KATALOG_DATEIEN, KONTEXT)) {
      expect(e.status).toBeDefined();
      expect(e.quelle !== undefined || e.luecke !== undefined).toBe(true);
      expect(e.optionen.length).toBeGreaterThan(0);
      for (const o of e.optionen) expect(o.folgenvorschau.erwartung.length).toBeGreaterThan(0);
      expect(e.optionen.map((o) => o.id)).toContain(e.frist.standardOption);
    }
  });

  it('status fehlt: Schemafehler', () => {
    expect(meldungen(eintrag((e) => delete e.status))).toContain('status');
  });

  it('weder quelle noch luecke', () => {
    expect(
      meldungen(
        eintrag((e) => {
          delete e.quelle;
          delete e.luecke;
        }),
      ),
    ).toContain('weder quelle noch luecke');
  });

  it('standardOption steht nicht unter den Optionen', () => {
    expect(
      meldungen(eintrag((e) => ((e.frist as Record<string, unknown>).standardOption = 'gibtEsNicht'))),
    ).toContain('standardOption "gibtEsNicht"');
  });

  it('Option ohne Folgenvorschau', () => {
    expect(meldungen(eintrag((e) => delete opt(e).folgenvorschau))).toContain('folgenvorschau');
    expect(
      meldungen(eintrag((e) => ((opt(e).folgenvorschau as Record<string, unknown>).erwartung = []))),
    ).toContain('Folgenvorschau fehlt');
  });

  it('Textschlüssel unbekannt', () => {
    expect(meldungen(eintrag((e) => ((e.text as Record<string, unknown>).titel = 'ev.nix.titel')))).toContain(
      'Textschlüssel unbekannt: titel "ev.nix.titel"',
    );
  });

  it('Rate ohne spanne und HAZARD ohne rate', () => {
    const hazard = (e: Record<string, unknown>) => {
      e.ausloeser = { typ: 'HAZARD', rate: { param: 'events.rate.E99' }, cooldownMonate: 0, einmalig: false };
    };
    expect(meldungen(eintrag(hazard))).toContain('Rate ohne spanne');
    expect(
      meldungen(eintrag((e) => (e.ausloeser = { typ: 'HAZARD', cooldownMonate: 0, einmalig: false }))),
    ).toContain('HAZARD ohne rate');
    expect(
      meldungen(
        eintrag((e) => {
          e.ausloeser = {
            typ: 'HAZARD',
            rate: { param: 'events.rate.E99', spanne: { von: 5, bis: 20 } },
            cooldownMonate: 0,
            einmalig: false,
          };
        }),
      ),
    ).toBe('');
  });

  it('befehl.typ unbekannt oder mit falscher Argumentzahl', () => {
    expect(
      meldungen(eintrag((e) => ((opt(e).befehl as Record<string, unknown>).typ = 'erfunden'))),
    ).toContain('Befehl unbekannt: erfunden');
    expect(meldungen(eintrag((e) => ((opt(e).befehl as Record<string, unknown>).args = [])))).toContain(
      'braucht 1 Argumente, hat 0',
    );
  });

  it('Platzhalter außerhalb des Kontexts', () => {
    expect(
      meldungen(eintrag((e) => ((opt(e).befehl as Record<string, unknown>).args = ['$objekt']))),
    ).toContain('Platzhalter $objekt');
  });

  it('Feldpfad nicht erlaubt oder außerhalb des Kontexts', () => {
    const bedingung = (feld: string) => (e: Record<string, unknown>) => {
      opt(e).bedingung = { op: 'gleich', feld, wert: true };
    };
    expect(meldungen(eintrag(bedingung('mv.geheim')))).toContain('Feldpfad nicht erlaubt: mv.geheim');
    expect(meldungen(eintrag(bedingung('weg.ruecklageKnapp')))).toContain('außerhalb des Kontexts');
    expect(meldungen(eintrag(bedingung('mv.kuendigungsreif')))).toBe('');
  });

  it('Bedingung ist nie freier Text', () => {
    expect(meldungen(eintrag((e) => (opt(e).bedingung = "mv.unter == 'VERZUG'")))).toContain('bedingung');
    expect(meldungen(eintrag((e) => (opt(e).bedingung = { op: 'eval', feld: 'mv.x' })))).toContain(
      'bedingung',
    );
  });

  it('verschachtelte Bedingungen werden geprüft', () => {
    const verschachtelt = (e: Record<string, unknown>) => {
      opt(e).bedingung = {
        op: 'und',
        teile: [
          { op: 'mindestens', feld: 'mv.rueckstandMonate', wert: 1 },
          { op: 'nicht', teil: { op: 'gleich', feld: 'einheit.unbekannt', wert: true } },
        ],
      };
    };
    expect(meldungen(eintrag(verschachtelt))).toContain('einheit.unbekannt');
  });

  it('doppelte IDs, KETTE auf unbekannte ID, Gedankenstrich im Text', () => {
    const e = (KATALOG_DATEIEN[0] as unknown[])[0];
    expect(meldungen([[e, e]])).toContain('doppelte Ereignis-IDs');
    expect(
      meldungen(
        eintrag(
          (x) => (x.ausloeser = { typ: 'KETTE', nach: 'E-99-nix', cooldownMonate: 0, einmalig: false }),
        ),
      ),
    ).toContain('unbekannte ID E-99-nix');
    expect(
      meldungen(eintrag((x) => (opt(x).folgenvorschau = { erwartung: ['a – b'], spanne: false }))),
    ).toContain('Gedankenstrich');
  });
});
