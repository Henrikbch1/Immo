/**
 * Vermietungs-Engine (02 §1.5 A06 und B06, §2.8). A06 (Monatsanfang): Bewerber, die zu lange warten, fallen weg;
 * für jede inserierte Einheit kommen neue Bewerber (Strom `TENANT`, Schlüssel Einheit, Monat; Anzahl hängt von Miete
 * zu Vergleichsmiete, Leerstand der Region und Kanal ab). B06 (Übergang): fertige Prüfungen schreiben Wissen und eine
 * Nachricht, Verträge mit Beginn im Monat setzen die Einheit auf `AKTIV`.
 */
import type { Draft } from 'immer';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { regionSicht } from '../region/select.ts';
import type { Nachricht, NachrichtCode, Spielstand } from '../speichern/spielstand.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { bewerberAnzahl, bewerberErzeugen, erwarteteBewerberBp, pruefErgebnis } from './bewerber.ts';
import { mietgrenze } from './select.ts';
import type { Bewerber, Einheit, Mietvertrag } from './typen.ts';
import { sollCent, zahlungAufteilen, zahlungswurf } from './zahlung.ts';

function info(
  code: NachrichtCode,
  monat: MonthIndex,
  schluessel: string,
  params: Nachricht['params'],
): Nachricht {
  return {
    id: `${code}-${monat}-${schluessel}`,
    code,
    monat,
    params,
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  };
}

/** A02 Mieteingang: je aktivem Vertrag Kaltmiete und Vorauszahlung nach dem Zahlungswurf; Fehlbetrag wird Rückstand. */
function mieteingangA02(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const geaendert: Mietvertrag[] = [];
  for (const id of Object.keys(s.einheiten).sort()) {
    const e = s.einheiten[id] as Einheit;
    const mv = e.status === 'AKTIV' && e.mvId ? s.mietvertraege[e.mvId] : undefined;
    const mieter = mv ? s.mieter[mv.mieterId] : undefined;
    if (!mv || !mieter || mv.beginn > monat) continue;
    const w = zahlungswurf(mv, mieter.latent, ctx.rng('PAYMENT', mv.id, monat));
    const { kaltCent, bkCent } = zahlungAufteilen(mv, w.betragCent);
    const bezug = { objektId: e.objektId, einheitId: e.id, ursache: { typ: 'SCHRITT', id: 'A02' } as const };
    if (kaltCent !== 0) ctx.buche({ art: 'MIETE_KALT', betragCent: kaltCent, ...bezug });
    if (bkCent !== 0) ctx.buche({ art: 'BK_VORAUSZAHLUNG', betragCent: bkCent, ...bezug });
    const fehlt = sollCent(mv) - w.betragCent;
    if (fehlt > 0) {
      const rueckstandCent = cents(mv.rueckstandCent + fehlt);
      geaendert.push({ ...mv, rueckstandCent, unter: 'VERZUG' });
      ctx.melde(
        info('MIETE_FEHLT', monat, mv.id, { einheitId: e.id, mvId: mv.id, fehltCent: fehlt, rueckstandCent }),
      );
    }
  }
  if (geaendert.length === 0) return;
  ctx.aendere((d) => {
    for (const mv of geaendert) d.mietvertraege[mv.id] = mv as Draft<Mietvertrag>;
  });
}

function bewerberA06(ctx: SchrittKontext): void {
  const { s, monat, welt } = ctx;
  const haltedauer = pw('lease.bewerber.haltedauer');
  const max = pw('lease.bewerber.anzahl.max');
  const einheiten: Einheit[] = [];
  const neueBewerber: Bewerber[] = [];
  const entfernt = new Set<string>();
  for (const id of Object.keys(s.einheiten).sort()) {
    const e = s.einheiten[id] as Einheit;
    if (e.status !== 'INSERIERT' && e.status !== 'AUSWAHL') continue;
    const inserat = e.inserat;
    if (!inserat) continue;
    // Wer zu lange wartet (und nicht gerade geprüft wird), springt ab.
    const bleiben = e.bewerberIds.filter((bid) => {
      const b = s.bewerber[bid] as Bewerber;
      const ab = monat - b.eingang >= haltedauer && b.laufend.length === 0;
      if (ab) entfernt.add(bid);
      return !ab;
    });
    // Neue Bewerber (nur, wenn eine Welt die Vergleichsmiete und den Leerstand liefert).
    let neu: Bewerber[] = [];
    if (welt) {
      const objekt = s.objekte[e.objektId];
      const region = objekt ? regionSicht(s, welt, objekt.regionId) : null;
      if (region) {
        const grenze = mietgrenze(s, welt, e.id);
        const z = ctx.rng('TENANT', e.id, monat);
        const erwartet = erwarteteBewerberBp({
          kaltmieteCent: inserat.kaltmieteCent,
          vergleichsmieteCent: grenze.vergleichsmieteCent,
          leerstandBp: region.leerstandBp,
          kanal: inserat.kanal,
        });
        const n = Math.max(0, Math.min(bewerberAnzahl(erwartet, z.zahl(9_999)), max - bleiben.length));
        neu = Array.from({ length: n }, (_, i) =>
          bewerberErzeugen({
            id: `B-${e.id}-${monat}-${i + 1}`,
            einheitId: e.id,
            monat,
            kaltmieteCent: inserat.kaltmieteCent,
            z,
            k: i,
          }),
        );
      }
    }
    const ids = [...bleiben, ...neu.map((b) => b.id)];
    const status = ids.length > 0 ? 'AUSWAHL' : 'INSERIERT';
    neueBewerber.push(...neu);
    if (neu.length > 0) {
      ctx.melde(
        info('BEWERBER_EINGANG', monat, e.id, { einheitId: e.id, objektId: e.objektId, anzahl: neu.length }),
      );
    }
    if (ids.length !== e.bewerberIds.length || status !== e.status || neu.length > 0) {
      einheiten.push({ ...e, bewerberIds: ids, status, seit: status === e.status ? e.seit : monat });
    }
  }
  if (einheiten.length === 0 && entfernt.size === 0) return;
  ctx.aendere((d) => {
    for (const id of entfernt) delete d.bewerber[id];
    for (const b of neueBewerber) d.bewerber[b.id] = b as Draft<Bewerber>;
    for (const e of einheiten) d.einheiten[e.id] = e as Draft<Einheit>;
  });
}

