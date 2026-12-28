/**
 * Eigentümerversammlung (02 §2.10, Z10, A09): einmal im Jahr im Quartal der WEG. Einen Monat vorher (`weg.beschluss.ankuendigung`)
 * schlägt die Gemeinschaft mit Wahrscheinlichkeit `weg.sonderumlage.rate` eine Sonderumlage vor; die Einladung ist eine
 * stoppende Entscheidung mit Folgenvorschau. Auf der Versammlung stimmen die Miteigentümer nach Profil und Rücklage ab
 * (Strom `WEG`, Schlüssel WEG, Monat, Beschluss). Das Ergebnis entsteht erst dort und bleibt bis dahin verdeckt (INV-09).
 * Ohne Stimme des Spielers gilt die Standardfolge: keine Stimme. Angenommene Sonderumlagen werden `weg.sonderumlage.faelligkeit`
 * Monate später gebucht (`SONDERUMLAGE`, nie umlagefähig, INV-36 gilt nicht: der Eigentümer trägt sie).
 */
import type { Draft } from 'immer';
import { ersetze } from '../gebaeude/bauteile.ts';
import { faelligeGeKostenGesamtCent, gebaeudeOrNull } from '../gebaeude/select.ts';
import type { BauteilTyp, Gebaeude } from '../gebaeude/typen.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { entscheidung, info } from '../vermietung/meldung.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import type { SchrittKontext } from '../zeit/engine.ts';
import { ruecklageZufuehrungMonat, stimmGewichtBp } from './hausgeld.ts';
import type { Beschluss, NpcProfil, Stimme, Weg } from './typen.ts';

const EINS = 10_000;

/** Monat der Versammlung im Jahr: die Mitte des Quartals (Februar, Mai, August, November). */
export function versammlungsMonat(weg: Pick<Weg, 'versammlungQuartal'>, jahr: number): MonthIndex {
  return monthIndex(jahr, weg.versammlungQuartal * 3 - 1);
}

/** Nächste Versammlung ab `monat`; solange ein Antrag zur Abstimmung offen ist, dessen Termin. */
export function naechsterVersammlungsMonat(weg: Weg, monat: MonthIndex): MonthIndex {
  const offen = weg.beschluesse.filter((b) => b.ergebnis === undefined && b.versammlung >= monat);
  if (offen.length > 0) return Math.min(...offen.map((b) => b.versammlung)) as MonthIndex;
  const j = jahrVon(monat);
  const dieses = versammlungsMonat(weg, j);
  return dieses >= monat ? dieses : versammlungsMonat(weg, j + 1);
}

export function beschlussId(jahr: number): string {
  return `B-${jahr}`;
}

/** Die Beschlussnummer gilt nur innerhalb einer Gemeinschaft; Nachrichten brauchen beide, sonst überschreiben sie sich. */
function meldungsSchluessel(weg: Weg, b: Beschluss): string {
  return `${weg.id}-${b.id}`;
}

/** Anteil des Spielers an der Sonderumlage: Gesamtbetrag mal Miteigentumsanteil. */
export function spielerAnteilCent(weg: Weg, betragGesamtCent: number) {
  const e = weg.einheiten.find((x) => x.eigentuemer === 'SPIELER');
  return cents(roundHalfAwayFromZero((betragGesamtCent * (e?.meaBp ?? 0)) / EINS));
}

/** Folgen der Zustimmung, ohne Ergebnis (INV-08, INV-09): Anteil, Fälligkeit, Rücklage danach. Reiner Selektor. */
export function sonderumlageVorschau(weg: Weg, b: Beschluss) {
  return {
    anteilCent: spielerAnteilCent(weg, b.betragGesamtCent),
    faelligMonat: b.faelligMonat,
    ruecklageNachCent: cents(weg.ruecklageCent + b.betragGesamtCent),
    gewichtBp: stimmGewichtBp(weg, 'SPIELER'),
  };
}

function zustimmungWahrscheinlichkeit(weg: Weg, profil: NpcProfil): Bp {
  const basis = pw(`weg.npc.zustimmung.${profil}`);
  const einfluss = pw('weg.npc.zustimmung.finanzlage');
  const verhaeltnis = weg.ruecklageSollCent > 0 ? (weg.ruecklageCent * EINS) / weg.ruecklageSollCent : EINS;
  const adj =
    verhaeltnis < pw('weg.npc.zustimmung.ruecklageKnapp') ? einfluss : verhaeltnis >= EINS ? -einfluss : 0;
  return bp(Math.max(0, Math.min(EINS, basis + adj)));
}

