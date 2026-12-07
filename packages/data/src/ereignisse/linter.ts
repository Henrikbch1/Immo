/**
 * Linter des Ereigniskatalogs (02 §2.15, Z11 T4). Prüft, was das Schema nicht ausdrücken kann: Verweise auf Befehle, Felder,
 * Textschlüssel und Parameter, die nur `sim-core` und die Oberfläche kennen und deshalb als `LintKontext` hereinkommen
 * (`data` hängt nicht von `sim-core` ab). Jede Regel liefert eine Meldung mit Eintrags-ID, kein Eintrag wird stillschweigend
 * geändert.
 */
import type { Bedingung, Ereignis } from './schema.ts';

export interface LintKontext {
  /** Befehlsname → Namen seiner Argumente in Reihenfolge; `keine` ist immer erlaubt. */
  befehle: Readonly<Record<string, readonly string[]>>;
  /** Erlaubte Feldpfade je Kontextname (`mv` → `mv.rueckstandCent`, …); ein Pfad gilt voll qualifiziert. */
  felder: ReadonlySet<string>;
  /** Bekannte Textschlüssel der Oberfläche. */
  textSchluessel: ReadonlySet<string>;
  /** Bekannte Registry-Parameter (Raten und Geldbeträge). */
  parameter: ReadonlySet<string>;
  /** Kontextnamen, die jeder Eintrag zusätzlich nutzen darf (`spieler`, `markt`). */
  globaleKontexte?: readonly string[];
  /** Feldgruppen, die zu einem Kontext gehören (`gebaeude` → `objekt`: das Gebäude eines Objekts). */
  feldGruppen?: Readonly<Record<string, string>>;
}

/** Sammelt alle Feldpfade einer Bedingung. */
export function felderDerBedingung(b: Bedingung): string[] {
  switch (b.op) {
    case 'gleich':
    case 'mindestens':
    case 'hoechstens':
      return [b.feld];
    case 'und':
    case 'oder':
      return b.teile.flatMap(felderDerBedingung);
    case 'nicht':
      return felderDerBedingung(b.teil);
  }
}

const GEDANKENSTRICH = /[–—]/;

export function lintEreignis(e: Ereignis, ctx: LintKontext, alleIds: ReadonlySet<string>): string[] {
  const m: string[] = [];
  const f = (text: string) => m.push(`${e.id}: ${text}`);
  const kontexte = new Set([...e.kontext, ...(ctx.globaleKontexte ?? [])]);

  if (e.quelle === undefined && e.luecke === undefined) f('weder quelle noch luecke angegeben');
  const optionIds = e.optionen.map((o) => o.id);
  if (new Set(optionIds).size !== optionIds.length) f('doppelte Options-IDs');
  if (!optionIds.includes(e.frist.standardOption))
    f(`standardOption "${e.frist.standardOption}" steht nicht unter den Optionen`);

  for (const [name, schluessel] of [
    ['titel', e.text.titel],
    ['koerper', e.text.koerper],
    ['lerntext', e.text.lerntext],
  ] as const) {
    if (schluessel !== undefined && !ctx.textSchluessel.has(schluessel))
      f(`Textschlüssel unbekannt: ${name} "${schluessel}"`);
  }

  const pruefeBedingung = (b: Bedingung | undefined, wo: string) => {
    if (!b) return;
    for (const pfad of felderDerBedingung(b)) {
      const gruppe = pfad.split('.')[0] as string;
      const wurzel = ctx.feldGruppen?.[gruppe] ?? gruppe;
      if (!kontexte.has(wurzel))
        f(`${wo}: Feld "${pfad}" liegt außerhalb des Kontexts (${[...kontexte].join(', ')})`);
      else if (!ctx.felder.has(pfad)) f(`${wo}: Feldpfad nicht erlaubt: ${pfad}`);
    }
  };
  pruefeBedingung(e.ausloeser.bedingung, 'Auslöser');

  const a = e.ausloeser;
  if (a.typ === 'HAZARD') {
    if (!a.rate) f('Auslöser HAZARD ohne rate');
    else if (!a.rate.spanne) f('Rate ohne spanne');
    else if (a.rate.spanne.von > a.rate.spanne.bis) f('Rate: spanne von liegt über bis');
  }
  if (a.rate) {
    if (!ctx.parameter.has(a.rate.param)) f(`Rate-Parameter unbekannt: ${a.rate.param}`);
    for (const pfad of a.rate.faktoren ?? [])
      if (!ctx.felder.has(pfad)) f(`Rate-Faktor nicht erlaubt: ${pfad}`);
  }
  if (a.typ === 'ZUSTAND' && !a.bedingung) f('Auslöser ZUSTAND ohne bedingung');
  if (a.typ === 'KETTE') {
    if (!a.nach) f('Auslöser KETTE ohne nach');
    else if (!alleIds.has(a.nach)) f(`KETTE verweist auf unbekannte ID ${a.nach}`);
  }
  if (a.typ === 'EXTERN' && (a.codes?.length ?? 0) === 0) f('Auslöser EXTERN ohne codes');
  if (a.typ === 'TIMER' && a.monatImJahr === undefined) f('Auslöser TIMER ohne monatImJahr');

  for (const o of e.optionen) {
    const wo = `Option ${o.id}`;
    pruefeBedingung(o.bedingung, wo);
    if (o.kosten.geldParam !== undefined && !ctx.parameter.has(o.kosten.geldParam))
      f(`${wo}: Geld-Parameter unbekannt: ${o.kosten.geldParam}`);
    if (o.befehl.typ !== 'keine') {
      const argumente = Object.hasOwn(ctx.befehle, o.befehl.typ) ? ctx.befehle[o.befehl.typ] : undefined;
      if (!argumente) f(`${wo}: Befehl unbekannt: ${o.befehl.typ}`);
      else if (argumente.length !== o.befehl.args.length)
        f(`${wo}: Befehl ${o.befehl.typ} braucht ${argumente.length} Argumente, hat ${o.befehl.args.length}`);
    } else if (o.befehl.args.length > 0) f(`${wo}: Befehl keine hat keine Argumente`);
    for (const arg of o.befehl.args) {
      if (arg.startsWith('$') && ![...e.kontext, ...(e.params ?? [])].includes(arg.slice(1)))
        f(`${wo}: Platzhalter ${arg} steht weder im Kontext noch unter den params des Eintrags`);
    }
    if (o.kette !== undefined && !alleIds.has(o.kette))
      f(`${wo}: kette verweist auf unbekannte ID ${o.kette}`);
    for (const zeile of o.folgenvorschau.erwartung)
      if (GEDANKENSTRICH.test(zeile)) f(`${wo}: Gedankenstrich in der Folgenvorschau`);
  }
  if (GEDANKENSTRICH.test(e.text.titel) || GEDANKENSTRICH.test(e.text.koerper)) f('Gedankenstrich im Text');
  return m;
}

/** Linter über den ganzen Katalog: doppelte IDs, KETTE-Verweise und alle Einzelregeln. */
export function lintKatalog(katalog: readonly Ereignis[], ctx: LintKontext): string[] {
  const ids = katalog.map((e) => e.id);
  const meldungen: string[] = [];
  if (new Set(ids).size !== ids.length) meldungen.push('Katalog: doppelte Ereignis-IDs');
  const alle = new Set(ids);
  for (const e of katalog) meldungen.push(...lintEreignis(e, ctx, alle));
  return meldungen;
}
