/**
 * Vollzug eines Verkaufs (02 §2.16, Z16): bucht den Erlös-Wasserfall, löst die Darlehen ab, archiviert das Objekt und nimmt es
 * samt allem, was daran hängt, aus dem Bestand. Die Kaution geht mit den Mietverträgen an den Käufer (INV-24): das Treuhand-
 * konto des Vertrags verschwindet, ohne das Girokonto zu berühren. Nach dem Vollzug steht der Abschluss in `verkauf.vollzogen`,
 * die Steuer des Jahres liest dort die AfA bis zum Verkauf (INV-04). Auch der Notverkauf und die Zwangsversteigerung (Z17)
 * laufen hier durch: dort kann die Restschuld bleiben (`teilweise`), sie wird nie gelöscht.
 */

import type { Draft } from 'immer';
import { abloesungenFuerObjekt, abloesungVerkauf, darlehenDesObjekts } from '../bank/abloesungVerkauf.ts';
import type { Darlehen } from '../bank/typen.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { kontaktId } from '../netzwerk/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { BuchungsEingabe, NachrichtEingabe } from '../zeit/engine.ts';
import type { VerkaufsAbschluss, Verkaufsvorgang } from './typen.ts';
import { erloesWasserfall } from './wasserfall.ts';

export interface VollzugKontext {
  buche: (b: BuchungsEingabe) => void;
  melde: (n: NachrichtEingabe) => void;
  aendere: (rezept: (entwurf: Draft<Spielstand>) => void) => void;
}

/** Räumt alles aus dem Spielstand, was am verkauften Objekt hängt. Läuft als immer-Entwurf. */
export function entferneObjekt(d: Draft<Spielstand>, objektId: string): void {
  const einheitIds = Object.keys(d.einheiten).filter((id) => d.einheiten[id]?.objektId === objektId);
  const mvIds = Object.keys(d.mietvertraege).filter((id) =>
    einheitIds.includes(d.mietvertraege[id]?.einheitId ?? ''),
  );
  const mieterIds = mvIds.map((id) => d.mietvertraege[id]?.mieterId ?? '');
  const wegIds = Object.keys(d.weg).filter((id) => d.weg[id]?.objektId === objektId);
  const schadenIds = Object.keys(d.versicherung.schaeden).filter(
    (id) => d.versicherung.schaeden[id]?.objektId === objektId,
  );
  const policeIds = Object.keys(d.versicherung.policen).filter(
    (id) => d.versicherung.policen[id]?.objektId === objektId,
  );
  const projektIds = Object.keys(d.projekte).filter((id) => d.projekte[id]?.objektId === objektId);

  for (const id of Object.keys(d.bewerber)) {
    if (einheitIds.includes(d.bewerber[id]?.einheitId ?? '')) delete d.bewerber[id];
  }
  for (const id of mvIds) {
    delete d.mietvertraege[id];
    delete d.konten.treuhand[id];
  }
  for (const id of mieterIds) delete d.mieter[id];
  for (const id of einheitIds) delete d.einheiten[id];
  for (const id of wegIds) delete d.weg[id];
  for (const id of Object.keys(d.abrechnungen)) {
    if (d.abrechnungen[id]?.objektId === objektId) delete d.abrechnungen[id];
  }
  delete d.gebaeude[objektId];
  // Die Aufträge fallen weg, bei Handwerkern aber nicht als neues Minus: Sonst zählte der nächste Auftrag nicht (02 §2.7).
  const handwerker = d.netzwerk?.kontakte[kontaktId('HANDWERKER', d.objekte[objektId]?.regionId ?? '')];
  if (handwerker)
    handwerker.gezaehlt -= projektIds.filter((id) => d.projekte[id]?.beauftragtMonat !== undefined).length;
  for (const id of projektIds) delete d.projekte[id];
  for (const id of policeIds) delete d.versicherung.policen[id];
  for (const id of schadenIds) delete d.versicherung.schaeden[id];
  delete d.versicherung.leerstandGemeldet[objektId];
  delete d.zeit.delegiert[objektId];
  delete d.review[objektId];

  const verweise = new Set([objektId, ...mvIds, ...wegIds, ...schadenIds, ...policeIds, ...projektIds]);
  for (const inst of Object.values(d.ereignisse.instanzen)) {
    const betroffen = Object.values(inst.kontextRefs).some((v) => verweise.has(v));
    if (betroffen && (inst.status === 'OFFEN' || inst.standardAusstehend)) {
      inst.status = 'VERFALLEN';
      delete inst.standardAusstehend;
      const n = d.posteingang[inst.nachrichtId];
      if (n && n.status === 'OFFEN') {
        n.status = 'VERFALLEN';
        n.stoppt = false;
      }
    }
  }
  for (const n of Object.values(d.posteingang)) {
    if (n.status === 'OFFEN' && verweise.has(String(n.params.objektId ?? ''))) {
      n.status = 'VERFALLEN';
      n.stoppt = false;
    }
  }
  delete d.objekte[objektId];
}