/** Ergebnis der Abstimmung: Gewichte der abgegebenen Stimmen (Enthaltung und keine Stimme zählen nicht). */
export function stimmenAuszaehlen(
  weg: Weg,
  b: Beschluss,
  rng: SchrittKontext['rng'],
  monat: MonthIndex,
): { ergebnis: 'ANGENOMMEN' | 'ABGELEHNT'; zustimmungBp: Bp } {
  let ja = 0;
  let nein = 0;
  for (const e of weg.einheiten) {
    const gewicht = stimmGewichtBp(weg, e.eigentuemer);
    let stimme: Stimme;
    if (e.eigentuemer === 'SPIELER') stimme = b.spielerStimme ?? 'ENTHALTEN';
    else {
      const p = zustimmungWahrscheinlichkeit(weg, weg.npcProfile[e.eigentuemer] ?? 'NEUTRAL');
      const wurf = rng('WEG', weg.id, monat, b.id, e.eigentuemer).ganz(0, EINS - 1, 0);
      stimme = wurf < p ? 'ZUSTIMMEN' : 'ABLEHNEN';
    }
    if (stimme === 'ZUSTIMMEN') ja += gewicht;
    else if (stimme === 'ABLEHNEN') nein += gewicht;
  }
  const abgegeben = ja + nein;
  const zustimmungBp = bp(abgegeben === 0 ? 0 : roundHalfAwayFromZero((ja * EINS) / abgegeben));
  return {
    ergebnis: abgegeben > 0 && zustimmungBp > pw('weg.beschluss.quorum') ? 'ANGENOMMEN' : 'ABGELEHNT',
    zustimmungBp,
  };
}

function bezug(objektId: string) {
  return { objektId, einheitId: einheitIdFuer(objektId), ursache: { typ: 'SCHRITT', id: 'A09' } as const };
}

export function versammlungA09(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const geaendert: Weg[] = [];
  const erneuert: Array<{ objektId: string; bauteil: BauteilTyp }> = [];
  for (const id of Object.keys(s.weg).sort()) {
    const weg = s.weg[id] as Weg;
    let w = weg;
    let veraendert = false;
    // 0. Fälliges Gemeinschaftseigentum bezahlt die Rücklage, wenn sie reicht (kein Beschluss über eine Sonderumlage nötig).
    const aus = ausRuecklageErneuern(s.gebaeude, w);
    if (aus) {
      w = { ...w, ruecklageCent: cents(w.ruecklageCent - aus.gesamtCent) };
      erneuert.push({ objektId: w.objektId, bauteil: aus.bauteil });
      veraendert = true;
    }
    // 1. Einladung mit Sonderumlage-Vorschlag, einen Monat vor der Versammlung.
    const vorlauf = pw('weg.beschluss.ankuendigung');
    const ziel = plusMonate(monat, vorlauf);
    if (
      ziel === versammlungsMonat(w, jahrVon(ziel)) &&
      !w.beschluesse.some((b) => b.id === beschlussId(jahrVon(ziel)))
    ) {
      const vorschlag = sonderumlageVorschlag(
        s.gebaeude,
        w,
        ctx.rng('WEG', w.id, monat, 'vorschlag').ganz(0, EINS - 1, 0),
      );
      if (vorschlag) {
        const b: Beschluss = {
          id: beschlussId(jahrVon(ziel)),
          art: 'SONDERUMLAGE',
          betragGesamtCent: vorschlag.betragCent,
          versammlung: ziel,
          faelligMonat: plusMonate(ziel, pw('weg.sonderumlage.faelligkeit')),
          ...(vorschlag.bauteil
            ? { bauteil: vorschlag.bauteil, massnahmeKostenGesamtCent: vorschlag.kostenGesamtCent }
            : {}),
        };
        w = { ...w, beschluesse: [...w.beschluesse, b] };
        veraendert = true;
        const v = sonderumlageVorschau(w, b);
        ctx.melde({
          ...entscheidung(
            'WEG_EINLADUNG',
            monat,
            meldungsSchluessel(w, b),
            {
              wegId: w.id,
              beschlussId: b.id,
              objektId: w.objektId,
              ...(b.bauteil ? { bauteil: b.bauteil } : {}),
              betragGesamtCent: b.betragGesamtCent,
              anteilCent: v.anteilCent,
              gewichtBp: v.gewichtBp,
              versammlung: b.versammlung,
              faelligMonat: b.faelligMonat,
              ruecklageCent: w.ruecklageCent,
              ruecklageNachCent: v.ruecklageNachCent,
            },
            ['zustimmen', 'ablehnen', 'enthalten'],
          ),
          stoppt: true,
          // Die Stimme zählt noch im Monat der Versammlung; danach verfällt die Einladung (B08).
          frist: plusMonate(b.versammlung, 1),
        });
      }
    }
    // 2. Versammlung: Abstimmung, das Ergebnis entsteht erst jetzt.
    // 3. Fälligkeit einer angenommenen Sonderumlage.
    const beschluesse: Beschluss[] = [];
    let ruecklage = w.ruecklageCent;
    for (const b of w.beschluesse) {
      let x = b;
      if (x.ergebnis === undefined && x.versammlung === monat) {
        const r = stimmenAuszaehlen(w, x, ctx.rng, monat);
        x = { ...x, ergebnis: r.ergebnis, zustimmungBp: r.zustimmungBp };
        veraendert = true;
        ctx.melde(
          info('WEG_BESCHLUSS', monat, meldungsSchluessel(w, x), {
            wegId: w.id,
            beschlussId: x.id,
            objektId: w.objektId,
            ergebnis: r.ergebnis,
            zustimmungBp: r.zustimmungBp,
            spielerStimme: x.spielerStimme ?? 'KEINE',
            betragGesamtCent: x.betragGesamtCent,
            anteilCent: spielerAnteilCent(w, x.betragGesamtCent),
            faelligMonat: x.faelligMonat,
          }),
        );
      }
      if (x.ergebnis === 'ANGENOMMEN' && !x.gebucht && x.faelligMonat === monat) {
        const anteil = spielerAnteilCent(w, x.betragGesamtCent);
        ctx.buche({ art: 'SONDERUMLAGE', betragCent: -anteil, ...bezug(w.objektId) });
        ctx.melde(
          info('SONDERUMLAGE_FAELLIG', monat, meldungsSchluessel(w, x), {
            wegId: w.id,
            beschlussId: x.id,
            betragCent: anteil,
          }),
        );
        ruecklage = cents(ruecklage + x.betragGesamtCent);
        if (x.bauteil) {
          // Die Gemeinschaft erneuert das Bauteil und zahlt es aus der Rücklage (Bauteilplan, 02 §2.11).
          ruecklage = cents(Math.max(0, ruecklage - (x.massnahmeKostenGesamtCent ?? 0)));
          erneuert.push({ objektId: w.objektId, bauteil: x.bauteil });
        }
        x = { ...x, gebucht: true };
        veraendert = true;
      }
      beschluesse.push(x);
    }
    w = { ...w, beschluesse, ruecklageCent: ruecklage };
    if (veraendert) geaendert.push(w);
  }
  if (geaendert.length === 0) return;
  ctx.aendere((d) => {
    for (const w of geaendert) d.weg[w.id] = w as Draft<Weg>;
    for (const e of erneuert) {
      const g = d.gebaeude[e.objektId] as Gebaeude | undefined;
      if (g)
        d.gebaeude[e.objektId] = {
          ...g,
          bauteile: g.bauteile.map((b) => (b.typ === e.bauteil ? ersetze(b, monat) : b)),
        } as Draft<Gebaeude>;
    }
  });
}

