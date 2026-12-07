/**
 * A02 Mieteingang (02 §1.5, §2.8): je Vertrag Zahlungswurf (Strom `PAYMENT`, Schlüssel Vertrag und Monat), Teilzahlung,
 * Rückstand, Stundungsrate und die Reaktion des Mieters auf Mahnung und Abmahnung. Rückstand ist eine Forderung, keine
 * Buchung: gebucht wird nur, was wirklich eingeht (Miete ist neben Gehalt und Darlehen die dritte externe Quelle, INV-02).
 * Im Räumungsverfahren zahlt der Mieter nicht, die Forderung wächst (Nutzungsentschädigung, nie eingetrieben).
 */
import type { Draft } from 'immer';
import { mangelMinderungBp } from '../gebaeude/select.ts';
import { type Bp, type Cents, cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import { delegationOrNull, istUebernommen } from '../spieler/delegation.ts';
import type { SchrittKontext } from '../zeit/engine.ts';
import { kuendigungsSchwelleCent, stufeVon } from './eskalation.ts';
import { entscheidung, info } from './meldung.ts';
import type { Einheit, Mietvertrag } from './typen.ts';
import {
  nachzahlungsBuchungen,
  sollCent,
  ursacheAusfall,
  zahlungAufteilen,
  zahlungswurf,
} from './zahlung.ts';

const EINS = 10_000;

/** Optionen der Entscheidung E-01 (Zahlungsverzug) beim ersten Ausbleiben. */
export function verzugOptionen(mv: Mietvertrag): string[] {
  const optionen = ['mahnen', 'stunden', 'abwarten'];
  if (mv.rueckstandCent >= kuendigungsSchwelleCent(mv)) optionen.splice(2, 0, 'kuendigen');
  return optionen;
}

/** Vertrag mit der Minderung aus dem Mangel; ohne Mangel entfällt die Minderung. */
function mitMangelMinderung(mv: Mietvertrag, minderung: Bp): Mietvertrag {
  if ((mv.minderungBp ?? 0) === minderung) return mv;
  const { minderungBp: _m, ...ohne } = mv;
  void _m;
  return minderung > 0 ? { ...ohne, minderungBp: minderung } : ohne;
}

export function mieteingangA02(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const geaendert: Mietvertrag[] = [];
  for (const id of Object.keys(s.einheiten).sort()) {
    const e = s.einheiten[id] as Einheit;
    const mvGespeichert = e.mvId ? s.mietvertraege[e.mvId] : undefined;
    const mieter = mvGespeichert ? s.mieter[mvGespeichert.mieterId] : undefined;
    if (!mvGespeichert || !mieter || mvGespeichert.beginn > monat) continue;
    // Mangel (Z11): Der Heizungsausfall mindert die Kaltmiete, bis die Heizung wieder läuft (kein Rückstand).
    const mv = mitMangelMinderung(mvGespeichert, mangelMinderungBp(s, e.objektId));
    if (e.status !== 'AKTIV' && e.status !== 'KUENDIGUNG' && e.status !== 'RAEUMUNG') continue;
    const soll = sollCent(mv);
    if (e.status === 'RAEUMUNG') {
      geaendert.push({ ...mv, rueckstandCent: cents(mv.rueckstandCent + soll), unter: 'VERZUG' });
      continue;
    }
    const bezug = { objektId: e.objektId, einheitId: e.id, ursache: { typ: 'SCHRITT', id: 'A02' } as const };
    const stundungAktiv = mv.stundung !== undefined && monat < mv.stundung.bis;
    const rate = stundungAktiv && mv.stundung ? mv.stundung.zusatzrateCent : cents(0);
    const w = zahlungswurf(mv, mieter.latent, ctx.rng('PAYMENT', mv.id, monat), {
      zusatzCent: rate,
      unterStundung: stundungAktiv,
    });
    const imSoll = Math.min(w.betragCent, soll);
    let nachzahlung = w.betragCent - imSoll;
    const { kaltCent, bkCent } = zahlungAufteilen(mv, cents(imSoll));
    if (kaltCent !== 0) ctx.buche({ art: 'MIETE_KALT', betragCent: kaltCent, ...bezug });
    if (bkCent !== 0) ctx.buche({ art: 'BK_VORAUSZAHLUNG', betragCent: bkCent, ...bezug });
    const fehlt = soll - imSoll;
    let rueckstandCent: Cents = cents(
      Math.max(0, mv.rueckstandCent + fehlt - Math.min(nachzahlung, mv.rueckstandCent)),
    );
    nachzahlung = Math.min(nachzahlung, mv.rueckstandCent);
    // Mahnung oder Abmahnung im laufenden Monat: der Mieter zahlt nach oder nicht (Strom `PAYMENT`, Schlüssel `nach`).
    const stufe = stufeVon(mv);
    if (
      e.status === 'AKTIV' &&
      (stufe === 'MAHNUNG' || stufe === 'ABMAHNUNG') &&
      mv.stufeSeit === monat &&
      rueckstandCent > 0 &&
      !stundungAktiv
    ) {
      const erfolg = pw(
        ursacheAusfall(mieter.latent) === 'UNWILLIG'
          ? 'lease.eskalation.erfolg.unwillig'
          : 'lease.eskalation.erfolg.unfaehig',
      );
      if (ctx.rng('PAYMENT', mv.id, monat, 'nach').zahl(0) * EINS < erfolg) {
        nachzahlung += rueckstandCent;
        rueckstandCent = cents(0);
      }
    }
    if (nachzahlung > 0) {
      for (const b of nachzahlungsBuchungen(mv, cents(nachzahlung))) ctx.buche({ ...b, ...bezug });
      if (rueckstandCent === 0) {
        ctx.melde(
          info('MIETER_ZAHLT_NACH', monat, mv.id, { einheitId: e.id, mvId: mv.id, betragCent: nachzahlung }),
        );
      }
    }
    const bleibtStundung =
      stundungAktiv && mv.stundung !== undefined && monat + 1 < mv.stundung.bis && rueckstandCent > 0;
    const { stundung: _s, ...ohneStundung } = mv;
    void _s;
    let neu: Mietvertrag = {
      ...(bleibtStundung ? mv : ohneStundung),
      rueckstandCent,
      unter: bleibtStundung
        ? 'STUNDUNG'
        : rueckstandCent > 0
          ? 'VERZUG'
          : mv.minderungBp
            ? 'MINDERUNG'
            : 'REGULAER',
      ...(rueckstandCent === 0 && e.status === 'AKTIV' && stufeVon(mv) !== 'KEINE'
        ? { stufe: 'KEINE' as const }
        : {}),
    };
    if (fehlt > 0) {
      ctx.melde(
        info('MIETE_FEHLT', monat, mv.id, { einheitId: e.id, mvId: mv.id, fehltCent: fehlt, rueckstandCent }),
      );
      // Erstes Ausbleiben: Entscheidung E-01 (nur im Normalbetrieb, nicht während Kündigung oder Stundung).
      const ersterVerzug =
        mv.unter !== 'VERZUG' && mv.unter !== 'STUNDUNG' && e.status === 'AKTIV' && !neu.stundung;
      if (ersterVerzug && istUebernommen(delegationOrNull(ctx.s, e.objektId), 'MAHNWESEN')) {
        // Dein Verwalter mahnt ohne Rückfrage (Z13, Matrix 12 §8.3) und berichtet; die Kosten stecken im Honorar.
        neu = { ...neu, stufe: 'MAHNUNG', stufeSeit: monat };
        ctx.melde(info('VERWALTER_MAHNUNG', monat, mv.id, { einheitId: e.id, mvId: mv.id, rueckstandCent }));
      } else if (ersterVerzug) {
        ctx.melde(
          entscheidung(
            'MIETER_VERZUG',
            monat,
            mv.id,
            {
              einheitId: e.id,
              mvId: mv.id,
              rueckstandCent,
              stundungMonate: pw('lease.stundung.monateStandard'),
            },
            verzugOptionen(neu),
          ),
        );
      }
    }
    if (
      neu.rueckstandCent !== mv.rueckstandCent ||
      neu.minderungBp !== mvGespeichert.minderungBp ||
      neu.unter !== mvGespeichert.unter ||
      neu.stundung !== mv.stundung ||
      neu.stufe !== mv.stufe
    ) {
      geaendert.push(neu);
    }
  }
  if (geaendert.length === 0) return;
  ctx.aendere((d) => {
    for (const mv of geaendert) d.mietvertraege[mv.id] = mv as Draft<Mietvertrag>;
  });
}
