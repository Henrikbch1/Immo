/**
 * Lebenszyklus des Mieters (02 §2.8, Z9, A06): Kündigung durch den Mieter (Fluktuation, Strom `TURNOVER`), Ausgang der
 * Kündigung wegen Verzug (Schonfrist, Auszug, Bleiben), Räumung, Auszug mit Kautionsabrechnung. Die Kaution bleibt bis
 * zum Auszug Treuhand (INV-24); verrechnet wird nur der Rückstand, der Rest geht an den Mieter und berührt das Girokonto
 * nicht. Danach ist die Einheit leer (Herrichtung) und trägt alle Betriebskosten selbst (INV-36).
 */
import type { Draft } from 'immer';
import { type Cents, cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { SchrittKontext } from '../zeit/engine.ts';
import { entscheidung, info } from './meldung.ts';
import { fluktuationsZuschlagBp } from './mietart.ts';
import { mietgrenze } from './select.ts';
import type { Einheit, EinheitStatus, Mietvertrag } from './typen.ts';
import { nachzahlungsBuchungen, ursacheAusfall } from './zahlung.ts';

const EINS = 10_000;

/** Erlaubte Statuswechsel einer Einheit (Tabelle des Zustandsautomaten, 12 §1.1). */
export const ERLAUBTE_UEBERGAENGE: Readonly<Record<EinheitStatus, readonly EinheitStatus[]>> = {
  LEER_HERRICHTUNG: ['INSERIERT', 'SELBST'],
  SELBST: ['LEER_HERRICHTUNG'],
  INSERIERT: ['AUSWAHL', 'LEER_HERRICHTUNG'],
  AUSWAHL: ['INSERIERT', 'VERTRAG', 'AKTIV'],
  VERTRAG: ['AKTIV'],
  AKTIV: ['KUENDIGUNG'],
  KUENDIGUNG: ['AKTIV', 'RAEUMUNG', 'AUSZUG'],
  RAEUMUNG: ['AUSZUG'],
  AUSZUG: ['LEER_HERRICHTUNG'],
};

/** Ob ein Statuswechsel erlaubt ist; Unerlaubtes wird verweigert (kein Wurf). */
export function uebergangErlaubt(von: EinheitStatus, nach: EinheitStatus): boolean {
  return ERLAUBTE_UEBERGAENGE[von].includes(nach);
}

type Grund = 'MIETER' | 'VERZUG' | 'RAEUMUNG';

/** Monatliche Kündigungswahrscheinlichkeit des Mieters in Basispunkten; `zuschlagBp` erhöht sie bei zu teurer Staffel oder zu teurem Index. */
export function fluktuationMonatBp(zuschlagBp = 0): number {
  return Math.floor((pw('lease.fluktuation.jahrBp') * (EINS + zuschlagBp)) / (12 * EINS));
}

/** Dauer des Räumungsverfahrens in Monaten, je Vertrag fest (Strom `TURNOVER`, Schlüssel Vertrag). */
export function raeumungsDauer(ctx: Pick<SchrittKontext, 'rng'>, mvId: string): number {
  return ctx
    .rng('TURNOVER', mvId, 'raeumung')
    .ganz(pw('lease.raeumung.dauerMin'), pw('lease.raeumung.dauerMax'));
}

export function lebenszyklusA06(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const vertraege: Mietvertrag[] = [];
  const einheiten: Einheit[] = [];
  const beendet: string[] = [];

  const auszug = (e: Einheit, mv: Mietvertrag, grund: Grund): void => {
    if (!uebergangErlaubt(e.status, 'AUSZUG')) return;
    const kaution: Cents = cents(
      Object.hasOwn(s.konten.treuhand, mv.id) ? (s.konten.treuhand[mv.id] ?? 0) : 0,
    );
    const verrechnet = cents(Math.min(kaution, mv.rueckstandCent));
    if (verrechnet > 0) {
      for (const b of nachzahlungsBuchungen(mv, verrechnet))
        ctx.buche({ ...b, objektId: e.objektId, einheitId: e.id, ursache: { typ: 'SCHRITT', id: 'A06' } });
    }
    vertraege.push({ ...mv, ende: monat, rueckstandCent: cents(mv.rueckstandCent - verrechnet) });
    const { mvId: _mv, ...ohneVertrag } = e;
    void _mv;
    einheiten.push({
      ...ohneVertrag,
      status: 'LEER_HERRICHTUNG',
      seit: monat,
      vormieteCent: mv.kaltmieteCent,
    });
    beendet.push(mv.id);
    ctx.melde(
      info('MIETER_AUSZUG', monat, e.id, {
        einheitId: e.id,
        objektId: e.objektId,
        mvId: mv.id,
        grund,
        kautionCent: kaution,
        verrechnetCent: verrechnet,
        auszahlungCent: kaution - verrechnet,
        rueckstandCent: mv.rueckstandCent - verrechnet,
      }),
    );
  };

  for (const id of Object.keys(s.einheiten).sort()) {
    const e = s.einheiten[id] as Einheit;
    const mv = e.mvId ? s.mietvertraege[e.mvId] : undefined;
    const mieter = mv ? s.mieter[mv.mieterId] : undefined;
    if (!mv || !mieter || mv.beginn > monat) continue;

    if (e.status === 'AKTIV') {
      if (mv.beginn === monat) continue;
      const zuschlag =
        mv.art === 'STANDARD' || !ctx.welt
          ? 0
          : fluktuationsZuschlagBp(mv, mietgrenze(s, ctx.welt, e.id).vergleichsmieteCent);
      if (ctx.rng('TURNOVER', mv.id, monat).zahl(0) * EINS >= fluktuationMonatBp(zuschlag)) continue;
      const frist = pw('lease.fluktuation.kuendigungsfrist');
      vertraege.push({ ...mv, kuendigung: { durch: 'MIETER', auszug: plusMonate(monat, frist) } });
      einheiten.push({ ...e, status: 'KUENDIGUNG', seit: monat });
      ctx.melde(
        info('MIETER_KUENDIGT', monat, e.id, {
          einheitId: e.id,
          objektId: e.objektId,
          mvId: mv.id,
          auszug: plusMonate(monat, frist),
        }),
      );
      continue;
    }

    if (e.status === 'KUENDIGUNG' && mv.kuendigung) {
      if (mv.kuendigung.durch === 'MIETER') {
        if (monat >= mv.kuendigung.auszug) auszug(e, mv, 'MIETER');
        continue;
      }
      const entscheidungMonat = plusMonate(mv.stufeSeit ?? monat, pw('lease.eskalation.kuendigungMonate'));
      if (monat === entscheidungMonat) {
        const z = ctx.rng('TURNOVER', mv.id, 'verzug');
        if (
          ursacheAusfall(mieter.latent) === 'UNWILLIG' &&
          z.zahl(0) * EINS < pw('lease.eskalation.schonfristBp')
        ) {
          // Schonfrist: der Mieter zahlt den Rückstand, die Kündigung ist erledigt.
          if (mv.rueckstandCent > 0) {
            for (const b of nachzahlungsBuchungen(mv, mv.rueckstandCent))
              ctx.buche({
                ...b,
                objektId: e.objektId,
                einheitId: e.id,
                ursache: { typ: 'SCHRITT', id: 'A06' },
              });
          }
          const { kuendigung: _k, ...ohneKuendigung } = mv;
          void _k;
          vertraege.push({ ...ohneKuendigung, rueckstandCent: cents(0), unter: 'REGULAER', stufe: 'KEINE' });
          einheiten.push({ ...e, status: 'AKTIV', seit: monat });
          ctx.melde(
            info('MIETER_ZAHLT_NACH', monat, mv.id, {
              einheitId: e.id,
              mvId: mv.id,
              betragCent: mv.rueckstandCent,
            }),
          );
          continue;
        }
        if (z.zahl(1) * EINS < pw('lease.eskalation.auszugBp')) {
          auszug(e, mv, 'VERZUG');
          continue;
        }
        ctx.melde(
          entscheidung(
            'MIETER_AUSFALL',
            monat,
            mv.id,
            { einheitId: e.id, mvId: mv.id, rueckstandCent: mv.rueckstandCent },
            ['raeumungsklage', 'abwarten'],
          ),
        );
        continue;
      }
      // Ohne Räumungsklage zieht der Mieter nach der Geduldsfrist von selbst aus.
      if (monat >= mv.kuendigung.auszug) auszug(e, mv, 'VERZUG');
      continue;
    }

    if (e.status === 'RAEUMUNG') {
      const ende = plusMonate(mv.stufeSeit ?? monat, raeumungsDauer(ctx, mv.id));
      if (monat >= ende) auszug(e, mv, 'RAEUMUNG');
    }
  }

  if (vertraege.length === 0 && einheiten.length === 0) return;
  ctx.aendere((d) => {
    for (const mv of vertraege) d.mietvertraege[mv.id] = mv as Draft<Mietvertrag>;
    for (const e of einheiten) d.einheiten[e.id] = e as Draft<Einheit>;
    for (const mvId of beendet) delete d.konten.treuhand[mvId];
  });
}