function uebergangB06(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const bewerber: Bewerber[] = [];
  for (const id of Object.keys(s.bewerber).sort()) {
    const b = s.bewerber[id] as Bewerber;
    const fertig = b.laufend.filter((l) => l.fertig <= monat);
    if (fertig.length === 0) continue;
    let wissen = b.wissen;
    for (const l of fertig) {
      const erg = pruefErgebnis(b, l.art, monat, ctx.rng('TENANT', b.einheitId, b.id, l.art));
      wissen = { ...wissen, [l.art]: erg };
      ctx.melde(
        info('BEWERBER_PRUEFUNG_ERGEBNIS', monat, `${b.id}-${l.art}`, {
          bewerberId: b.id,
          einheitId: b.einheitId,
          art: l.art,
          wert: erg.stufe === 'GEPRUEFT' ? erg.wert : 0,
          genauigkeitBp: erg.stufe === 'GEPRUEFT' ? erg.genauigkeitBp : 0,
        }),
      );
    }
    bewerber.push({ ...b, wissen, laufend: b.laufend.filter((l) => l.fertig > monat) });
  }
  const aktiv: Einheit[] = [];
  for (const id of Object.keys(s.einheiten).sort()) {
    const e = s.einheiten[id] as Einheit;
    const mv = e.status === 'VERTRAG' && e.mvId ? s.mietvertraege[e.mvId] : undefined;
    if (!mv || mv.beginn > monat) continue;
    aktiv.push({ ...e, status: 'AKTIV', seit: monat });
    ctx.melde(
      info('MIETVERTRAG_BEGINNT', monat, e.id, {
        einheitId: e.id,
        mvId: mv.id,
        kaltmieteCent: mv.kaltmieteCent,
      }),
    );
  }
  for (const id of Object.keys(s.review).sort()) {
    const r = s.review[id];
    if (r && !r.gesehen && r.faellig === monat) ctx.melde(info('KAUF_REVIEW', monat, id, { objektId: id }));
  }
  if (bewerber.length === 0 && aktiv.length === 0) return;
  ctx.aendere((d) => {
    for (const b of bewerber) d.bewerber[b.id] = b as Draft<Bewerber>;
    for (const e of aktiv) d.einheiten[e.id] = e as Draft<Einheit>;
  });
}

function pruefeEinheit(s: Spielstand, e: Einheit): string | null {
  if (!Object.hasOwn(s.objekte, e.objektId)) return `${e.id}: Objekt ${e.objektId} fehlt`;
  const mitInserat = e.status === 'INSERIERT' || e.status === 'AUSWAHL';
  if (mitInserat !== (e.inserat !== undefined))
    return `${e.id}: Inserat und Status ${e.status} passen nicht zusammen`;
  if (e.status === 'AUSWAHL' && e.bewerberIds.length === 0) return `${e.id}: Auswahl ohne Bewerber`;
  if (e.status !== 'AUSWAHL' && e.status !== 'INSERIERT' && e.bewerberIds.length > 0) {
    return `${e.id}: Bewerber trotz Status ${e.status}`;
  }
  for (const bid of e.bewerberIds) {
    if (s.bewerber[bid]?.einheitId !== e.id) return `${e.id}: Bewerber ${bid} gehört nicht zur Einheit`;
  }
  const mitVertrag = e.status === 'VERTRAG' || e.status === 'AKTIV';
  if (mitVertrag !== (e.mvId !== undefined))
    return `${e.id}: Vertrag und Status ${e.status} passen nicht zusammen`;
  if (e.mvId !== undefined) {
    const mv = s.mietvertraege[e.mvId];
    if (!mv || mv.einheitId !== e.id) return `${e.id}: Mietvertrag ${e.mvId} fehlt oder gehört woanders hin`;
    if (!Object.hasOwn(s.mieter, mv.mieterId)) return `${e.id}: Mieter ${mv.mieterId} fehlt`;
    if (mv.rueckstandCent < 0) return `${mv.id}: negativer Rückstand`;
  }
  return null;
}

export const vermietungEngine: Engine = {
  id: 'vermietung',
  schritte: [
    { id: 'A02', lauf: mieteingangA02 },
    { id: 'A06', lauf: bewerberA06 },
    { id: 'B06', lauf: uebergangB06 },
  ],
  invarianten: [
    {
      id: 'einheit-konsistent',
      pruefe: (s) => {
        for (const id of Object.keys(s.einheiten).sort()) {
          const f = pruefeEinheit(s, s.einheiten[id] as Einheit);
          if (f) return f;
        }
        const ohne = Object.keys(s.objekte).find(
          (oid) => !Object.values(s.einheiten).some((e) => e.objektId === oid),
        );
        return ohne ? `Objekt ${ohne} ohne Einheit` : null;
      },
    },
    {
      id: 'treuhand-gehoert-zu-vertrag',
      pruefe: (s) => {
        const ohne = Object.keys(s.konten.treuhand).find((id) => !Object.hasOwn(s.mietvertraege, id));
        return ohne ? `Treuhand ${ohne} ohne Mietvertrag` : null;
      },
    },
  ],
};
