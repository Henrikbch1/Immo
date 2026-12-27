/**
 * Versicherungs-Engine (02 §1.5 A03 und A04, §2.12, Z11). A03: die Police der WEG steht beim ersten Monat im Bestand
 * (Prämie im Hausgeld) und die Prämien deiner Policen werden gebucht, umlagefähige als Nr. 13 BetrKV, nur solange die Police
 * existiert. A04: Schäden aus dem Ausfall von Dach und Leitungen, Würfe für Sturm, Brand, Starkregen, Haftpflicht und
 * Gewässer (Strom `INSURANCE`), Reparatur sofort gebucht, Regulierung nach der Bearbeitungsdauer, Kündigung durch den
 * Versicherer bei gehäuften Leitungswasserschäden (E-38).
 */
import type { Draft } from 'immer';
import { einheitenVon, ersteEinheitId, nachFlaeche, objektArt } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { bauteilVon } from '../gebaeude/bauteile.ts';
import { cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { policeId } from './befehle.ts';
import { neuerSchaden, schadenId, WUERFEL_GEFAHREN } from './schaden.ts';
import {
  leitungswasserSchaeden,
  neuwertCent,
  objektSkalaBp,
  policeAktiv,
  policenVonObjekt,
  praemieMonatCent,
  schaedenVonObjekt,
} from './select.ts';
import type { Police, Schadenfall } from './typen.ts';

const EINS = 10_000;

function bezug(s: Pick<Spielstand, 'einheiten'>, objektId: string, schritt: string) {
  return {
    objektId,
    einheitId: ersteEinheitId(s, objektId),
    ursache: { typ: 'SCHRITT', id: schritt } as const,
  };
}

/** A03: Police der WEG anlegen und Prämien buchen. */
function praemienA03(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const neu: Police[] = [];
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    if (monat < o.nlw) continue;
    const wegId = policeId(o.id, 'GEBAEUDE', 1);
    if (
      !Object.hasOwn(s.versicherung.policen, wegId) &&
      !policenVonObjekt(s, o.id).some((p) => p.art === 'GEBAEUDE')
    ) {
      neu.push({
        id: wegId,
        objektId: o.id,
        art: 'GEBAEUDE',
        abgeschlossenMonat: o.nlw,
        // ETW: die Police gehört der WEG, die Prämie steckt im Hausgeld. MFH (Alleineigentum): du schließt die Hauspolice
        // selbst ab, Prämie nach Einheiten (`insurance.mfh.skala`), umlagefähig als Nr. 13.
        praemieJahrCent:
          objektArt(o) === 'MFH'
            ? cents(roundHalfAwayFromZero((pw('insurance.praemie.GEBAEUDE') * objektSkalaBp(s, o.id)) / EINS))
            : cents(0),
        selbstbehaltCent: cents(pw('insurance.selbstbehalt.GEBAEUDE')),
        summeCent: neuwertCent(s, o.id),
        umlagefaehig: true,
        ueberWeg: objektArt(o) !== 'MFH',
      });
    }
    for (const p of policenVonObjekt(s, o.id)) {
      if (p.ueberWeg || !policeAktiv(p, monat)) continue;
      const betrag = praemieMonatCent(p);
      if (betrag === 0) continue;
      // Je Einheit nach Fläche, damit die Prämie in der Abrechnung jeder Einheit steht (ETW: eine Einheit).
      for (const t of nachFlaeche(s, o.id, betrag)) {
        if (t.cent === 0) continue;
        ctx.buche({
          art: 'VERSICHERUNG_PRAEMIE',
          betragCent: -t.cent,
          ...(p.umlagefaehig ? { betrkvNr: 13 } : {}),
          ...bezug(s, o.id, 'A03'),
          einheitId: t.einheitId,
        });
      }
    }
  }
  if (neu.length === 0) return;
  ctx.aendere((d) => {
    for (const p of neu) d.versicherung.policen[p.id] = p as Draft<Police>;
  });
}

