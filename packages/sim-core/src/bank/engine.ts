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
        for (const id of Object.keys(s.bank.antraege).sort()) {
          const k = s.bank.antraege[id] as Kreditantrag;
          const deal = s.deals[k.dealId] as Deal;
          if ((k.status === 'LAEUFT' || k.status === 'BEANTWORTET') && istEnde(deal.status)) {
            antraege.push({ ...k, status: 'ABGELAUFEN' });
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
            melde(antwortNachricht(k, entscheidung, naechster, deal.darlehenId !== undefined));
            continue;
          }
          const e = k.entscheidung;
          if (
            k.status === 'BEANTWORTET' &&
            (e?.typ === 'ZUSAGE' || e?.typ === 'GEGENANGEBOT') &&
            e.gueltigBis < naechster
          ) {
            antraege.push({ ...k, status: 'ABGELAUFEN' });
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
  ],
  invarianten: [
    {
      id: 'darlehen-konsistent',
      pruefe: (s) => {
        for (const d of Object.values(s.darlehen) as Darlehen[]) {
          if (!Object.hasOwn(s.deals, d.dealId)) return `${d.id}: Darlehen ohne Kauf`;
          if (d.restschuldCent < 0 || d.restschuldCent > d.ursprungCent)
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
