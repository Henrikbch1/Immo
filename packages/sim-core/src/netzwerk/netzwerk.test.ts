import { produce } from 'immer';
import { beforeAll, describe, expect, it } from 'vitest';
import { aktiveAngebotIds, maklerSatzKaeufer } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import { kreditrahmen } from '../bank/rahmen.ts';
import { befehl, validieren } from '../befehle/befehle.ts';
import { rueckgaengig } from '../befehle/undo.ts';
import { vorschau } from '../befehle/vorschau.ts';
import { OBJEKT_UNTERLAGEN, PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, reichesSpiel, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { entferneObjekt } from '../verkauf/vollzug.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import {
  monatsendeKontakt,
  nachlassBp,
  nachTreffen,
  startBeziehung,
  tippChanceBp,
  zaehleGeschaefte,
} from './logik.ts';
import { NETZWERK_PARAMETER } from './parameter.ts';
import { handwerkerNachlassBp, kontaktSicht } from './select.ts';
import { type Kontakt, teileKontaktId } from './typen.ts';

const WELT = weltMit(MPB_GILT);
const MAKLER = 'MAKLER-R01';
const HANDWERKER = 'HANDWERKER-R01';
let mitObjekt: Spielstand;
beforeAll(() => {
  // Das Gebäude entsteht im ersten Monat nach der Übergabe.
  mitObjekt = monatsSchritt(startMitObjekt(WELT), WELT);
});

const treffen = (s: Spielstand, kontaktId: string) => tue(s, WELT, { typ: 'netzwerkPflegen', kontaktId });

/** Kontakt mit fester Beziehung, damit Wirkungen ohne langen Vorlauf prüfbar sind. */
function mitKontakt(s: Spielstand, id: string, beziehung: number): Spielstand {
  const k: Kontakt = {
    beziehung,
    letzterKontakt: s.uhr.monat,
    letztesTreffen: s.uhr.monat,
    geschaefte: 1,
    gezaehlt: 0,
  };
  return { ...s, netzwerk: { kontakte: { ...s.netzwerk?.kontakte, [id]: k } } };
}

const marktangebote = (s: Spielstand) =>
  Object.fromEntries(Object.entries(s.angebote).filter(([, a]) => a.kontaktId === undefined));
const hinweise = (s: Spielstand) => Object.values(s.angebote).filter((a) => a.kontaktId !== undefined);

describe('Treffen (netzwerkPflegen)', () => {
  it('legt den Kontakt an, kostet Geld und Aktionspunkte und ist rückgängig zu machen', () => {
    const s = reichesSpiel(WELT);
    expect(s.netzwerk).toBeUndefined();
    const n = treffen(s, MAKLER);
    expect(n.netzwerk?.kontakte[MAKLER]?.beziehung).toBe(pw('player.netzwerk.start'));
    expect(s.konten.giroCent - n.konten.giroCent).toBe(pw('player.netzwerk.treffen.kostenCent'));
    expect(n.journal.at(-1)?.art).toBe('NETZWERK');
    expect(s.zeit.apFrei - n.zeit.apFrei).toBe(pw('player.ap.kosten.netzwerkPflegen'));
    expect(rueckgaengig(s, n, WELT)).toEqual(s);
  });

  it('frühestens nach der Pause wieder; unbekannte Kontakte und ein leeres Konto werden abgelehnt', () => {
    const s = treffen(reichesSpiel(WELT), MAKLER);
    const fehler = (x: Spielstand, kontaktId: string) =>
      validieren(x, befehl(x, { typ: 'netzwerkPflegen', kontaktId }), WELT)?.code;
    expect(fehler(s, MAKLER)).toBe('KONTAKT_PAUSE');
    expect(fehler(monate(s, WELT, pw('player.netzwerk.treffen.pause')), MAKLER)).toBeUndefined();
    for (const id of ['MAKLER-R99', 'BANKBERATER-B9', 'ANWALT-R01', 'MAKLER', '-R01', ''])
      expect(fehler(s, id), id).toBe('KONTAKT_UNBEKANNT');
    expect(fehler({ ...s, konten: { ...s.konten, giroCent: 0 } }, HANDWERKER)).toBe('GELD_FEHLT');
  });

  it('Treffen allein enden am Deckel, nach einem Geschäft am höheren; darüber sinkt nichts', () => {
    let b = startBeziehung('MAKLER', 0);
    for (let i = 0; i < 50; i++) b = nachTreffen(b, 0);
    expect(b).toBe(pw('player.netzwerk.deckel.ohneGeschaeft'));
    for (let i = 0; i < 50; i++) b = nachTreffen(b, 1);
    expect(b).toBe(pw('player.netzwerk.deckel.mitGeschaeft'));
    expect(nachTreffen(95, 1)).toBe(95);
    // Der Bankberater gibt ohne Darlehen nie Hinweise (01 §9: Off-Market über die Bank braucht eine Bankbeziehung).
    expect(pw('player.netzwerk.deckel.ohneGeschaeft')).toBeLessThan(
      pw('player.netzwerk.schwelle.BANKBERATER'),
    );
  });

  it('die Vorschau zeigt genau, was das Treffen bewirkt, und ändert nichts (INV-08)', () => {
    const s = reichesSpiel(WELT);
    const vorher = spielstandHash(s);
    const sicht = kontaktSicht(s, MAKLER);
    const v = vorschau(s, { typ: 'netzwerkPflegen', kontaktId: MAKLER }, WELT);
    expect(v.ok && !v.irreversibel).toBe(true);
    expect(v.nachher.liquiditaetCent - v.vorher.liquiditaetCent).toBe(
      -pw('player.netzwerk.treffen.kostenCent'),
    );
    expect(spielstandHash(s)).toBe(vorher);
    expect(kontaktSicht(treffen(s, MAKLER), MAKLER)?.beziehung).toBe(sicht?.treffen.beziehungNachher);
  });
});