/** A04: Schäden entstehen, Regulierung zahlt, der Versicherer kündigt bei gehäuften Leitungswasserschäden. */
function schadenA04(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const neue: Schadenfall[] = [];
  const reguliert: Schadenfall[] = [];
  const gekuendigt: Police[] = [];
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    if (monat < o.nlw) continue;
    const g = Object.hasOwn(s.gebaeude, o.id) ? s.gebaeude[o.id] : undefined;
    const b = bezug(s, o.id, 'A04');
    const skala = objektSkalaBp(s, o.id);
    const fuegeHinzu = (x: Schadenfall) => {
      neue.push(x);
      // Die Reparatur zahlst du sofort; bei einem MFH trifft sie alle Einheiten nach Fläche. Die Leistung folgt nach der Meldung.
      for (const t of nachFlaeche(s, o.id, x.betragCent)) {
        if (t.cent === 0) continue;
        ctx.buche({ art: 'INSTANDHALTUNG', betragCent: -t.cent, ...b, einheitId: t.einheitId });
      }
    };
    // 1. Ausfall von Leitungen und Dach im Gebäude.
    if (g) {
      for (const [typ, gefahr] of [
        ['LEITUNGEN', 'LEITUNGSWASSER'],
        ['DACH', 'STURM_HAGEL'],
      ] as const) {
        if (bauteilVon(g, typ).ausgefallenSeit === monat) {
          const x = neuerSchaden(gefahr, o.id, monat, ctx.rng('INSURANCE', monat, o.id, gefahr), typ, skala);
          fuegeHinzu(typ === 'DACH' && bauteilVon(g, typ).mangel ? { ...x, verschleiss: true } : x);
        }
      }
    }
    // 2. Würfe für die übrigen Gefahren (Gewässerschaden nur mit Ölheizung).
    for (const gefahr of WUERFEL_GEFAHREN) {
      if (gefahr === 'GEWAESSER' && g?.heizung.traeger !== 'OEL') continue;
      const z = ctx.rng('INSURANCE', monat, o.id, gefahr);
      if (z.ganz(0, EINS - 1, 0) < pw(`insurance.hazard.${gefahr}`)) {
        // Ein Dachschaden aus Sturm gibt es schon über den Ausfall; Würfe erzeugen eigene Fälle ohne Bauteil.
        const x = neuerSchaden(gefahr, o.id, monat, z, undefined, skala);
        if (!neue.some((n) => n.id === x.id) && !Object.hasOwn(s.versicherung.schaeden, x.id)) fuegeHinzu(x);
      }
    }
    // 3. Regulierung: die Leistung kommt nach der Bearbeitungsdauer.
    for (const x of schaedenVonObjekt(s, o.id)) {
      if (x.status === 'GEMELDET' && x.regulierungMonat !== undefined && x.regulierungMonat <= monat) {
        const leistung = x.deckung?.leistungCent ?? 0;
        if (leistung > 0) ctx.buche({ art: 'VERSICHERUNG_LEISTUNG', betragCent: leistung, ...b });
        reguliert.push({ ...x, status: 'REGULIERT' });
      }
    }
    // 4. Gehäufte Leitungswasserschäden: der Versicherer kündigt die Gebäudepolice (E-38).
    const nach = leitungswasserSchaeden(
      {
        versicherung: {
          ...s.versicherung,
          schaeden: { ...s.versicherung.schaeden, ...Object.fromEntries(neue.map((n) => [n.id, n])) },
        },
      },
      o.id,
      monat,
    );
    if (nach >= pw('insurance.kuendigung.schaeden')) {
      const police = policenVonObjekt(s, o.id).find(
        (p) => p.art === 'GEBAEUDE' && policeAktiv(p, monat) && !p.vomVersichererGekuendigt,
      );
      if (police)
        gekuendigt.push({
          ...police,
          vomVersichererGekuendigt: true,
          gekuendigtZum: plusMonate(monat, pw('insurance.kuendigung.vorlauf')),
        });
    }
  }
  if (neue.length + reguliert.length + gekuendigt.length === 0) return;
  ctx.aendere((d: Draft<Spielstand>) => {
    for (const x of [...neue, ...reguliert]) d.versicherung.schaeden[x.id] = x as Draft<Schadenfall>;
    for (const p of gekuendigt) d.versicherung.policen[p.id] = p as Draft<Police>;
  });
}

/** B06: Leerstandsmeldung endet, sobald die Einheit wieder vermietet ist. */
function leerstandB06(ctx: SchrittKontext): void {
  const { s } = ctx;
  const weg: string[] = [];
  for (const objektId of Object.keys(s.versicherung.leerstandGemeldet).sort()) {
    if (einheitenVon(s, objektId).some((e) => e.status === 'AKTIV' || e.status === 'KUENDIGUNG')) {
      weg.push(objektId);
    }
  }
  if (weg.length === 0) return;
  ctx.aendere((d) => {
    for (const id of weg) delete d.versicherung.leerstandGemeldet[id];
  });
}

export { schadenId };

export const versicherungEngine: Engine = {
  id: 'versicherung',
  schritte: [
    { id: 'A03', lauf: praemienA03 },
    { id: 'A04', lauf: schadenA04 },
    { id: 'B06', lauf: leerstandB06 },
  ],
};
