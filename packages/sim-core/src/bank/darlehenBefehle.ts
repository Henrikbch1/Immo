/**
 * Befehle am laufenden Darlehen (Z15): `sondertilgungVormerken` (Jahresrecht, darüber mit Vorfälligkeitsentschädigung) und
 * `anschlussWaehlen` (Prolongation, Umschuldung, Forward oder Ablösung). Validierung und Anwendung stehen hier, Entscheidung und
 * Zahlen in `sondertilgung.ts` und `anschluss.ts` (INV-10: die Oberfläche ruft dieselben Funktionen für die Vorschau).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { anschlussWahlFuer } from './anschluss.ts';
import { abloesung, neueKondition } from './anschlussAnwenden.ts';
import { kostenlosAb, sondertilgungMoeglich } from './sondertilgung.ts';
import type { Darlehen } from './typen.ts';
import { wiederanlageZins } from './vfe.ts';

export const DARLEHEN_BEFEHLE = ['sondertilgungVormerken', 'anschlussWaehlen'] as const;
export type DarlehenBefehlTyp = (typeof DARLEHEN_BEFEHLE)[number];
export type DarlehenBefehl = Extract<Befehl, { typ: DarlehenBefehlTyp }>;

const BINDUNGEN = [5, 10, 15, 20];

function darlehenZu(s: Spielstand, id: string): Darlehen | undefined {
  return Object.hasOwn(s.darlehen, id) ? s.darlehen[id] : undefined;
}

export function sondertilgungPruefung(s: Spielstand, d: Darlehen, betragCent: number) {
  return sondertilgungMoeglich(d, cents(betragCent), s.uhr.monat, wiederanlageZins(aktuellerBauzins(s)));
}

export function darlehenFehler(s: Spielstand, b: DarlehenBefehl, welt: Welt | null): Fehler | null {
  const d = darlehenZu(s, b.darlehenId);
  if (!d) return { code: 'DARLEHEN_UNBEKANNT', params: { darlehenId: b.darlehenId } };
  if (b.typ === 'sondertilgungVormerken') {
    const r = sondertilgungPruefung(s, d, b.betragCent);
    if (!r.ok) return { code: r.code, params: { darlehenId: d.id, freiCent: r.frei } };
    const gesamt = b.betragCent + r.vfe.betragCent;
    if (s.konten.giroCent < gesamt)
      return { code: 'GELD_FEHLT', params: { fehltCent: gesamt - s.konten.giroCent } };
    return null;
  }
  if (d.status !== 'AUSGEZAHLT')
    return { code: 'DARLEHEN_STATUS', params: { darlehenId: d.id, status: d.status } };
  if (d.anschluss) return { code: 'ANSCHLUSS_GEWAEHLT', params: { darlehenId: d.id } };
  if (b.bindungJahre !== undefined && !BINDUNGEN.includes(b.bindungJahre))
    return { code: 'WUNSCH_UNGUELTIG', params: {} };
  const w = anschlussWahlFuer(s, d.id, b.option, b.bindungJahre, welt);
  if ('fehler' in w) return { code: 'ANSCHLUSS_GESPERRT', params: { darlehenId: d.id, grund: w.fehler } };
  return null;
}

/** Offene Anschluss-Nachrichten eines Darlehens als entschieden markieren (halten „Weiter“ nicht mehr an). */
function nachrichtenSchliessen(s: Spielstand, darlehenId: string, gewaehlt: string): Spielstand {
  let post = s.posteingang;
  for (const id of Object.keys(s.posteingang).sort()) {
    const n = s.posteingang[id] as Nachricht;
    if (n.code === 'ANSCHLUSS_FENSTER' && n.params.darlehenId === darlehenId && n.status === 'OFFEN') {
      if (post === s.posteingang) post = { ...post };
      post[id] = { ...n, gelesen: true, stoppt: false, status: 'ENTSCHIEDEN', gewaehlt };
    }
  }
  return post === s.posteingang ? s : { ...s, posteingang: post };
}

export function wendeDarlehenBefehlAn(s: Spielstand, b: DarlehenBefehl, welt: Welt | null): Spielstand {
  const d = darlehenZu(s, b.darlehenId) as Darlehen;
  const monat = s.uhr.monat;
  if (b.typ === 'sondertilgungVormerken') {
    const r = sondertilgungPruefung(s, d, b.betragCent);
    if (!r.ok) throw new RangeError(`Sondertilgung nicht möglich: ${r.code}`);
    const ursache = { typ: 'BEFEHL', id: b.id } as const;
    const bezug = { darlehenId: d.id, dealId: d.dealId, objektId: d.objektId, ursache };
    let x = bucheSofort(s, { art: 'TILGUNG', betragCent: -b.betragCent, ...bezug });
    if (r.vfe.betragCent > 0)
      x = bucheSofort(x, { art: 'ZINS_DARLEHEN', betragCent: -r.vfe.betragCent, ...bezug });
    const rest = cents(d.restschuldCent - b.betragCent);
    const nutzt = monat < kostenlosAb(d);
    const neu: Darlehen = {
      ...d,
      restschuldCent: rest,
      ...(nutzt ? { stGenutztCent: cents((d.stGenutztCent ?? 0) + r.freiCent) } : {}),
      ...(rest === 0 ? { status: 'ABGELOEST' as const } : {}),
    };
    return { ...x, darlehen: { ...x.darlehen, [d.id]: neu } };
  }
  const w = anschlussWahlFuer(s, d.id, b.option, b.bindungJahre, welt);
  if ('fehler' in w) throw new RangeError(`Anschluss nicht möglich: ${w.fehler}`);
  let x = nachrichtenSchliessen(s, d.id, b.option);
  // Nach dem Bindungsende (variable Kondition) wirkt die Wahl sofort, sonst ab dem Bindungsende.
  if (d.bindungEnde > monat) {
    return { ...x, darlehen: { ...x.darlehen, [d.id]: { ...d, anschluss: w.wahl } } };
  }
  const wirkung =
    b.option === 'ABLOESUNG' ? abloesung(d, s.konten.giroCent, monat) : neueKondition(d, monat, w.wahl);
  if (!wirkung) throw new RangeError('Ablösung ohne Liquidität');
  for (const buchung of wirkung.buchungen) x = bucheSofort(x, buchung);
  return { ...x, darlehen: { ...x.darlehen, [d.id]: wirkung.darlehen } };
}
