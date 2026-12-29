/**
 * Mikro-Lektionen (Z20 T3 bis T5): Lader mit Schema und Linter. Glossar-Links im Text als `[[begriff-id|Wort]]`.
 */
import l01 from '../daten/lektionen/l01.json' with { type: 'json' };
import l02 from '../daten/lektionen/l02.json' with { type: 'json' };
import l03 from '../daten/lektionen/l03.json' with { type: 'json' };
import l04 from '../daten/lektionen/l04.json' with { type: 'json' };
import l05 from '../daten/lektionen/l05.json' with { type: 'json' };
import l06 from '../daten/lektionen/l06.json' with { type: 'json' };
import l07 from '../daten/lektionen/l07.json' with { type: 'json' };
import l08 from '../daten/lektionen/l08.json' with { type: 'json' };
import l09 from '../daten/lektionen/l09.json' with { type: 'json' };
import l10 from '../daten/lektionen/l10.json' with { type: 'json' };
import l11 from '../daten/lektionen/l11.json' with { type: 'json' };
import l12 from '../daten/lektionen/l12.json' with { type: 'json' };
import l13 from '../daten/lektionen/l13.json' with { type: 'json' };
import l14 from '../daten/lektionen/l14.json' with { type: 'json' };
import l15 from '../daten/lektionen/l15.json' with { type: 'json' };
import l16 from '../daten/lektionen/l16.json' with { type: 'json' };
import l17 from '../daten/lektionen/l17.json' with { type: 'json' };
import l18 from '../daten/lektionen/l18.json' with { type: 'json' };
import l19 from '../daten/lektionen/l19.json' with { type: 'json' };
import l20 from '../daten/lektionen/l20.json' with { type: 'json' };
import l21 from '../daten/lektionen/l21.json' with { type: 'json' };
import l22 from '../daten/lektionen/l22.json' with { type: 'json' };
import l23 from '../daten/lektionen/l23.json' with { type: 'json' };
import l24 from '../daten/lektionen/l24.json' with { type: 'json' };
import l25 from '../daten/lektionen/l25.json' with { type: 'json' };
import l26 from '../daten/lektionen/l26.json' with { type: 'json' };
import l27 from '../daten/lektionen/l27.json' with { type: 'json' };
import l28 from '../daten/lektionen/l28.json' with { type: 'json' };
import l29 from '../daten/lektionen/l29.json' with { type: 'json' };
import l30 from '../daten/lektionen/l30.json' with { type: 'json' };
import l31 from '../daten/lektionen/l31.json' with { type: 'json' };
import l32 from '../daten/lektionen/l32.json' with { type: 'json' };
import l33 from '../daten/lektionen/l33.json' with { type: 'json' };
import l34 from '../daten/lektionen/l34.json' with { type: 'json' };
import l35 from '../daten/lektionen/l35.json' with { type: 'json' };
import l36 from '../daten/lektionen/l36.json' with { type: 'json' };
import l37 from '../daten/lektionen/l37.json' with { type: 'json' };
import l38 from '../daten/lektionen/l38.json' with { type: 'json' };
import l39 from '../daten/lektionen/l39.json' with { type: 'json' };
import l40 from '../daten/lektionen/l40.json' with { type: 'json' };
import l41 from '../daten/lektionen/l41.json' with { type: 'json' };
import l42 from '../daten/lektionen/l42.json' with { type: 'json' };
import l43 from '../daten/lektionen/l43.json' with { type: 'json' };
import l44 from '../daten/lektionen/l44.json' with { type: 'json' };
import { begriffPerId } from './glossar.ts';
import { InhaltFehler } from './glossarPruefung.ts';
import { lintInhalt } from './linter.ts';
import { Lektion, LektionBereich, type LektionSchritt } from './schema/lektion.ts';
import { klartext, LINK } from './textteile.ts';

export function lektionsTexte(l: Lektion): Array<{ pfad: string; text: string }> {
  const t = [
    { pfad: 'titel', text: l.titel },
    { pfad: 'kernaussage', text: l.kernaussage },
  ];
  l.schritte.forEach((s, i) => {
    if (s.art === 'TEXT') t.push({ pfad: `schritte.${i}.text`, text: s.text });
    if (s.art === 'REGLER') {
      t.push({ pfad: `schritte.${i}.beschriftung`, text: s.beschriftung });
      if (s.text) t.push({ pfad: `schritte.${i}.text`, text: s.text });
    }
    if (s.art === 'RECHNUNG') {
      t.push({ pfad: `schritte.${i}.titel`, text: s.titel });
      if (s.text) t.push({ pfad: `schritte.${i}.text`, text: s.text });
    }
    if (s.art === 'LISTE') {
      t.push({ pfad: `schritte.${i}.titel`, text: s.titel });
      for (const [j, x] of s.punkte.entries())
        t.push(
          { pfad: `schritte.${i}.punkte.${j}.titel`, text: x.titel },
          { pfad: `schritte.${i}.punkte.${j}.text`, text: x.text },
        );
    }
    if (s.art === 'TABELLE') {
      t.push({ pfad: `schritte.${i}.titel`, text: s.titel });
      if (s.text) t.push({ pfad: `schritte.${i}.text`, text: s.text });
      for (const [j, z] of [s.kopf, ...s.zeilen].entries())
        for (const x of z) t.push({ pfad: `schritte.${i}.zeilen.${j}`, text: x });
    }
    if (s.art === 'PLAN')
      t.push({ pfad: `schritte.${i}.titel`, text: s.titel }, { pfad: `schritte.${i}.text`, text: s.text });
    if (s.art === 'SUCHBILD' || s.art === 'VERGLEICH')
      t.push(
        { pfad: `schritte.${i}.frage`, text: s.frage },
        { pfad: `schritte.${i}.erklaerung`, text: s.erklaerung },
      );
    if (s.art === 'FRAGE') {
      t.push(
        { pfad: `schritte.${i}.frage`, text: s.frage },
        { pfad: `schritte.${i}.erklaerung`, text: s.erklaerung },
      );
      for (const [j, a] of s.antworten.entries()) t.push({ pfad: `schritte.${i}.antworten.${j}`, text: a });
    }
  });
  return t;
}

