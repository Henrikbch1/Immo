/**
 * Betriebskosten-Engine (02 §1.5 A03 und B15, §2.9, Z10). A03: Grundsteuer (Nr. 1 BetrKV) quartalsweise im Februar, Mai,
 * August und November. B15 (Übergang in den neuen Monat): Jahreswechsel legt je Mietvertrag mit Mietmonaten im Vorjahr
 * die Aufgabe `nkaErstellen` an (Abweichung vom Plan „A15 im Dezember“: im Januar stehen alle Dezemberbuchungen im
 * Hauptbuch und die Aufgabe liegt direkt nach dem Jahreswechsel im Posteingang); Versand wird zum Zugang im Folgemonat,
 * im Monat danach wird der Saldo gebucht; innerhalb der Einwendungsfrist kann der Mieter Fehler bemerken; ohne Zugang
 * bis zur Frist entfällt die Nachforderung, ein Guthaben bleibt (INV-26).
 */
import type { Draft } from 'immer';
import { einheitenVon } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import { entscheidung, info } from '../vermietung/meldung.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { berechneAbrechnung } from './abrechnung.ts';
import { hausBetriebA03 } from './haus.ts';
import { abrechnungId, abrechnungsEingabe, abrechnungsFrist, eigentumAb, mietZeitraum } from './select.ts';
import type { AbrFehler, Nebenkostenabrechnung } from './typen.ts';

const GRUNDSTEUER_MONATE = [2, 5, 8, 11];

function grundsteuerA03(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  if (!GRUNDSTEUER_MONATE.includes(monatVon(monat))) return;
  for (const id of Object.keys(s.objekte).sort()) {
    const o = s.objekte[id] as Objekt;
    if (monat < o.nlw) continue;
    // Je Einheit nach ihrer Fläche (bei einer ETW eine, bei einem MFH alle Einheiten des Hauses).
    for (const e of einheitenVon(s, o.id)) {
      const jahr = roundHalfAwayFromZero((pw('opex.grundsteuer.jeM2Jahr') * e.flaecheM2x100) / 100);
      const quartal = roundHalfAwayFromZero(jahr / 4);
      if (quartal === 0) continue;
      ctx.buche({
        art: 'GRUNDSTEUER',
        betragCent: -quartal,
        betrkvNr: 1,
        objektId: o.id,
        einheitId: e.id,
        ursache: { typ: 'SCHRITT', id: 'A03' },
      });
    }
  }
}

/** A03: Grundsteuer je Einheit, bei einem MFH zusätzlich die laufenden Kosten des Hauses (`haus.ts`). */
function kostenA03(ctx: SchrittKontext): void {
  grundsteuerA03(ctx);
  hausBetriebA03(ctx);
}

interface Aenderung {
  abrechnungen: Map<string, Nebenkostenabrechnung>;
  vertraege: Map<string, Mietvertrag>;
}

function fehlerNachEntdeckung(
  fehler: AbrFehler[],
  monat: MonthIndex,
  welcher: number,
  erstattetCent: Cents,
): AbrFehler[] {
  return fehler.map((f, i) => (i === welcher ? { ...f, entdeckt: monat, erstattetCent } : f));
}

/**
 * Höchstbetrag, den der Mieter nach einer Entdeckung zurückbekommt: was er über den richtigen Saldo hinaus gezahlt
 * und noch nicht erstattet bekommen hat. Ist die Nachforderung ausgeschlossen (Frist, formeller Fehler), war der zu
 * hoch geforderte Teil nie gezahlt; richtig ist dann höchstens ein Guthaben (INV-26).
 */
export function erstattbarCent(
  a: Pick<
    Nebenkostenabrechnung,
    'nachforderungCent' | 'guthabenCent' | 'umlageCent' | 'gefordertCent' | 'vorauszahlungCent' | 'fehler'
  >,
): number {
  const gezahlt = a.nachforderungCent - a.guthabenCent;
  const richtigRoh = a.umlageCent - a.vorauszahlungCent;
  const ausgeschlossen = a.gefordertCent - a.vorauszahlungCent > 0 && a.nachforderungCent === 0;
  const richtig = ausgeschlossen ? Math.min(richtigRoh, 0) : richtigRoh;
  // Ältere Spielstände kennen `erstattetCent` nicht: dort wurde der volle Betrag erstattet.
  const erstattet = a.fehler.reduce(
    (summe, f) => summe + (f.entdeckt !== undefined ? (f.erstattetCent ?? f.zuVielCent) : 0),
    0,
  );
  return Math.max(0, gezahlt - richtig - erstattet);
}

