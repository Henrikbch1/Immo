import type { KostenArt } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { lokalerSpeicher } from '../../spiel/lokal.ts';
import { euro } from '../../spiel/texte.ts';
import { KOSTENART_TEXT } from '../abrechnung/texte.ts';
import { AbrechnungsBrief, type BriefDaten, type BriefZeile } from './Brief.tsx';
import { anteilNachFlaeche } from './nebenkostenFall.ts';

/** Kosten des Hauses, die nach Wohnfläche verteilt werden. */
const HAUS: readonly KostenArt[] = [
  'WASSER',
  'ENTWAESSERUNG',
  'MUELL',
  'REINIGUNG',
  'GARTEN',
  'STROM',
  'SCHORNSTEIN',
  'VERSICHERUNG',
  'HAUSWART',
  'AUFZUG',
];

export type NkEingabe = Record<string, string>;

const LEER: NkEingabe = { jahr: '2025', wohnung: '62', haus: '780', monate: '12', voraus: '180' };
export const rechnerSpeicher = lokalerSpeicher<{ felder: NkEingabe }>('immo.rechner.nebenkosten', {
  felder: LEER,
});

/** Rechnet die Eingaben zum Schreiben; `null`, solange Jahr oder Flächen fehlen. Leere Beträge zählen als 0. */
export function briefAusEingabe(f: NkEingabe): BriefDaten | null {
  const jahr = gueltig(f.jahr ?? '', 2000, 2100, true);
  const wohnung = gueltig(f.wohnung ?? '', 5, 1_000);
  const haus = gueltig(f.haus ?? '', 5, 100_000);
  const monate = gueltig(f.monate ?? '', 1, 12, true);
  if (jahr === null || wohnung === null || haus === null || monate === null || haus < wohnung) return null;
  const cent = (k: string) => Math.round((gueltig(f[k] ?? '', 0, 1_000_000) ?? 0) * 100);
  const [w100, h100] = [Math.round(wohnung * 100), Math.round(haus * 100)];
  const zeilen: BriefZeile[] = HAUS.filter((a) => cent(a) > 0).map((art) => ({
    art,
    hausCent: cent(art),
    // Nur die Mietmonate gehen auf den Mieter, der Rest bleibt beim Vermieter.
    anteilCent: Math.round((anteilNachFlaeche(cent(art), w100, h100) * monate) / 12),
  }));
  const einzeln = (art: KostenArt, betrag: number) => {
    if (betrag > 0) zeilen.push({ art, hausCent: null, anteilCent: betrag });
  };
  einzeln('GRUNDSTEUER', Math.round((cent('grundsteuer') * monate) / 12));
  const co2 = Math.min(cent('co2'), cent('heizung'));
  einzeln('HEIZUNG', cent('heizung') - co2);
  return {
    mieter: 'Name des Mieters',
    strasse: 'Adresse der Wohnung',
    zeitraum: monate === 12 ? `1. Januar bis 31. Dezember ${jahr}` : `${monate} Mietmonate im Jahr ${jahr}`,
    frist: `31. Dezember ${jahr + 1}`,
    flaecheM2x100: w100,
    hausM2x100: h100,
    zeilen,
    co2VermieterCent: co2,
    kostenCent: zeilen.reduce((n, z) => n + z.anteilCent, 0),
    vorausCent: cent('voraus') * monate,
    monate,
    vorausText: `${monate} × ${euro(cent('voraus'), cent('voraus') % 100 === 0)}`,
  };
}

