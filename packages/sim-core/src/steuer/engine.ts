/**
 * Steuer-Engine (02 §1.5 B05, §2.13, Z12). B05 (Übergang in den neuen Monat, Buchungen landen im neuen Monat):
 * 1. Januar: Das Steuerjahr des Vorjahres entsteht (Aufgabe „Steuererklärung“), sobald dir im Jahr ein Objekt gehörte.
 * 2. Letzter Abgabemonat: die Aufgabe hält „Weiter“ an. Danach schätzt das Finanzamt (Verlust nicht anerkannt, Zuschlag).
 * 3. Nach der Abgabe wird der Bescheid terminiert (Wurf `TAX` je Jahr, 2 bis 6 Monate nach der Abgabe).
 * 4. Im Bescheidmonat wird die Nachzahlung oder Erstattung gebucht (nie im Steuerjahr selbst).
 * 5. Änderungsbescheid: Zeigt das Hauptbuch mit späterem Wissen (15-%-Grenze überschritten) ein anderes Ergebnis für ein
 *    bereits festgesetztes Jahr, folgt ein Änderungsbescheid mit der Differenz.
 */
import type { Draft } from 'immer';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, monatVon, monthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { entscheidung, info } from '../vermietung/meldung.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { faelligId } from './befehle.ts';
import {
  bescheidDauer,
  eingabeVon,
  erklaerungsFrist,
  geschaetzteSumme,
  neuerBescheid,
  offenerBescheid,
  steuerjahrVon,
  ursacheObjekt,
  veranlagung,
  wirkungVon,
} from './jahr.ts';
import { objekteImJahr } from './select.ts';
import type { Bescheid, Steuerjahr } from './typen.ts';

type Jahre = Record<string, Steuerjahr>;
type Bescheide = Record<string, Bescheid>;

/** Nach Ende des Beobachtungsfensters der 15-%-Grenze kann kein neues Wissen mehr ein altes Jahr ändern. */
function fensterOffen(s: Spielstand, j: Steuerjahr, monat: MonthIndex): boolean {
  return j.objekte.some((o) => {
    const obj = s.objekte[o.objektId];
    return obj !== undefined && monat < plusMonate(obj.nlw, pw('tax.fenster15.monate') + 1);
  });
}