/** Vollzieht den Verkauf zum Preis im Monat `monat`. Liefert die Δ Liquidität des Vollzugs (ohne das schon gezahlte Inserat). */
export function vollzieheVerkauf(
  s: Readonly<Spielstand>,
  v: Verkaufsvorgang,
  preisCent: number,
  monat: MonthIndex,
  ctx: VollzugKontext,
): number {
  const o = s.objekte[v.objektId];
  // Notverkauf und Versteigerung: der Erlös zahlt die Restschuld nur, soweit er reicht (ohne Entschädigung), der Rest bleibt.
  const teilweise = v.notlage !== undefined;
  const w = erloesWasserfall(s, v.objektId, cents(preisCent), monat, v.kanal, {
    teilweise,
    inseratCent: v.kostenCent,
    ...(v.beurkundet !== undefined ? { beurkundung: v.beurkundet } : {}),
  });
  if (!o || !w) return 0;
  const bezug = { objektId: v.objektId, dealId: o.dealId, ursache: { typ: 'BEFEHL', id: v.id } as const };
  const f = w.wasserfall;
  ctx.buche({ art: 'VERKAUF_ERLOES', betragCent: f.preisCent, ...bezug });
  if (f.maklerCent > 0) ctx.buche({ art: 'VERKAUF_MAKLER', betragCent: -f.maklerCent, ...bezug });
  if (f.notarLoeschungCent > 0)
    ctx.buche({ art: 'VERKAUF_NOTAR', betragCent: -f.notarLoeschungCent, ...bezug });

  const vfeJeDarlehen = new Map(
    abloesungenFuerObjekt(s, v.objektId, monat).posten.map((p) => [p.darlehenId, p.vfe.betragCent as number]),
  );
  let verfuegbar = f.preisCent - f.maklerCent - f.notarLoeschungCent - f.steuerCent;
  const neueDarlehen: Darlehen[] = [];
  let gezahlt = 0;
  for (const dl of darlehenDesObjekts(s, v.objektId)) {
    const vfeCent = teilweise ? 0 : (vfeJeDarlehen.get(dl.id) ?? 0);
    const moegliche = teilweise ? Math.max(0, Math.min(dl.restschuldCent, verfuegbar)) : dl.restschuldCent;
    const r = abloesungVerkauf(dl, cents(moegliche), cents(teilweise ? 0 : vfeCent), monat, v.id);
    for (const b of r.buchungen) ctx.buche(b);
    verfuegbar -= moegliche + (teilweise ? 0 : vfeCent);
    gezahlt += moegliche + (teilweise ? 0 : vfeCent);
    neueDarlehen.push(r.darlehen);
  }
  if (f.steuerCent > 0) ctx.buche({ art: 'SPEK_STEUER', betragCent: -f.steuerCent, ...bezug });
  const netto = f.preisCent - f.maklerCent - f.notarLoeschungCent - f.steuerCent - gezahlt;

  const abschluss: VerkaufsAbschluss = {
    objektId: v.objektId,
    vorgangId: v.id,
    monat,
    kanal: v.kanal,
    // Das Netto des Abschlusses schließt das beim Start gezahlte Inserat ein (Σ Buchungen des Vorgangs).
    wasserfall: {
      ...f,
      nettoCent: cents(netto - f.inseratCent),
    },
    ...(w.restBleibtCent > 0 ? { restschuldBleibtCent: w.restBleibtCent } : {}),
    objekt: o,
    einheiten: Object.keys(s.einheiten)
      .sort()
      .map((id) => s.einheiten[id])
      .filter((e) => e?.objektId === v.objektId) as VerkaufsAbschluss['einheiten'],
    spekulation: {
      gewinnCent: w.spekulation.gewinnCent,
      steuerfrei: !w.spekulation.steuerbar,
      grund: w.spekulation.grund,
    },
  };
  ctx.aendere((d) => {
    for (const dl of neueDarlehen) d.darlehen[dl.id] = dl as unknown as Draft<Darlehen>;
    d.verkauf.vollzogen[v.objektId] = abschluss as Draft<VerkaufsAbschluss>;
    const vorgang = d.verkauf.vorgaenge[v.id];
    if (vorgang) {
      vorgang.status = 'VOLLZOGEN';
      vorgang.angenommen = {
        geboteId: vorgang.angenommen?.geboteId ?? '',
        preisCent: cents(preisCent),
        monat,
      };
    }
    entferneObjekt(d, v.objektId);
  });
  ctx.melde({
    id: `VERKAUF_VOLLZOGEN-${v.id}`,
    code: 'VERKAUF_VOLLZOGEN',
    monat,
    params: { objektId: v.objektId, vorgangId: v.id, preisCent, nettoCent: netto },
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  });
  return netto;
}