/** Nebenkosten mit eigenen Zahlen: Eingaben bleiben auf dem Gerät, das Schreiben rechnet sofort mit. */
export function NebenkostenRechner() {
  useSeitentitel('Nebenkosten mit eigenen Zahlen');
  const { felder } = rechnerSpeicher.use();
  const brief = briefAusEingabe(felder);
  const feld = (k: string, label: string, einheit: string, min: number, max: number, extra: object = {}) => (
    <Zahlenfeld
      key={k}
      label={label}
      wert={felder[k] ?? ''}
      onChange={(v) => rechnerSpeicher.aendere((s) => ({ felder: { ...s.felder, [k]: v } }))}
      einheit={einheit}
      min={min}
      max={max}
      {...extra}
    />
  );
  const raster = 'grid items-end gap-x-4 gap-y-3 mittel:grid-cols-2';
  return (
    <div className="max-w-6xl">
      <nav aria-label="Brotkrume" className="mb-2 text-sm">
        <Link to="/akademie" className={textLinkZiel}>
          Akademie
        </Link>
      </nav>
      <h1 className="mt-0 mb-1 text-3xl">Nebenkosten mit eigenen Zahlen</h1>
      <p className="mt-0 max-w-prose text-lg text-muted">
        Trag die Beträge aus deiner Hausgeldabrechnung ein, das Schreiben rechnet mit. Alles bleibt auf diesem
        Gerät. Unsicher, was wohin gehört?{' '}
        <Link to="/uebung/nebenkosten" className="text-primary underline hover:no-underline">
          Erst die Übung machen
        </Link>
        .
      </p>
      <div className="mt-6 grid items-start gap-x-10 gap-y-8 gross:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-5">
          <section aria-labelledby="r-wohnung">
            <h2 id="r-wohnung" className="mt-0 mb-2 text-xl">
              Wohnung und Vertrag
            </h2>
            <div className={raster}>
              {feld('jahr', 'Abrechnungsjahr', '', 2000, 2100, { ganzzahl: true, jahreszahl: true })}
              {feld('monate', 'Vermietet', 'Monate', 1, 12, { ganzzahl: true })}
              {feld('wohnung', 'Wohnfläche der Wohnung', 'm²', 5, 1_000)}
              {feld('haus', 'Wohnfläche des Hauses', 'm²', 5, 100_000)}
              {feld('voraus', 'Vorauszahlung im Monat', '€', 0, 1_000_000)}
            </div>
          </section>
          <section aria-labelledby="r-haus">
            <h2 id="r-haus" className="mt-0 mb-1 text-xl">
              Kosten des ganzen Hauses
            </h2>
            <p className="mt-0 mb-2 text-sm text-muted">
              Verwaltung, Reparaturen und Rücklage fehlen hier mit Absicht: Sie bleiben bei dir.
            </p>
            <div className={raster}>{HAUS.map((a) => feld(a, KOSTENART_TEXT[a], '€', 0, 1_000_000))}</div>
          </section>
          <section aria-labelledby="r-einzel">
            <h2 id="r-einzel" className="mt-0 mb-1 text-xl">
              Nur für deine Wohnung
            </h2>
            <div className={raster}>
              {feld('grundsteuer', 'Grundsteuer', '€', 0, 1_000_000, {
                hinweis: 'Bescheid der Stadt, ganzes Jahr',
              })}
              {feld('heizung', 'Heizung und Warmwasser', '€', 0, 1_000_000, {
                hinweis: 'Messdienst, für die Mietzeit',
              })}
              {feld('co2', 'Dein Anteil an den CO₂-Kosten', '€', 0, 1_000_000, {
                hinweis: 'Steht beim Messdienst',
              })}
            </div>
          </section>
          <button
            type="button"
            className={knopfUmriss}
            onClick={() => rechnerSpeicher.schreibe({ felder: LEER })}
          >
            Auf die Beispielwerte zurücksetzen
          </button>
        </div>
        <div className="gross:sticky gross:top-24">
          {brief && brief.zeilen.length > 0 ? (
            <AbrechnungsBrief d={brief} />
          ) : brief ? (
            <p className="m-0 max-w-prose">
              Trag die erste Kostenart ein, dann erscheint hier das Schreiben.
            </p>
          ) : (
            <p className="m-0 max-w-prose">
              Für das Schreiben fehlen noch Jahr, Mietmonate oder Flächen. Die Fläche des Hauses ist
              mindestens so groß wie die der Wohnung.
            </p>
          )}
          <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
            Zum Lernen, keine Rechtsberatung. Nicht abgebildet sind Zähler je Wohnung, ein anderer Schlüssel
            im Mietvertrag und tagesgenaue Mieterwechsel.
          </p>
        </div>
      </div>
    </div>
  );
}