function abrechnungB15(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const aend: Aenderung = { abrechnungen: new Map(), vertraege: new Map() };
  const meldungen: Nachricht[] = [];
  const setze = (a: Nebenkostenabrechnung) => aend.abrechnungen.set(a.id, a);
  const vertrag = (id: string): Mietvertrag => (aend.vertraege.get(id) ?? s.mietvertraege[id]) as Mietvertrag;
  const bezug = (a: Nebenkostenabrechnung) => ({
    objektId: a.objektId,
    einheitId: a.einheitId,
    ursache: { typ: 'SCHRITT', id: 'B15' } as const,
  });

  // Jahreswechsel: Aufgabe je Mietvertrag mit Mietmonaten im Vorjahr.
  if (monatVon(monat) === 1) {
    const jahr = jahrVon(monat) - 1;
    for (const id of Object.keys(s.mietvertraege).sort()) {
      const mv = s.mietvertraege[id] as Mietvertrag;
      const z = mietZeitraum(mv, jahr, eigentumAb(s, mv.einheitId));
      const aid = abrechnungId(mv.id, jahr);
      const e = s.einheiten[mv.einheitId];
      if (!z || !e || Object.hasOwn(s.abrechnungen, aid)) continue;
      const a: Nebenkostenabrechnung = {
        id: aid,
        mvId: mv.id,
        einheitId: e.id,
        objektId: e.objektId,
        jahr,
        von: z.von,
        bis: z.bis,
        status: 'OFFEN',
        frist: abrechnungsFrist(jahr),
        positionen: [],
        vorauszahlungCent: cents(0),
        kostenCent: cents(0),
        umlageCent: cents(0),
        gefordertCent: cents(0),
        saldoCent: 0,
        nachforderungCent: cents(0),
        guthabenCent: cents(0),
        eigentuemerCent: cents(0),
        leerstandCent: cents(0),
        fehler: [],
        mietmonate: z.bis - z.von + 1,
      };
      setze(a);
      meldungen.push(
        info('NKA_ERSTELLEN', monat, aid, {
          abrechnungId: aid,
          mvId: mv.id,
          einheitId: e.id,
          objektId: e.objektId,
          jahr,
          frist: a.frist,
        }),
      );
    }
  }

  const alle = new Map<string, Nebenkostenabrechnung>(Object.entries(s.abrechnungen));
  for (const [id, a] of aend.abrechnungen) alle.set(id, a);
  for (const id of [...alle.keys()].sort()) {
    let a = alle.get(id) as Nebenkostenabrechnung;
    const mv = vertrag(a.mvId);
    // Zugang: Der Versand im Vormonat kommt beim Mieter an. Nach Fristablauf entfällt die Nachforderung (INV-26).
    if (a.status === 'ERSTELLT' && a.versandMonat !== undefined && a.versandMonat + 1 === monat) {
      const spaet = monat > a.frist;
      a = {
        ...a,
        status: 'ZUGEGANGEN',
        zugangMonat: monat,
        ...(spaet
          ? {
              nachforderungCent: cents(0),
              saldoCent: Math.min(a.saldoCent, 0),
              fehler: [...a.fehler, { klasse: 'FORMELL' as const, zuVielCent: cents(0) }],
            }
          : {}),
      };
      setze(a);
      meldungen.push(
        info('NKA_ZUGEGANGEN', monat, a.id, {
          abrechnungId: a.id,
          mvId: a.mvId,
          einheitId: a.einheitId,
          objektId: a.objektId,
          jahr: a.jahr,
          nachforderungCent: a.nachforderungCent,
          guthabenCent: a.guthabenCent,
          fristVerpasst: spaet ? 1 : 0,
        }),
      );
    }
    // Saldo im Monat nach dem Zugang: Nachzahlung des Mieters oder Guthaben (nur wenn der Mieter regulär zahlt).
    if (
      a.status === 'ZUGEGANGEN' &&
      !a.saldoGebucht &&
      a.zugangMonat !== undefined &&
      monat > a.zugangMonat
    ) {
      if (a.nachforderungCent > 0) {
        if (mv.unter === 'REGULAER' || mv.unter === 'MINDERUNG') {
          ctx.buche({ art: 'NKA_SALDO', betragCent: a.nachforderungCent, ...bezug(a) });
        } else {
          aend.vertraege.set(mv.id, {
            ...mv,
            rueckstandCent: cents(mv.rueckstandCent + a.nachforderungCent),
          });
        }
      }
      if (a.guthabenCent > 0) ctx.buche({ art: 'NKA_SALDO', betragCent: -a.guthabenCent, ...bezug(a) });
      a = { ...a, saldoGebucht: true };
      setze(a);
    }
    // Entdeckung: Der Mieter bemerkt einen Fehler innerhalb der Einwendungsfrist; zu viel Gezahltes geht zurück.
    if (
      a.status === 'ZUGEGANGEN' &&
      a.saldoGebucht &&
      a.zugangMonat !== undefined &&
      monat <= a.zugangMonat + pw('opex.fristen.einwendung')
    ) {
      const offen = a.fehler.findIndex((f) => f.entdeckt === undefined && f.zuVielCent > 0);
      // Nur was der Mieter tatsächlich zu viel gezahlt hat, kann er zurückfordern.
      const rest = erstattbarCent(a);
      if (offen >= 0 && rest > 0) {
        const wurf = ctx.rng('OPEX', 'entdeckung', a.id, monat).zahl(0) * 10_000;
        if (wurf < pw('opex.fehler.entdeckung')) {
          const f = a.fehler[offen] as AbrFehler;
          const erstattet = cents(Math.min(f.zuVielCent, rest));
          a = { ...a, fehler: fehlerNachEntdeckung(a.fehler, monat, offen, erstattet) };
          setze(a);
          ctx.buche({ art: 'NKA_SALDO', betragCent: -erstattet, ...bezug(a) });
          ctx.buche({ art: 'RECHTSKOSTEN_MIETER', betragCent: -pw('opex.fehler.korrektur'), ...bezug(a) });
          meldungen.push(
            info('NKA_WIDERSPRUCH', monat, `${a.id}-${offen}`, {
              abrechnungId: a.id,
              mvId: a.mvId,
              einheitId: a.einheitId,
              objektId: a.objektId,
              jahr: a.jahr,
              klasse: f.klasse,
              positionId: f.positionId ?? '',
              zuVielCent: erstattet,
            }),
          );
        }
      }
    }
    // Frist verstrichen ohne Zugang: keine Nachforderung, ein Guthaben bleibt erstattungsfähig (INV-26).
    if (
      (a.status === 'OFFEN' || (a.status === 'ERSTELLT' && a.versandMonat === undefined)) &&
      monat > a.frist
    ) {
      let guthaben = a.guthabenCent;
      if (a.status === 'OFFEN' && mv) {
        const e = abrechnungsEingabe(s, mv, a.jahr, 'PRUEFEN', false, monat);
        if (e) {
          const r = berechneAbrechnung({ ...e, fruehesterZugang: monat });
          guthaben = cents(Math.max(0, r.vorauszahlungCent - r.umlageCent));
          // Die richtigen Zahlen bleiben stehen, damit die Seite den erstatteten Saldo zeigt; gefordert wird nichts
          // über das Umlagefähige hinaus, versteckte Fehler gibt es ohne erstellte Abrechnung nicht.
          a = {
            ...a,
            positionen: r.positionen.map((p) => ({ ...p, gefordertCent: p.umlageCent })),
            vorauszahlungCent: r.vorauszahlungCent,
            kostenCent: r.kostenCent,
            umlageCent: r.umlageCent,
            gefordertCent: r.umlageCent,
            saldoCent: Math.min(r.umlageCent - r.vorauszahlungCent, 0),
            eigentuemerCent: r.eigentuemerCent,
            leerstandCent: r.leerstandCent,
            mietmonate: r.mietmonate,
            ...(r.co2 ? { co2: r.co2 } : {}),
          };
        }
      }
      a = {
        ...a,
        status: 'FRIST_VERSTRICHEN',
        nachforderungCent: cents(0),
        guthabenCent: guthaben,
        saldoGebucht: true,
      };
      setze(a);
      if (guthaben > 0) ctx.buche({ art: 'NKA_SALDO', betragCent: -guthaben, ...bezug(a) });
      meldungen.push(
        info('NKA_FRIST_VERSTRICHEN', monat, a.id, {
          abrechnungId: a.id,
          mvId: a.mvId,
          einheitId: a.einheitId,
          objektId: a.objektId,
          jahr: a.jahr,
          guthabenCent: guthaben,
        }),
      );
    }
    // Frist droht: ein Monat vor dem letzten möglichen Versand hält „Weiter“ an.
    if (
      (a.status === 'OFFEN' || (a.status === 'ERSTELLT' && a.versandMonat === undefined)) &&
      monat === a.frist - 1
    ) {
      meldungen.push({
        ...entscheidung(
          'NKA_FRIST_DROHT',
          monat,
          a.id,
          {
            abrechnungId: a.id,
            mvId: a.mvId,
            einheitId: a.einheitId,
            objektId: a.objektId,
            jahr: a.jahr,
            frist: a.frist,
          },
          ['verstanden'],
        ),
        stoppt: true,
        frist: a.frist,
      });
    }
  }

  // Anpassung der Vorauszahlung (§ 560 Abs. 4): wirksam im vorgemerkten Monat, der Mieter reagiert mit einer Meldung.
  for (const id of Object.keys(s.mietvertraege).sort()) {
    const mv = vertrag(id);
    if (!mv.bkAnpassung || mv.bkAnpassung.wirksamAb > monat) continue;
    const { bkAnpassung: an, ...rest } = mv;
    aend.vertraege.set(id, { ...rest, bkVorauszahlungCent: an.betragCent });
    meldungen.push(
      info('VORAUSZAHLUNG_ANGEPASST', monat, id, {
        mvId: id,
        einheitId: mv.einheitId,
        betragCent: an.betragCent,
        vorherCent: mv.bkVorauszahlungCent,
      }),
    );
  }

  for (const n of meldungen) ctx.melde(n);
  if (aend.abrechnungen.size === 0 && aend.vertraege.size === 0) return;
  ctx.aendere((d) => {
    for (const a of aend.abrechnungen.values()) d.abrechnungen[a.id] = a as Draft<Nebenkostenabrechnung>;
    for (const v of aend.vertraege.values()) d.mietvertraege[v.id] = v as Draft<Mietvertrag>;
  });
}