/** Alle Glossar-IDs, die eine Lektion im Text verlinkt. */
export function verlinkteBegriffe(l: Lektion): string[] {
  return lektionsTexte(l).flatMap((t) => [...t.text.matchAll(LINK)].map((m) => m[1] ?? ''));
}

/** Schritte, an denen man etwas tut oder abliest; jede Lektion braucht mindestens einen davon. */
const UEBUNG: readonly LektionSchritt['art'][] = ['RECHNUNG', 'TABELLE', 'PLAN', 'SUCHBILD', 'VERGLEICH'];

export function lintLektionen(lektionen: readonly Lektion[]): string[] {
  const m: string[] = [];
  const ids = new Set<string>();
  for (const l of lektionen) {
    const p = (t: string) => m.push(`${l.id}: ${t}`);
    if (ids.has(l.id)) p('ID doppelt');
    ids.add(l.id);
    if (Number(l.id.slice(1)) !== l.nummer) p(`nummer ${l.nummer} passt nicht zur ID`);
    const letzter = l.schritte.at(-1);
    if (letzter?.art !== 'FRAGE') p('der letzte Schritt ist eine Abschlussfrage');
    if (!l.schritte.some((s) => UEBUNG.includes(s.art)))
      p('mindestens eine Rechnung, Tabelle oder Zeichnung');
    if (l.quelle.vault.length === 0 && !l.quelle.web?.length) p('Quelle fehlt: Vault-Notiz oder Web-Quelle');
    l.schritte.forEach((s, i) => {
      if (s.art === 'FRAGE' && s.richtig >= s.antworten.length) p(`schritte.${i}: richtige Antwort fehlt`);
      if (s.art === 'TABELLE' && s.zeilen.some((z) => z.length !== s.kopf.length))
        p(`schritte.${i}: Zeile passt nicht zum Kopf der Tabelle`);
      if (s.art === 'REGLER' && s.spanne[0] >= s.spanne[1])
        p(`schritte.${i}: Spanne von liegt nicht unter bis`);
    });
    for (const b of [...l.begriffe, ...verlinkteBegriffe(l)])
      if (!begriffPerId(b)) p(`Begriff ${b} fehlt im Glossar`);
    for (const t of lektionsTexte(l)) for (const f of lintInhalt(klartext(t.text))) p(`${t.pfad}: ${f}`);
  }
  return m;
}

export function ladeLektionen(daten: readonly unknown[]): Lektion[] {
  const meldungen: string[] = [];
  const lektionen: Lektion[] = [];
  daten.forEach((d, i) => {
    const r = Lektion.safeParse(d);
    if (r.success) lektionen.push(r.data);
    else for (const x of r.error.issues) meldungen.push(`lektion[${i}]/${x.path.join('.')}: ${x.message}`);
  });
  meldungen.push(...lintLektionen(lektionen));
  if (meldungen.length > 0) throw new InhaltFehler('Lektionen', meldungen);
  return lektionen.sort((a, b) => a.nummer - b.nummer);
}

export const LEKTIONEN: readonly Lektion[] = ladeLektionen([
  l01,
  l02,
  l03,
  l04,
  l05,
  l06,
  l07,
  l08,
  l09,
  l10,
  l11,
  l12,
  l13,
  l14,
  l15,
  l16,
  l17,
  l18,
  l19,
  l20,
  l21,
  l22,
  l23,
  l24,
  l25,
  l26,
  l27,
  l28,
  l29,
  l30,
  l31,
  l32,
  l33,
  l34,
  l35,
  l36,
  l37,
  l38,
  l39,
  l40,
  l41,
  l42,
  l43,
  l44,
]);

export function lektionPerId(id: string): Lektion | undefined {
  return LEKTIONEN.find((l) => l.id === id);
}

/** Lektionen je Bereich in der Reihenfolge der Akademie, innerhalb nach Nummer. */
export const LEKTIONEN_JE_BEREICH: ReadonlyArray<{ bereich: LektionBereich; lektionen: readonly Lektion[] }> =
  LektionBereich.options.map((bereich) => ({
    bereich,
    lektionen: LEKTIONEN.filter((l) => l.bereich === bereich),
  }));
