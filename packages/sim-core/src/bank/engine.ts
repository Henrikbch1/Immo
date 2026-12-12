/**
 * Bank-Engine (02 §2.6, §1.5 A05 und A07). Schritt A07 entscheidet fällige Kreditanträge mit `pruefe` (nie mit Zufall,
 * INV-10; nur die Bearbeitungsdauer zieht aus dem Strom `BANK`), meldet die Antwort im Folgemonat, lässt
 * abgelaufene Angebote verfallen und löscht Zusagen zu beendeten Käufen. Schritt A05 zahlt das Darlehen im Monat der
 * Kaufpreisfälligkeit aus und bucht ab dem Folgemonat Zins und Tilgung. Nur diese Engine bucht Darlehensarten (INV-05).
 * A05 läuft vor A07 des Kaufprozesses: erst Auszahlung, dann Kaufpreis im selben Monat.
 */
import type { Draft } from 'immer';
import { leeresWissen } from '../akquise/aufdeckung.ts';
import { istEnde } from '../akquise/deal.ts';
import type { AngebotsWissen, Deal, Merkmal, Wissensstand } from '../akquise/typen.ts';
import { monatszins } from '../kalkulation/darlehen.ts';
import { bp, cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import type { Engine } from '../zeit/engine.ts';
import { standardfolge } from './anschluss.ts';
import { abloesung, neueKondition } from './anschlussAnwenden.ts';
import { antragNachrichtId } from './antrag.ts';
import { pruefe } from './pruefe.ts';
import type { Darlehen, Entscheidung, Kreditantrag } from './typen.ts';

function codes(e: Entscheidung): string {
  return 'gruende' in e ? e.gruende.map((g) => g.code).join(',') : '';
}

/**
 * Nachricht zur Antwort der Bank. „Weiter“ hält nur an, wenn du etwas tun musst (02 §1.5): bei einem Angebot, solange
 * der Kauf noch kein angenommenes Darlehen hat, und bei einer Rückfrage. Eine Absage ist ein Hinweis zum Lesen.
 */
function antwortNachricht(
  k: Kreditantrag,
  e: Entscheidung,
  monat: Nachricht['monat'],
  darlehenAngenommen: boolean,
): Nachricht {
  const basis = { antragId: k.id, dealId: k.dealId, bankId: k.bankId, typ: e.typ };
  const rueck = e.typ === 'RUECKFRAGE';
  const angebot = e.typ === 'ZUSAGE' || e.typ === 'GEGENANGEBOT';
  const params: Nachricht['params'] = { ...basis, gruende: codes(e) };
  if (e.typ === 'ZUSAGE') {
    Object.assign(params, {
      darlehenCent: e.darlehenCent,
      sollzinsBp: e.sollzinsBp,
      rateCent: e.rateCent,
      gueltigBis: e.gueltigBis,
    });
  } else if (e.typ === 'GEGENANGEBOT') {
    Object.assign(params, {
      maxDarlehenCent: e.maxDarlehenCent,
      zusaetzlichesEkCent: e.zusaetzlichesEkCent,
      sollzinsBp: e.sollzinsBp,
      rateCent: e.rateCent,
      gueltigBis: e.gueltigBis,
    });
  } else if (rueck) {
    params.fehlend = e.fehlend.join(',');
  }
  return {
    id: antragNachrichtId(k.id, k.gestellt === monat ? 0 : monat),
    code: rueck ? 'BANK_RUECKFRAGE' : 'BANK_ANTWORT',
    monat,
    params,
    gelesen: false,
    stoppt: rueck || (angebot && !darlehenAngenommen),
    status: 'OFFEN',
    optionen: angebot ? ['annehmen', 'ablehnen'] : ['ok'],
    ...(angebot ? { frist: e.gueltigBis } : {}),
  };
}

/** Besser als ein Bankwert ist nur Amtliches oder ein exakt Geprüftes; alles andere ersetzt die Bank (INV-32: Wissen sinkt nie). */
function ersetzbar(alt: Wissensstand | undefined): boolean {
  return !alt || alt.stufe === 'UNBEKANNT' || alt.stufe === 'ANGABE' || alt.stufe === 'SCHAETZUNG';
}

/** Die Antwort der Bank deckt Beleihungswert und (mit Mietvertrag) die Ist-Miete laut Nachweis auf. Wirkt nur auf `wissen`. */
function bankWissen(
  w: AngebotsWissen | undefined,
  k: Kreditantrag,
  beleihungswertCent: number,
  monat: MonthIndex,
): AngebotsWissen {
  const basis = w ?? leeresWissen();
  const neu: Partial<Record<Merkmal, Wissensstand>> = {};
  const setze = (m: Merkmal, wert: number) => {
    if (ersetzbar(basis.merkmale[m]))
      neu[m] = { stufe: 'GEPRUEFT', wert, genauigkeitBp: bp(0), quelle: 'BANK', monat };
  };
  setze('BELEIHUNGSWERT', beleihungswertCent);
  if (k.eingabe.unterlagen.includes('MIETVERTRAG')) setze('IST_MIETE', k.eingabe.objekt.nkmIstMonatCent);
  return { ...basis, merkmale: { ...basis.merkmale, ...neu } };
}

/**
 * Für den Kauf braucht es keine Bankantwort mehr: Der Kauf ist beendet, oder der Kaufpreis war schon fällig (die
 * Auszahlung eines Darlehens kommt nur im Monat der Fälligkeit). Offene Anträge verfallen dann, statt „Weiter“ zu blockieren.
 */
export function finanzierungVorbei(deal: Deal, monat: MonthIndex): boolean {
  if (istEnde(deal.status) || deal.unter === 'BEZAHLT') return true;
  const faellig = deal.termine.kaufpreisFaellig;
  return faellig !== undefined && faellig <= monat;
}

function offeneAntwortIds(s: { posteingang: Record<string, Nachricht> }, antragId: string): string[] {
  return Object.keys(s.posteingang)
    .sort()
    .filter(
      (id) =>
        (id.startsWith(`BANK_ANTWORT-${antragId}-`) || id.startsWith(`BANK_RUECKFRAGE-${antragId}-`)) &&
        (s.posteingang[id] as Nachricht).status === 'OFFEN',
    );
}

/**
 * Ein Angebot hält „Weiter“ nur an, wenn du dich jetzt entscheiden musst: Der Kauf hat noch kein angenommenes Darlehen,
 * und entweder prüft keine andere Bank mehr (dann kannst du vergleichen) oder das Angebot gilt nur noch diesen Monat.
 * Solange andere Banken noch prüfen, kannst du auf deren Antwort warten.
 */
function angebotStoppt(
  n: Nachricht,
  antraege: Record<string, Kreditantrag>,
  s: { deals: Record<string, Deal> },
  naechster: MonthIndex,
): boolean {
  const antragId = String(n.params.antragId ?? '');
  const k = antraege[antragId];
  if (k?.status !== 'BEANTWORTET') return false;
  if (s.deals[k.dealId]?.darlehenId !== undefined) return false;
  const e = k.entscheidung;
  if (e?.typ !== 'ZUSAGE' && e?.typ !== 'GEGENANGEBOT') return false;
  if (e.gueltigBis <= naechster) return true;
  return !Object.values(antraege).some((x) => x.dealId === k.dealId && x.status === 'LAEUFT');
}

export const bankEngine: Engine = {
  id: 'bank',
  schritte: [
    {
      id: 'A05',
      lauf: ({ s, monat, buche, aendere }) => {
        const geaendert: Darlehen[] = [];
        for (const id of Object.keys(s.darlehen).sort()) {
          const d = s.darlehen[id] as Darlehen;
          const deal = s.deals[d.dealId];
          if (d.status === 'ZUGESAGT') {
            if (!deal || deal.termine.kaufpreisFaellig !== monat) continue;
            buche({
              art: 'DARLEHEN_AUSZAHLUNG',
              betragCent: d.ursprungCent,
              darlehenId: d.id,
              dealId: d.dealId,
            });
            const jahre = Math.round((d.bindungEnde - monat) / 12);
            geaendert.push({
              ...d,
              status: 'AUSGEZAHLT',
              auszahlung: monat,
              restschuldCent: d.ursprungCent,
              bindungEnde: plusMonate(monat, Math.max(1, jahre) * 12),
            });
          } else if (d.restschuldCent > 0 && d.auszahlung !== undefined && monat > d.auszahlung) {
            const zins = monatszins(d.restschuldCent, bp(d.sollzinsBp));
            if (d.stundungBis !== undefined && monat <= d.stundungBis) {
              // Stundung (Z17): keine Rate, die Zinsen werden auf die Restschuld geschlagen.
              geaendert.push({ ...d, restschuldCent: cents(d.restschuldCent + zins) });
              continue;
            }
            const tilgung = cents(Math.min(Math.max(d.rateCent - zins, 0), d.restschuldCent));
            if (zins > 0)
              buche({ art: 'ZINS_DARLEHEN', betragCent: -zins, darlehenId: d.id, dealId: d.dealId });
            if (tilgung > 0)
              buche({ art: 'TILGUNG', betragCent: -tilgung, darlehenId: d.id, dealId: d.dealId });
            geaendert.push({ ...d, restschuldCent: cents(d.restschuldCent - tilgung) });
          }
        }
        if (geaendert.length === 0) return;
        aendere((e) => {
          for (const d of geaendert) e.darlehen[d.id] = d as Draft<Darlehen>;
        });
      },
    },
    {
      id: 'A07',
      lauf: ({ s, monat, melde, aendere }) => {
        const naechster = plusMonate(monat, 1);
        const antraege: Kreditantrag[] = [];
        const geloescht: string[] = [];
        const wissen: Record<string, AngebotsWissen> = {};
        const neueNachrichten: Nachricht[] = [];
        /** Nachrichten-IDs, die in diesem Schritt verfallen (Angebot abgelaufen oder Kauf ohne Bedarf). */
        const verfallen = new Set<string>();
        for (const id of Object.keys(s.bank.antraege).sort()) {
          const k = s.bank.antraege[id] as Kreditantrag;
          const deal = s.deals[k.dealId] as Deal;
          if ((k.status === 'LAEUFT' || k.status === 'BEANTWORTET') && finanzierungVorbei(deal, monat)) {
            antraege.push({ ...k, status: 'ABGELAUFEN' });
            for (const nid of offeneAntwortIds(s, k.id)) verfallen.add(nid);
            continue;
          }
          if (k.status === 'LAEUFT' && k.antwortMonat <= naechster) {
            const bank = s.bank.banken[k.bankId];
            if (!bank) continue;
            const bauzins = bp(k.basiszinsBp - pw(`bank.basiszins.aufschlag.${k.eingabe.zinsbindungJahre}`));
            const { entscheidung, rechnung } = pruefe(k.eingabe, bank, { bauzins10Bp: bauzins }, naechster);
            if (entscheidung.typ !== 'RUECKFRAGE') {
              wissen[deal.angebotId] = bankWissen(
                wissen[deal.angebotId] ?? s.wissen[deal.angebotId],
                k,
                rechnung.beleihungswert.wert,
                naechster,
              );
            }
            antraege.push({ ...k, entscheidung, status: 'BEANTWORTET' });
            neueNachrichten.push(antwortNachricht(k, entscheidung, naechster, deal.darlehenId !== undefined));
            continue;
          }
          const e = k.entscheidung;
          if (
            k.status === 'BEANTWORTET' &&
            (e?.typ === 'ZUSAGE' || e?.typ === 'GEGENANGEBOT') &&
            e.gueltigBis < naechster
          ) {
            antraege.push({ ...k, status: 'ABGELAUFEN' });
            for (const nid of offeneAntwortIds(s, k.id)) verfallen.add(nid);
            melde({
              id: `ZUSAGE_LAEUFT_AB-${k.id}`,
              code: 'ZUSAGE_LAEUFT_AB',
              monat: naechster,
              params: { antragId: k.id, dealId: k.dealId, bankId: k.bankId },
              gelesen: false,
              stoppt: false,
              status: 'INFO',
            });
          }
        }
        // Stand der Anträge nach diesem Schritt: Grundlage für die Frage, ob ein Angebot „Weiter“ anhält.
        const nachher: Record<string, Kreditantrag> = { ...s.bank.antraege };
        for (const k of antraege) nachher[k.id] = k;
        for (const nid of [...verfallen].sort()) {
          const n = s.posteingang[nid] as Nachricht;
          melde({ ...n, status: 'VERFALLEN', stoppt: false });
        }
        const offen: Nachricht[] = [
          ...neueNachrichten,
          ...Object.keys(s.posteingang)
            .sort()
            .filter((nid) => nid.startsWith('BANK_ANTWORT-') && !verfallen.has(nid))
            .map((nid) => s.posteingang[nid] as Nachricht)
            .filter((n) => n.status === 'OFFEN' && !neueNachrichten.some((x) => x.id === n.id)),
        ];
        for (const n of offen) {
          const stoppt =
            n.code === 'BANK_ANTWORT' && n.optionen?.includes('annehmen')
              ? angebotStoppt(n, nachher, s, naechster)
              : n.stoppt;
          if (neueNachrichten.includes(n) || stoppt !== n.stoppt) melde({ ...n, stoppt });
        }
        for (const id of Object.keys(s.darlehen).sort()) {
          const d = s.darlehen[id] as Darlehen;
          if (d.status === 'ZUGESAGT' && istEnde((s.deals[d.dealId] as Deal).status)) geloescht.push(id);
        }
        if (antraege.length === 0 && geloescht.length === 0) return;
        aendere((e) => {
          for (const [id, w] of Object.entries(wissen)) e.wissen[id] = w as Draft<AngebotsWissen>;
          for (const k of antraege) e.bank.antraege[k.id] = k as Draft<Kreditantrag>;
          for (const id of geloescht) {
            delete e.darlehen[id];
            const deal = Object.values(e.deals).find((x) => x.darlehenId === id);
            if (deal) delete deal.darlehenId;
          }
        });
      },
    },
    {
      // B05 Stichtag des Sondertilgungsrechts: am Jahrestag der Auszahlung beginnt das Darlehensjahr neu (INV-13).
      id: 'B05',
      lauf: ({ s, monat, aendere }) => {
        const ids = Object.keys(s.darlehen)
          .sort()
          .filter((id) => {
            const d = s.darlehen[id] as Darlehen;
            return (
              d.status === 'AUSGEZAHLT' &&
              (d.stGenutztCent ?? 0) > 0 &&
              d.auszahlung !== undefined &&
              monat > d.auszahlung &&
              (monat - d.auszahlung) % 12 === 0
            );
          });
        if (ids.length === 0) return;
        aendere((e) => {
          for (const id of ids) delete (e.darlehen[id] as Draft<Darlehen>).stGenutztCent;
        });
      },
    },
    {
      // B06 Bindungsenden: Stopp-Regeln 12, 6 und 3 Monate vorher, im Monat des Endes greift die Wahl oder die Standardfolge.
      id: 'B06',
      lauf: ({ s, monat, welt, melde, buche, aendere }) => {
        const neu: Darlehen[] = [];
        for (const id of Object.keys(s.darlehen).sort()) {
          const d = s.darlehen[id] as Darlehen;
          if (d.status !== 'AUSGEZAHLT' || d.variabel) continue;
          const rest = d.bindungEnde - monat;
          if (rest > 0) {
            if (d.anschluss) continue;
            const stufen = [1, 2, 3] as const;
            const stufe = stufen.find((k) => pw(`bank.anschluss.fenster.${k}`) === rest);
            if (stufe === undefined) continue;
            const std = standardfolge({ ...s, uhr: { ...s.uhr, monat } }, id, welt);
            melde({
              id: `ANSCHLUSS_FENSTER-${id}-${stufe}`,
              code: 'ANSCHLUSS_FENSTER',
              monat,
              params: {
                darlehenId: id,
                stufe,
                monateBisEnde: rest,
                bindungEnde: d.bindungEnde,
                restschuldCent: d.restschuldCent,
                standardZinsBp: std?.zinsBp ?? 0,
                standardRateCent: std?.rateNeuCent ?? 0,
                rateAltCent: d.rateCent,
              },
              gelesen: false,
              stoppt: true,
              frist: d.bindungEnde,
              status: 'OFFEN',
              optionen: ['ok'],
            });
            continue;
          }
          // Bindungsende erreicht: gewählte Option oder Standardfolge. Ältere Fenster-Nachrichten verfallen.
          for (const k of [1, 2, 3]) {
            const n = s.posteingang[`ANSCHLUSS_FENSTER-${id}-${k}`];
            if (n?.status === 'OFFEN') melde({ ...n, status: 'VERFALLEN', stoppt: false });
          }
          const std = standardfolge({ ...s, uhr: { ...s.uhr, monat } }, id, welt);
          const w = d.anschluss;
          let wirkung =
            w?.option === 'ABLOESUNG'
              ? abloesung(d, s.konten.giroCent, monat)
              : w
                ? neueKondition(d, monat, w)
                : null;
          const standard = wirkung === null;
          // Ablösung gewählt, aber der Giro reicht im Stichtag nicht: die Standardfolge greift, die Nachricht sagt warum.
          const abloesungGescheitert = standard && w?.option === 'ABLOESUNG';
          if (!wirkung && std) {
            wirkung = neueKondition(d, monat, {
              option: 'VARIABEL',
              bankId: std.bankId,
              zinsBp: std.zinsBp,
              bindungJahre: 0,
            });
          }
          if (!wirkung) continue;
          for (const b of wirkung.buchungen) buche(b);
          neu.push(wirkung.darlehen);
          melde({
            id: `ANSCHLUSS_WIRKT-${id}-${monat}`,
            code: standard ? 'ANSCHLUSS_STANDARDFOLGE' : 'ANSCHLUSS_WIRKT',
            monat,
            params: {
              darlehenId: id,
              option: standard ? 'VARIABEL' : (w?.option ?? 'VARIABEL'),
              bankId: wirkung.darlehen.bankId,
              zinsBp: wirkung.darlehen.sollzinsBp,
              rateAltCent: d.rateCent,
              rateNeuCent: wirkung.darlehen.rateCent,
              ...(abloesungGescheitert ? { abloesungGescheitert: 1 } : {}),
            },
            gelesen: false,
            stoppt: false,
            status: 'INFO',
          });
        }
        if (neu.length === 0) return;
        aendere((e) => {
          for (const d of neu) e.darlehen[d.id] = d as Draft<Darlehen>;
        });
      },
    },
  ],
  invarianten: [
    {
      id: 'darlehen-konsistent',
      pruefe: (s) => {
        for (const d of Object.values(s.darlehen) as Darlehen[]) {
          if (!Object.hasOwn(s.deals, d.dealId)) return `${d.id}: Darlehen ohne Kauf`;
          // Eine Stundung (Z17) schlägt die Zinsen auf die Restschuld: sie darf dann den Ursprungsbetrag übersteigen.
          const obergrenze = d.stundungBis === undefined ? d.ursprungCent : d.ursprungCent * 2;
          if (d.restschuldCent < 0 || d.restschuldCent > obergrenze)
            return `${d.id}: Restschuld ${d.restschuldCent} außerhalb von 0 bis ${d.ursprungCent}`;
          if (d.status === 'AUSGEZAHLT' && d.auszahlung === undefined)
            return `${d.id}: ausgezahlt ohne Monat`;
        }
        return null;
      },
    },
    {
      id: 'antrag-zu-kauf-und-bank',
      pruefe: (s) => {
        for (const k of Object.values(s.bank.antraege)) {
          if (!Object.hasOwn(s.deals, k.dealId)) return `${k.id}: Antrag ohne Kauf`;
          if (!Object.hasOwn(s.bank.banken, k.bankId)) return `${k.id}: Antrag ohne Bank`;
        }
        return null;
      },
    },
  ],
};