describe('Geschäfte und Verfall', () => {
  it('ohne Kontakt lässt die Beziehung nach der Schonfrist langsam nach, nie unter 0', () => {
    let s = treffen(reichesSpiel(WELT), HANDWERKER);
    const start = pw('player.netzwerk.start');
    s = monate(s, WELT, pw('player.netzwerk.verfall.schonfrist'));
    expect(kontaktSicht(s, HANDWERKER)?.beziehung).toBe(start);
    s = monate(s, WELT, 3);
    expect(kontaktSicht(s, HANDWERKER)?.beziehung).toBe(start - 3 * pw('player.netzwerk.verfall.jeMonat'));
    s = monate(s, WELT, 24);
    expect(kontaktSicht(s, HANDWERKER)?.beziehung).toBe(0);
  });

  it('ein neues Geschäft zählt genau einmal und erhöht den Kontakt', () => {
    const k: Kontakt = {
      beziehung: 20,
      letzterKontakt: 330 as MonthIndex,
      letztesTreffen: 330 as MonthIndex,
      geschaefte: 0,
      gezaehlt: 0,
    };
    const eins = monatsendeKontakt(k, 'MAKLER', 1, 340 as MonthIndex);
    expect(eins).toMatchObject({
      beziehung: 20 + pw('player.netzwerk.geschaeft.MAKLER'),
      letzterKontakt: 340,
      geschaefte: 1,
      gezaehlt: 1,
    });
    expect(monatsendeKontakt(eins, 'MAKLER', 1, 341 as MonthIndex)).toBe(eins);
    // Verkauftes Objekt: die Zahl sinkt, die Beziehung nicht; das nächste Geschäft zählt wieder.
    const weniger = monatsendeKontakt(eins, 'MAKLER', 0, 341 as MonthIndex);
    expect(weniger.beziehung).toBe(eins.beziehung);
    expect(monatsendeKontakt(weniger, 'MAKLER', 1, 342 as MonthIndex).geschaefte).toBe(2);
    expect(monatsendeKontakt({ ...k, beziehung: 95 }, 'MAKLER', 3, 340 as MonthIndex).beziehung).toBe(100);
  });

  it('frühere Darlehen zählen beim Kennenlernen des Bankberaters mit', () => {
    const s = standMitDarlehen(WELT, 6);
    const id = `BANKBERATER-${s.darlehen.L1?.bankId}`;
    const n = treffen(s, id);
    expect(kontaktSicht(n, id)).toMatchObject({
      geschaefte: 1,
      beziehung: pw('player.netzwerk.start') + pw('player.netzwerk.geschaeft.BANKBERATER'),
    });
    expect(kontaktSicht(monatsSchritt(n, WELT), id)?.geschaefte).toBe(1);
  });

  it('ein beauftragter Auftrag zählt beim Handwerker der Region', () => {
    let s = treffen(mitObjekt, HANDWERKER);
    s = tue(s, WELT, { typ: 'massnahmePlanen', objektId: 'O1', bauteil: 'BAD', umfang: 'INSTANDSETZUNG' });
    const p = Object.keys(s.projekte)[0] as string;
    s = tue(s, WELT, { typ: 'angeboteEinholen', projektId: p });
    s = monatsSchritt(tue(s, WELT, { typ: 'beauftragen', projektId: p, angebotNr: 2 }), WELT);
    expect(kontaktSicht(s, HANDWERKER)).toMatchObject({
      geschaefte: 1,
      beziehung: pw('player.netzwerk.start') + pw('player.netzwerk.geschaeft.HANDWERKER'),
    });
  });

  it('ein Verkauf nimmt dem Handwerker keinen Auftrag, der im selben Monat dazukommt', () => {
    let s = tue(mitObjekt, WELT, {
      typ: 'massnahmePlanen',
      objektId: 'O1',
      bauteil: 'BAD',
      umfang: 'INSTANDSETZUNG',
    });
    const p = Object.keys(s.projekte)[0] as string;
    s = tue(s, WELT, { typ: 'angeboteEinholen', projektId: p });
    s = tue(s, WELT, { typ: 'beauftragen', projektId: p, angebotNr: 2 });
    const offen = (x: Spielstand) =>
      zaehleGeschaefte(x, HANDWERKER) - (x.netzwerk?.kontakte[HANDWERKER]?.gezaehlt ?? 0);
    // Einmal schon gezählt, einmal noch offen: Der Verkauf ändert in beiden Fällen nichts daran.
    for (const gezaehlt of [1, 0]) {
      const mit = mitKontakt(s, HANDWERKER, 30);
      const k = mit.netzwerk?.kontakte[HANDWERKER] as Kontakt;
      const vorher = { ...mit, netzwerk: { kontakte: { [HANDWERKER]: { ...k, gezaehlt } } } };
      const nachher = produce(vorher, (d) => entferneObjekt(d, 'O1'));
      expect(nachher.objekte.O1).toBeUndefined();
      expect(offen(nachher)).toBe(offen(vorher));
    }
  });

  it('ein Verkauf über den Makler zählt bei ihm als Geschäft, ein privater nicht', () => {
    const verkauft = (kanal: 'MAKLER' | 'PRIVAT') => {
      const wert = mitObjekt.angebote[mitObjekt.objekte.O1?.angebotId as string]?.preisCent as number;
      let s = tue(mitObjekt, WELT, { typ: 'verkaufStarten', objektId: 'O1', kanal, listenpreisCent: wert });
      for (let i = 0; i < 48 && !s.verkauf.vollzogen.O1; i++) {
        const v = s.verkauf.vorgaenge.V1;
        const g = v?.status === 'VERMARKTUNG' ? v.gebote.find((x) => x.status === 'OFFEN') : undefined;
        if (g) s = tue(s, WELT, { typ: 'angebotAnnehmen', vorgangId: 'V1', geboteId: g.id });
        s = monatsSchritt(s, WELT);
      }
      expect(s.verkauf.vollzogen.O1).toBeDefined();
      return zaehleGeschaefte(s, MAKLER);
    };
    const gekauft = zaehleGeschaefte(mitObjekt, MAKLER);
    expect(verkauft('MAKLER')).toBe(gekauft + 1);
    expect(verkauft('PRIVAT')).toBe(gekauft);
  });
});

