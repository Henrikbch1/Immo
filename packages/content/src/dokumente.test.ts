/** Texte der Unterlagen (Z25 T6): vollständig für alles, was der Kern erzeugt, gleich viel verraten, sauberer Ton. */
import { EXPOSE_BAUSTEINE, pw } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { stapel } from '../../sim-core/src/dokumente/stapel.ts';
import type { DokumentWerte } from '../../sim-core/src/dokumente/typen.ts';
import { EIGENTUM } from '../../sim-core/src/gebaeude/bauteile.ts';
import type { MonthIndex } from '../../sim-core/src/kern/kalender.ts';
import { vieleAngebote } from '../../sim-core/src/testhelfer/angebote.ts';
import { SEED } from '../../sim-core/src/testhelfer/bestand.ts';
import {
  BAUTEIL_GENITIV,
  DOKUMENT_TEXTE,
  dokumentKopf,
  fuelle,
  platzhalterIn,
  stellenText,
} from './dokumente.ts';
import { EXPOSE_TEXTE, exposeSatz, fassung } from './exposeTexte.ts';
import { lintInhalt } from './linter.ts';
import { DokumentText, ExposeTexte } from './schema/dokument.ts';

const DU = /\b(du|dich|dir|dein\w*)\b/i;
// Bayern hat keine Baulasten und dafür eine eigene Stelle (ZL).
const FAELLE = [...vieleAngebote(2_000), ...vieleAngebote(200, {}, 'BY')].map((a) => ({
  a,
  st: stapel(a, SEED, (a.eingestellt + 2) as MonthIndex, true),
}));
const stellen = DOKUMENT_TEXTE.flatMap((d) => d.stellen);

/** Setzt ein und meldet jeden Platzhalter ohne Wert. */
const einsetzen = (text: string, werte: DokumentWerte): string =>
  fuelle(text, (name) => {
    if (werte[name] === undefined) throw new Error(`{${name}} ohne Wert in: ${text}`);
    return String(werte[name]);
  });

describe('Vollständigkeit', () => {
  it('erfüllt das Schema, jede Stelle gehört zu ihrem Dokument und kommt einmal vor', () => {
    for (const d of DOKUMENT_TEXTE) {
      expect(DokumentText.parse(d)).toEqual(d);
      for (const s of d.stellen) expect(s.id.startsWith(`${d.art}.`), s.id).toBe(true);
    }
    expect(ExposeTexte.parse(EXPOSE_TEXTE)).toEqual(EXPOSE_TEXTE);
    expect(new Set(stellen.map((s) => s.id)).size).toBe(stellen.length);
    for (const s of stellen) expect(s.fassungen).toHaveLength(pw('dokument.varianten'));
  });

  it('jede Stelle aus 2.000 Angeboten hat Text für ihr Urteil, und jeder Platzhalter wird gefüllt', () => {
    const benutzt = new Set<string>();
    for (const { a, st } of FAELLE) {
      const haus = a.objektart === 'MFH';
      for (const d of st) {
        const k = dokumentKopf(d.art, haus);
        expect(einsetzen(`${k.titel} ${k.kopf}`, d.kopf)).not.toMatch(/[{}]/);
        for (const x of d.stellen) {
          const t = stellenText(x.id, x.werte);
          einsetzen(`${t.titel} ${fassung(t.fassungen, x.variante)}`, x.werte);
          const auf = t.aufloesung[x.urteil];
          expect(auf, `${x.id} ${x.urteil}`).toBeDefined();
          einsetzen(auf as string, { ...x.werte, ...x.loesung });
          if (x.werte.bauteil !== undefined) expect(BAUTEIL_GENITIV[x.werte.bauteil]).toBeDefined();
          benutzt.add(`${t.id} ${x.urteil}`);
        }
      }
    }
    // Umgekehrt: kein Text, den das Spiel nie zeigt.
    expect(stellen.flatMap((s) => Object.keys(s.aufloesung).map((u) => `${s.id} ${u}`)).sort()).toEqual(
      [...benutzt].sort(),
    );
  });

  it('jedes Bauteil der Gemeinschaft hat einen Namen im Genitiv', () => {
    const ge = Object.entries(EIGENTUM).flatMap(([typ, e]) => (e === 'GE' ? [typ] : []));
    expect(Object.keys(BAUTEIL_GENITIV).sort()).toEqual(ge.sort());
  });
});

describe('Ton und Fairness', () => {
  it('keine Fassung nennt mehr Angaben als eine andere, alle drei sind verschieden', () => {
    for (const s of stellen) {
      const [erste, ...rest] = s.fassungen.map(platzhalterIn);
      for (const r of rest) expect(r, s.id).toEqual(erste);
      expect(new Set(s.fassungen).size).toBe(s.fassungen.length);
    }
  });

  it('Dokumente sprechen niemanden an, alle Texte folgen den Regeln der Oberfläche', () => {
    for (const d of DOKUMENT_TEXTE) {
      for (const t of [d.titel, d.titelHaus, d.kopf, d.kopfHaus]) if (t) expect(lintInhalt(t)).toEqual([]);
      for (const s of d.stellen) {
        for (const f of [s.titel, ...s.fassungen]) {
          expect(f, s.id).not.toMatch(DU);
          expect(lintInhalt(f), f).toEqual([]);
        }
        for (const auf of Object.values(s.aufloesung)) expect(lintInhalt(auf ?? ''), auf).toEqual([]);
      }
    }
  });

  it('nennt keine Straßen und keine Personen', () => {
    const alles = stellen.flatMap((s) => s.fassungen);
    for (const f of alles)
      expect(f).not.toMatch(/\b\w*(straße|weg \d|allee|platz \d)\b|\b(Herr|Frau|Familie)\b/);
  });
});

describe('Exposé', () => {
  it('drei Fassungen je Baustein ohne Zahlen und mit Erklärung', () => {
    expect(Object.keys(EXPOSE_TEXTE.bausteine).sort()).toEqual([...EXPOSE_BAUSTEINE].sort());
    for (const b of EXPOSE_BAUSTEINE) {
      const t = EXPOSE_TEXTE.bausteine[b];
      expect(new Set([0, 1, 2].map((v) => exposeSatz(b, v))).size).toBe(3);
      for (const f of [...t.fassungen, t.erklaerung]) {
        expect(lintInhalt(f), f).toEqual([]);
        expect(f).not.toMatch(/\d/);
      }
    }
  });
});