export const betriebskostenEngine: Engine = {
  id: 'betriebskosten',
  schritte: [
    { id: 'A03', lauf: kostenA03 },
    { id: 'B15', lauf: abrechnungB15 },
  ],
  invarianten: [
    {
      id: 'abrechnung-konsistent',
      pruefe: (s) => {
        for (const id of Object.keys(s.abrechnungen).sort()) {
          const a = s.abrechnungen[id] as Nebenkostenabrechnung;
          if (!Object.hasOwn(s.mietvertraege, a.mvId)) return `${a.id}: Mietvertrag ${a.mvId} fehlt`;
          if (a.status === 'FRIST_VERSTRICHEN' && a.nachforderungCent !== 0)
            return `${a.id}: Nachforderung trotz verstrichener Frist (INV-26)`;
          if (
            a.status === 'ZUGEGANGEN' &&
            a.zugangMonat !== undefined &&
            a.zugangMonat > a.frist &&
            a.nachforderungCent !== 0
          )
            return `${a.id}: Nachforderung trotz verspätetem Zugang (INV-26)`;
          const umlage = a.positionen.reduce((x, p) => x + (p.art === 'CO2_VERMIETER' ? 0 : p.umlageCent), 0);
          if (a.status !== 'OFFEN' && umlage !== a.umlageCent)
            return `${a.id}: Summe der Umlagen stimmt nicht`;
        }
        return null;
      },
    },
  ],
};