describe('Hinweise auf Angebote ohne Inserat', () => {
  it('erst ab der Schwelle, mit der Beziehung öfter, der Handwerker nie', () => {
    const m = pw('player.netzwerk.schwelle.MAKLER');
    expect(tippChanceBp('MAKLER', m - 1)).toBe(0);
    expect(tippChanceBp('MAKLER', m)).toBe(pw('player.netzwerk.tipp.chance.basis'));
    expect(tippChanceBp('MAKLER', 100)).toBeGreaterThan(tippChanceBp('MAKLER', m));
    expect(tippChanceBp('MAKLER', 100)).toBeLessThan(5_000);
    expect(tippChanceBp('HANDWERKER', 100)).toBe(0);
  });

  it('Marktangebote bleiben bitgleich, Hinweise kommen mit eigener Id dazu, höchstens einer je Kontakt', () => {
    let ohne = reichesSpiel(WELT);
    let mit = ohne;
    const gesehen = new Set<string>();
    for (let i = 0; i < 48; i++) {
      ohne = monatsSchritt(ohne, WELT);
      mit = monatsSchritt(mitKontakt(mit, MAKLER, 100), WELT);
      expect(marktangebote(mit)).toEqual(ohne.angebote);
      expect(hinweise(mit).filter((a) => a.status === 'AKTIV').length).toBeLessThanOrEqual(1);
      for (const a of hinweise(mit)) gesehen.add(a.id);
      expect(pruefeInvarianten(mit)).toEqual([]);
    }
    expect(gesehen.size).toBeGreaterThan(3);
    for (const id of gesehen) expect(id).toMatch(/^A-R01-\d+-9\d\d$/);
    // Der Rest des Spiels läuft gleich weiter: gleiche Konten, gleiche Region, gleicher Makrozustand.
    expect([mit.konten, mit.regionen, mit.makro]).toEqual([ohne.konten, ohne.regionen, ohne.makro]);
  });

  it('der Preisvorteil eines Hinweises bleibt unter den kleinsten Kaufnebenkosten (kein Gratis-Gewinn, INV-15)', () => {
    const vorteil = -pw('player.netzwerk.tipp.aufschlag');
    expect(vorteil).toBeGreaterThan(0);
    // Ein Bankhinweis kommt ohne Provision; es bleiben Grunderwerbsteuer (Länder des Spiels), Notar und Grundbuch.
    for (const land of ['HB', 'NI', 'NW'] as const)
      expect(vorteil, land).toBeLessThan(pw(`knk.grest.${land}`) + pw('knk.notarGrundbuch'));
  });

  it('ein Hinweis meldet sich, ist nie ein Verkäufer, der nur testet, und kostet beim Makler Provision', () => {
    let s = reichesSpiel(WELT);
    const alle: Angebot[] = [];
    for (let i = 0; i < 60; i++) {
      s = monatsSchritt(mitKontakt(s, MAKLER, 100), WELT);
      alle.push(...hinweise(s));
    }
    const a = alle[0] as Angebot;
    expect(a).toMatchObject({ kanal: 'OFFMARKET', kontaktId: MAKLER, regionId: 'R01' });
    expect(alle.every((x) => x.verkaeufer.motiv !== 'FISHING')).toBe(true);
    expect(maklerSatzKaeufer(a)).toBe(maklerSatzKaeufer({ kanal: 'MAKLER', objektart: a.objektart }));
    expect(maklerSatzKaeufer({ ...a, kontaktId: 'BANKBERATER-B1' })).toBeNull();
    const post = Object.values(s.posteingang).filter((n) => n.code === 'NETZWERK_HINWEIS');
    expect(post.map((n) => n.params.angebotId)).toContain(a.id);
    expect(post.every((n) => !n.stoppt)).toBe(true);
  });

  it('der Bankberater nennt Objekte in Regionen, in denen seine Bank dir schon eines finanziert hat', () => {
    let s = standMitDarlehen(WELT, 6);
    const id = `BANKBERATER-${s.darlehen.L1?.bankId}`;
    for (let i = 0; i < 40 && hinweise(s).length === 0; i++) s = monatsSchritt(mitKontakt(s, id, 100), WELT);
    expect(hinweise(s)[0]).toMatchObject({ kontaktId: id, regionId: 'R01' });
  });

  it('ein Hinweis lässt sich kaufen und zählt dann als Geschäft mit dem Makler', () => {
    let s = reichesSpiel(WELT);
    let a: Angebot | undefined;
    for (let versuch = 0; versuch < 30; versuch++) {
      for (let i = 0; i < 40; i++) {
        a = hinweise(s).find((x) => x.status === 'AKTIV');
        if (a) break;
        s = monatsSchritt(mitKontakt(s, MAKLER, 100), WELT);
      }
      if (!a) throw new Error('kein Hinweis');
      const dealId = `D${Object.keys(s.deals).length + 1}`;
      s = tue(s, WELT, { typ: 'dealStarten', angebotId: a.id });
      s = tue(s, WELT, { typ: 'kaufangebot', dealId, preisCent: a.preisCent });
      for (let i = 0; i < 6 && s.deals[dealId]?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, WELT);
      if (s.deals[dealId]?.unter !== 'TERMIN') continue;
      s = mitKontakt(s, MAKLER, 40);
      s = tue(s, WELT, { typ: 'beurkunden', dealId });
      const n = monatsSchritt(s, WELT);
      expect(n.netzwerk?.kontakte[MAKLER]?.beziehung).toBe(40 + pw('player.netzwerk.geschaeft.MAKLER'));
      return;
    }
    throw new Error('kein Kauf zustande gekommen');
  });
});