function steuerB05(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const jahre: Jahre = { ...s.steuer.jahre };
  const bescheide: Bescheide = { ...s.steuer.bescheide };
  const meldungen: Nachricht[] = [];
  const dauer = (jahr: number, nr: number) =>
    bescheidDauer((j, n) => ctx.rng('TAX', j, 'bescheid', n), jahr, nr);
  const stand = { ...s, steuer: { ...s.steuer, jahre, bescheide } };

  // 1. Januar: das Steuerjahr des Vorjahres entsteht.
  if (monatVon(monat) === 1) {
    const jahr = steuerjahrVon(monat);
    if (!Object.hasOwn(jahre, String(jahr)) && objekteImJahr(s, jahr).length > 0) {
      const eingabe = eingabeVon(s);
      const v = veranlagung(s, jahr, eingabe, monat);
      const frist = erklaerungsFrist(jahr);
      jahre[String(jahr)] = { jahr, status: 'ERKLAERUNG_OFFEN', eingabe, frist, ...v, bescheidNr: 0 };
      meldungen.push({
        ...entscheidung(
          'STEUERERKLAERUNG_FAELLIG',
          monat,
          String(jahr),
          { jahr, frist, wirkungCent: v.wirkungCent },
          ['abgeben'],
        ),
        // Eine Nachricht verfällt in dem Monat ihrer Frist (spieler B08): der letzte Abgabemonat ist der Monat davor.
        frist: plusMonate(frist, 1),
      });
    }
  }

  for (const k of Object.keys(jahre).sort()) {
    const j = jahre[k] as Steuerjahr;

    // 2. Letzter Abgabemonat und Fristablauf.
    if (j.status === 'ERKLAERUNG_OFFEN') {
      if (monat === j.frist) {
        // Die Erinnerung nennt die Wirkung, die eine Abgabe jetzt ergäbe (Annahmen und Aufteilung können sich seit Januar geändert haben).
        const jetzt = veranlagung(stand, j.jahr, eingabeVon(s), monat);
        meldungen.push({
          ...entscheidung(
            'STEUERERKLAERUNG_FAELLIG',
            monthIndex(j.jahr + 1, 1),
            String(j.jahr),
            { jahr: j.jahr, frist: j.frist, wirkungCent: jetzt.wirkungCent },
            ['abgeben'],
          ),
          stoppt: true,
          frist: plusMonate(j.frist, 1),
        });
      } else if (monat > j.frist) {
        const eingabe = eingabeVon(s);
        const v = veranlagung(stand, j.jahr, eingabe, monat);
        const summe = geschaetzteSumme(v.summeVvCent);
        const wirkung = wirkungVon(eingabe, summe);
        const b = neuerBescheid(
          j.jahr,
          1,
          'SCHAETZUNG',
          plusMonate(monat, dauer(j.jahr, 1)),
          wirkung,
          cents(0),
          {
            objekte: v.objekte,
            summeVvCent: summe,
          },
        );
        bescheide[b.id] = b;
        jahre[k] = {
          ...j,
          status: 'GESCHAETZT',
          eingabe,
          objekte: v.objekte,
          summeVvCent: summe,
          wirkungCent: wirkung,
          bescheidNr: 1,
        };
        const id = faelligId(j.jahr);
        const n = Object.hasOwn(s.posteingang, id) ? (s.posteingang[id] as Nachricht) : undefined;
        if (n?.status === 'OFFEN') meldungen.push({ ...n, status: 'VERFALLEN', stoppt: false });
        meldungen.push(
          info('STEUERSCHAETZUNG', monat, String(j.jahr), {
            jahr: j.jahr,
            bescheidMonat: b.monat,
            wirkungCent: wirkung,
            summeVvCent: summe,
          }),
        );
      }
    }

    // 3. Abgegebene Erklärung: der Bescheid wird terminiert.
    if (j.status === 'ERKLAERT' && j.bescheidNr === 0 && j.abgegebenMonat !== undefined) {
      const b = neuerBescheid(
        j.jahr,
        1,
        'ERST',
        plusMonate(j.abgegebenMonat, dauer(j.jahr, 1)),
        j.wirkungCent,
        cents(0),
        { objekte: j.objekte, summeVvCent: j.summeVvCent },
      );
      bescheide[b.id] = b;
      jahre[k] = { ...j, bescheidNr: 1 };
    }
  }

  // 4. Bescheide, die jetzt eintreffen: buchen und melden.
  for (const id of Object.keys(bescheide).sort()) {
    const b = bescheide[id] as Bescheid;
    if (b.gebucht || b.monat > monat) continue;
    if (b.saldoCent !== 0) {
      ctx.buche({
        art: 'EST_BESCHEID',
        betragCent: -b.saldoCent,
        ursache: { typ: 'SCHRITT', id: 'B05' },
      });
    }
    bescheide[id] = { ...b, gebucht: true };
    const j = jahre[String(b.jahr)] as Steuerjahr;
    jahre[String(b.jahr)] = {
      ...j,
      status: b.art === 'SCHAETZUNG' ? 'GESCHAETZT' : 'BESCHEID',
      objekte: b.objekte,
      summeVvCent: b.summeVvCent,
      wirkungCent: b.festgesetztCent,
    };
    const params = {
      jahr: b.jahr,
      art: b.art,
      bescheidId: b.id,
      saldoCent: b.saldoCent,
      festgesetztCent: b.festgesetztCent,
      vorherCent: b.vorherCent,
      ...(b.objektId ? { objektId: b.objektId } : {}),
    };
    // Eine Nachzahlung hält „Weiter“ an; eine Erstattung oder ein Bescheid ohne Betrag ist eine Information.
    meldungen.push(
      b.saldoCent > 0
        ? { ...entscheidung('STEUERBESCHEID', monat, b.id, params, ['verstanden']), stoppt: true }
        : info('STEUERBESCHEID', monat, b.id, params),
    );
  }

  // 5. Änderungsbescheid: späteres Wissen ändert ein festgesetztes Jahr.
  for (const k of Object.keys(jahre).sort()) {
    const j = jahre[k] as Steuerjahr;
    if (j.status !== 'BESCHEID' || offenerBescheid({ steuer: { ...s.steuer, bescheide } }, j.jahr)) continue;
    if (!fensterOffen(s, j, monat)) continue;
    const v = veranlagung(stand, j.jahr, j.eingabe, monat);
    const saldo = v.wirkungCent - j.wirkungCent;
    if (saldo === 0) continue;
    const nr = j.bescheidNr + 1;
    const objektId = ursacheObjekt(stand, v.objekte, monat);
    const b = neuerBescheid(
      j.jahr,
      nr,
      'AENDERUNG',
      plusMonate(monat, dauer(j.jahr, nr)),
      v.wirkungCent,
      j.wirkungCent,
      v,
      objektId,
    );
    bescheide[b.id] = b;
    jahre[k] = { ...j, bescheidNr: nr };
    meldungen.push(
      entscheidung(
        'STEUERAENDERUNG',
        monat,
        b.id,
        {
          jahr: j.jahr,
          bescheidId: b.id,
          bescheidMonat: b.monat,
          saldoCent: b.saldoCent,
          ...(objektId ? { objektId } : {}),
        },
        ['verstanden'],
      ),
    );
  }

  const geaendert =
    Object.keys(jahre).some((k) => jahre[k] !== s.steuer.jahre[k]) ||
    Object.keys(bescheide).some((k) => bescheide[k] !== s.steuer.bescheide[k]);
  if (geaendert) {
    ctx.aendere((d: Draft<Spielstand>) => {
      d.steuer.jahre = jahre as Draft<Jahre>;
      d.steuer.bescheide = bescheide as Draft<Bescheide>;
    });
  }
  for (const n of meldungen) ctx.melde(n);
}

export const steuerEngine: Engine = {
  id: 'steuer',
  schritte: [{ id: 'B05', lauf: steuerB05 }],
};
