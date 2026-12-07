/**
 * Jahresabschluss (03 §3.7 O-09, Z12): A15 im November kündigt den Abschluss an, A15 im Dezember hält den Vermögensstand des
 * Jahres fest, B05 im Januar meldet „Jahresabschluss bereit“. Mit Bestand hält die Meldung „Weiter“ an (Phase B, AK-O09-1),
 * ohne Bestand ist es eine Information (erstes Jahr ohne Objekt: kurze Sequenz ohne Pflichten). Die Pflichten (Abrechnungen,
 * Steuererklärung) liegen in ihren Engines; hier liegen nur Stand und Debrief.
 */
import type { Draft } from 'immer';
import { cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon, monthIndex } from '../kern/kalender.ts';
import { objektDetail, objektIds } from '../projektion/objektDetail.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { entscheidung, info } from '../vermietung/meldung.ts';
import type { Welt } from '../welt/typen.ts';
import type { Engine, SchrittKontext } from './engine.ts';
import type { JahresabschlussZustand, Schnappschuss } from './jahresabschlussTypen.ts';

/** Vermögensstand zum Zeitpunkt des Zustands: ohne Welt zählt der Kaufpreis als Marktwert. */
export function schnappschuss(s: Spielstand, welt: Welt | null, monat: MonthIndex): Schnappschuss {
  let marktwert = 0;
  let restschuld = 0;
  const ids = objektIds(s);
  for (const id of ids) {
    if (welt) {
      const d = objektDetail(s, welt, id);
      marktwert += roundHalfAwayFromZero((d.marktwert.vonCent + d.marktwert.bisCent) / 2);
      restschuld += d.restschuldCent;
    } else {
      const o = s.objekte[id];
      marktwert += o?.kaufpreisCent ?? 0;
      for (const did of o?.darlehenIds ?? []) {
        if (Object.hasOwn(s.darlehen, did)) restschuld += s.darlehen[did]?.restschuldCent ?? 0;
      }
    }
  }
  // Kaufpreis im Dezember bezahlt, Nutzen-Lasten-Wechsel erst im Januar: Das Objekt ist im Übergang. Es zählt mit dem
  // Kaufpreis und seinen ausgezahlten Darlehen, sonst fehlte es im Vermögen und der Wasserfall ginge nicht auf.
  for (const dealId of Object.keys(s.deals).sort()) {
    const d = s.deals[dealId];
    if (d?.status !== 'BEURKUNDUNG' || d.unter !== 'BEZAHLT') continue;
    marktwert += d.einigungCent ?? 0;
    for (const l of Object.values(s.darlehen)) {
      if (l.dealId === dealId && l.status === 'AUSGEZAHLT') restschuld += l.restschuldCent;
    }
  }
  const giro = s.konten.giroCent;
  return {
    monat,
    vermoegenCent: cents(giro + marktwert - restschuld),
    giroCent: cents(giro),
    marktwertCent: cents(marktwert),
    restschuldCent: cents(restschuld),
    objekte: ids.length,
  };
}

export function jahresabschlussOrNull(
  s: Pick<Spielstand, 'jahresabschluss'>,
  jahr: number,
): JahresabschlussZustand | undefined {
  return Object.hasOwn(s.jahresabschluss, String(jahr)) ? s.jahresabschluss[String(jahr)] : undefined;
}

/** Abschlüsse, die bereit sind (Januar des Folgejahres erreicht), das neueste zuerst. */
export function bereiteAbschluesse(s: Spielstand): JahresabschlussZustand[] {
  return Object.keys(s.jahresabschluss)
    .map((k) => s.jahresabschluss[k] as JahresabschlussZustand)
    .filter((j) => j.bereitMonat <= s.uhr.monat)
    .sort((a, b) => b.jahr - a.jahr);
}

/**
 * Ein Jahr bekommt einen Abschluss, wenn du es ganz gespielt hast (Start spätestens im Januar) oder darin Bestand hattest. Das
 * angebrochene Startjahr ohne Objekt hält „Weiter“ nicht an: zwei Spielmonate haben nichts abzuschließen.
 */
export function hatAbschluss(s: Pick<Spielstand, 'meta' | 'objekte'>, jahr: number): boolean {
  return s.meta.startMonat <= monthIndex(jahr, 1) || Object.keys(s.objekte).length > 0;
}

/** Vorankündigung im November und Stand im Dezember. */
function abschlussA15(ctx: SchrittKontext): void {
  const { s, monat, welt } = ctx;
  const jahr = jahrVon(monat);
  if (!hatAbschluss(s, jahr)) return;
  if (monatVon(monat) === 11) {
    ctx.melde(info('JAHRESABSCHLUSS_VORAUS', monat, String(jahr), { jahr, bereit: monthIndex(jahr + 1, 1) }));
  }
  if (monatVon(monat) === 12 && !Object.hasOwn(s.jahresabschluss, String(jahr))) {
    const z: JahresabschlussZustand = {
      jahr,
      bereitMonat: monthIndex(jahr + 1, 1),
      schnappschuss: schnappschuss(s, welt, monat),
      debrief: 'OFFEN',
      karte: 0,
    };
    ctx.aendere((d: Draft<Spielstand>) => {
      d.jahresabschluss[String(jahr)] = z as Draft<JahresabschlussZustand>;
    });
  }
}

/** Januar: „Jahresabschluss bereit“. Mit Bestand hält die Meldung „Weiter“ an. */
function abschlussB05(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  if (monatVon(monat) !== 1) return;
  const jahr = jahrVon(monat) - 1;
  const z = jahresabschlussOrNull(s, jahr);
  if (!z) return;
  const params = { jahr, objekte: z.schnappschuss.objekte, vermoegenCent: z.schnappschuss.vermoegenCent };
  ctx.melde(
    z.schnappschuss.objekte > 0
      ? {
          ...entscheidung('JAHRESABSCHLUSS_BEREIT', monat, String(jahr), params, ['verstanden']),
          stoppt: true,
        }
      : info('JAHRESABSCHLUSS_BEREIT', monat, String(jahr), params),
  );
}

export const jahresabschlussEngine: Engine = {
  id: 'jahresabschluss',
  schritte: [
    { id: 'A15', lauf: abschlussA15 },
    { id: 'B05', lauf: abschlussB05 },
  ],
};