describe('Handwerkerpreise', () => {
  it('höchstens 10 % Abschlag (02 §2.7), in ganzen Prozent, nie bei anderen Rollen', () => {
    for (let b = 0; b <= 100; b++) {
      const n = nachlassBp('HANDWERKER', b);
      expect(n).toBeLessThanOrEqual(1_000);
      expect(n % 100).toBe(0);
      expect(nachlassBp('MAKLER', b)).toBe(0);
    }
    expect(nachlassBp('HANDWERKER', 100)).toBe(1_000);
  });

  it('senkt jedes Angebot genau um den Abschlag, Dauer und Risiko bleiben gleich', () => {
    const angebote = (s: Spielstand) => {
      let x = tue(s, WELT, {
        typ: 'massnahmePlanen',
        objektId: 'O1',
        bauteil: 'BAD',
        umfang: 'INSTANDSETZUNG',
      });
      const p = Object.keys(x.projekte)[0] as string;
      x = tue(x, WELT, { typ: 'angeboteEinholen', projektId: p });
      return x.projekte[p];
    };
    const ohne = angebote(mitObjekt);
    const mit = angebote(mitKontakt(mitObjekt, HANDWERKER, 60));
    expect(ohne && 'nachlassBp' in ohne).toBe(false);
    expect(mit?.nachlassBp).toBe(600);
    mit?.angebote.forEach((a, i) => {
      const o = ohne?.angebote[i];
      if (!o) throw new Error('Angebot fehlt');
      expect(a.kostenCent).toBe(o.kostenCent - Math.round(o.kostenCent * 0.06));
      expect({ ...a, kostenCent: 0 }).toEqual({ ...o, kostenCent: 0 });
    });
    expect(handwerkerNachlassBp(mitKontakt(mitObjekt, 'HANDWERKER-R02', 100), 'R01')).toBe(0);
  });
});

