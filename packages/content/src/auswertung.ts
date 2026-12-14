/** Auswertungen der historischen Szenarien (`daten/szenarien/*-auswertung.json`), geprüft gegen Schema und Textregeln. */
import { SZENARIEN } from '@immo/data';
import h2 from '../daten/szenarien/h2-auswertung.json' with { type: 'json' };
import h4 from '../daten/szenarien/h4-auswertung.json' with { type: 'json' };
import { lintText } from './linter.ts';
import { Auswertung } from './schema/auswertung.ts';

export class AuswertungFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Auswertungen verletzen den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'AuswertungFehler';
    this.meldungen = meldungen;
  }
}

/** Texte einer Auswertung mit Pfad, für die Textregeln. */
function texte(a: Auswertung): Array<{ pfad: string; text: string }> {
  return [
    { pfad: 'phase', text: a.phase },
    ...a.lernziele.flatMap((z, i) => [
      { pfad: `lernziele.${i}.titel`, text: z.titel },
      { pfad: `lernziele.${i}.text`, text: z.text },
    ]),
    ...a.lehren.flatMap((l, i) => [
      { pfad: `lehren.${i}.titel`, text: l.titel },
      { pfad: `lehren.${i}.text`, text: l.text },
    ]),
    ...a.vereinfachungen.map((t, i) => ({ pfad: `vereinfachungen.${i}`, text: t })),
    ...a.debriefFragen.map((t, i) => ({ pfad: `debriefFragen.${i}`, text: t })),
  ];
}

export function ladeAuswertungen(dateien: readonly unknown[], szenarien = SZENARIEN): Auswertung[] {
  const meldungen: string[] = [];
  const aus: Auswertung[] = [];
  for (const [i, roh] of dateien.entries()) {
    const r = Auswertung.safeParse(roh);
    if (!r.success) {
      for (const x of r.error.issues) meldungen.push(`datei[${i}]/${x.path.join('.')}: ${x.message}`);
      continue;
    }
    const a = r.data;
    const sz = szenarien.find((s) => s.id === a.szenario);
    if (!sz) meldungen.push(`${a.szenario}: Szenario existiert nicht`);
    else if (sz.lernziele.join() !== a.lernziele.map((z) => z.id).join())
      meldungen.push(`${a.szenario}: Lernziele passen nicht zum Szenario (${sz.lernziele.join(', ')})`);
    for (const t of texte(a))
      for (const m of lintText(t.text)) meldungen.push(`${a.szenario}/${t.pfad}: ${m}`);
    aus.push(a);
  }
  if (meldungen.length > 0) throw new AuswertungFehler(meldungen);
  return aus;
}

export const AUSWERTUNGEN: readonly Auswertung[] = ladeAuswertungen([h2, h4]);

export function auswertungFuer(szenarioId: string): Auswertung | undefined {
  return AUSWERTUNGEN.find((a) => a.szenario === szenarioId);
}