function spielerMea(weg: Weg): number {
  return weg.einheiten.find((x) => x.eigentuemer === 'SPIELER')?.meaBp ?? 0;
}

/** Fälliges Gemeinschaftseigentum, das die Rücklage allein bezahlen kann (Kosten für die ganze WEG). */
function ausRuecklageErneuern(
  gebaeude: Record<string, Gebaeude>,
  weg: Weg,
): { bauteil: BauteilTyp; gesamtCent: number } | null {
  const g = gebaeudeOrNull({ gebaeude }, weg.objektId);
  if (!g) return null;
  const f = faelligeGeKostenGesamtCent(g, spielerMea(weg), 0);
  if (!f || f.gesamtCent > weg.ruecklageCent) return null;
  // Eine beschlossene oder noch abzustimmende Sonderumlage für dasselbe Bauteil bezahlt es; sonst zahlt die Gemeinschaft doppelt.
  const offen = weg.beschluesse.some(
    (b) => b.bauteil === f.bauteil && !b.gebucht && b.ergebnis !== 'ABGELEHNT',
  );
  return offen ? null : f;
}

/**
 * Sonderumlage-Vorschlag der Gemeinschaft für die Versammlung. Mit Gebäude: fälliges Gemeinschaftseigentum im
 * Planungszeitraum, das die Rücklage nicht trägt (Fehlbetrag). Ohne Gebäude (reine WEG-Tests, Spielstände vor dem ersten
 * Monatsübergang): Platzhalter nach `weg.sonderumlage.rate` und `weg.sonderumlage.hoehe`.
 */
function sonderumlageVorschlag(
  gebaeude: Record<string, Gebaeude>,
  w: Weg,
  wurf: number,
): { betragCent: Cents; bauteil?: BauteilTyp; kostenGesamtCent?: Cents } | null {
  const g = gebaeudeOrNull({ gebaeude }, w.objektId);
  if (!g) {
    if (wurf >= pw('weg.sonderumlage.rate')) return null;
    return { betragCent: cents(ruecklageZufuehrungMonat(w) * 12 * pw('weg.sonderumlage.hoehe')) };
  }
  const f = faelligeGeKostenGesamtCent(g, spielerMea(w), pw('weg.sonderumlage.horizont'));
  if (!f || f.gesamtCent <= w.ruecklageCent) return null;
  return {
    betragCent: cents(f.gesamtCent - w.ruecklageCent),
    bauteil: f.bauteil,
    kostenGesamtCent: f.gesamtCent,
  };
}