describe('Kein Freibrief (INV-14) und Determinismus', () => {
  it('Kreditrahmen und Bankantwort sind mit engster Bankbeziehung gleich', () => {
    const basis = reichesSpiel(WELT);
    const lauf = (s0: Spielstand) => {
      const a = aktiveAngebotIds(s0, 'R01')[0] as string;
      let s = tue(s0, WELT, { typ: 'dealStarten', angebotId: a });
      s = tue(s, WELT, {
        typ: 'kreditanfrage',
        dealId: 'D1',
        bankIds: Object.keys(s.bank.banken),
        wunsch: {
          darlehenCent: cents(Math.round((s.angebote[a] as Angebot).preisCent * 0.9)),
          zinsbindungJahre: 10,
          anfTilgungBp: bp(200),
        },
        unterlagen: [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN],
      });
      return monate(s, WELT, 3);
    };
    const eng = Object.keys(basis.bank.banken).reduce(
      (s, b) => mitKontakt(s, `BANKBERATER-${b}`, 100),
      basis,
    );
    const ohneNetz = lauf(basis);
    const mitNetz = lauf(eng);
    expect(Object.values(ohneNetz.bank.antraege).some((x) => x.entscheidung)).toBe(true);
    expect(mitNetz.bank).toEqual(ohneNetz.bank);
    for (const b of Object.values(basis.bank.banken))
      expect(kreditrahmen(eng, b, WELT)).toEqual(kreditrahmen(basis, b, WELT));
  });

  it('gleiche Befehle, gleicher Hash; ohne Treffen gibt es kein Feld im Spielstand', () => {
    const lauf = () => {
      let s = reichesSpiel(WELT);
      for (let i = 0; i < 24; i++) {
        if (i % 2 === 0) s = treffen(s, MAKLER);
        s = monatsSchritt(s, WELT);
      }
      return s;
    };
    expect(spielstandHash(lauf())).toBe(spielstandHash(lauf()));
    expect('netzwerk' in monate(reichesSpiel(WELT), WELT, 6)).toBe(false);
  });

  it('jeder Parameter ist als Spielmechanik oder geschätzt gekennzeichnet und steht im Lücken-Register', () => {
    const eigene = Object.values(NETZWERK_PARAMETER);
    expect(eigene.length).toBeGreaterThan(15);
    for (const p of eigene) {
      expect(['DESIGN', 'GESCHÄTZT']).toContain(p.status);
      expect('luecke' in p && p.luecke).toBe('LR-89');
    }
  });

  it('Kontakt-Ids werden streng gelesen', () => {
    expect(teileKontaktId('MAKLER-R01')).toEqual({ rolle: 'MAKLER', bezug: 'R01' });
    for (const id of ['', '-', 'MAKLER', 'MAKLER-', 'FOO-R01']) expect(teileKontaktId(id), id).toBeNull();
  });
});
