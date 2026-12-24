import { LEKTION_TITEL } from '@immo/content';
import type {
  Belegung,
  Grundriss,
  HausBild,
  Lageplan as LageplanDaten,
  ObjektBild,
  Schnitt,
} from '@immo/sim-core';
import { richtungVon } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { textLink } from '../knopf.ts';
import { type Befund, befunde, HIMMEL } from './befunde.ts';
import { formatRaum, GrundrissZeichnung, raumM2, raumName } from './GrundrissZeichnung.tsx';
import { etageName, Hausansicht, lageText } from './Hausansicht.tsx';
import { Lageplan } from './Lageplan.tsx';
import {
  lichtflecken,
  type Sonnenstand,
  STUNDE,
  sonnenstand,
  sonnigeRaeume,
  type Tageszeit,
} from './sonne.ts';

const ZEITEN: readonly [Tageszeit, string][] = [
  ['MORGENS', '8 Uhr'],
  ['MITTAGS', '12 Uhr'],
  ['NACHMITTAGS', '16 Uhr'],
];

const URTEIL = {
  GUT: 'Ein guter Schnitt',
  MITTEL: 'Ein brauchbarer Schnitt',
  SCHWACH: 'Ein schwieriger Schnitt',
} as const;

function etage(g: Grundriss): string {
  const oben = g.geschosse - 1;
  if (g.etage === 0) return 'Erdgeschoss';
  return g.etage === oben ? `${etageName(g.etage)}, ganz oben` : `${etageName(g.etage)} von ${oben}`;
}

/** Warum Möbel zu sehen sind oder nicht. */
function einrichtungSatz(b: Belegung): string {
  if (b.bewohnt) return 'Die Wohnung ist vermietet. Die Möbel sind ein Beispiel.';
  return b.einbaukueche
    ? 'Die Wohnung steht leer. Fest eingebaut sind Bad und Küche.'
    : 'Die Wohnung steht leer. Fest eingebaut ist nur das Bad, eine Küche fehlt.';
}

/** Räume mit Größe als Text für alle, die die Zeichnung nicht sehen. */
export function raumliste(g: Grundriss): string {
  const gross = [...g.raeume].sort((a, b) => raumM2(b) - raumM2(a));
  const erst = gross.filter((r) => r.art === 'WOHNEN' || r.art === 'WOHNKUECHE');
  const rest = gross.filter((r) => !erst.includes(r));
  return `Grundriss. ${[...erst, ...rest].map((r) => `${raumName(r)} ${formatRaum(raumM2(r))}`).join(', ')}.`;
}

/** Was die Lichtflecken zeigen, als Satz: „Um 16 Uhr scheint die Sonne hier herein: Wohnen und Küche.“ */
function sonnenSatz(g: Grundriss, sonne: Sonnenstand, stunde: number): string {
  const um = `Um ${stunde}\u00a0Uhr`;
  const namen = [...new Set(sonnigeRaeume(g, sonne).map((r) => raumName(r).replace(', ', ' und ')))];
  if (namen.length === 0)
    return lichtflecken(g, sonne).length > 0
      ? `${um} streift die Sonne nur die Wände.`
      : `${um} scheint keine Sonne in die Wohnung.`;
  const liste = namen.length === 1 ? namen[0] : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`;
  return `${um} scheint die Sonne hier herein: ${liste}.`;
}

const ORT: Readonly<Record<string, string>> = { TREPPENHAUS: 'Treppenhaus' };

/** Zeichnung in Worten für Übungen: Räume, Türen und Fensterseiten, ohne zu verraten, was gut oder schlecht ist. */
export function planText(g: Grundriss): string {
  const name = (id: string) => {
    const r = g.raeume.find((x) => x.id === id);
    return r ? raumName(r) : (ORT[id] ?? id);
  };
  const tueren = g.tueren.map((t) => `${name(t.von)} zu ${name(t.nach)}`).join(', ');
  const seiten = [...new Set(g.fenster.map((f) => HIMMEL[richtungVon(g.strasse, f.seite)]))].join(' und ');
  return `${raumliste(g)} Türen: ${tueren}. Fenster nach ${seiten}.`;
}

type Ebene = 2 | 3;

function Titel({ ebene, id, children }: { ebene: Ebene; id: string; children: string }) {
  return ebene === 2 ? (
    <h2 id={id} className="mt-0 mb-1 text-xl">
      {children}
    </h2>
  ) : (
    <h3 id={id} className="mt-0 mb-1 text-lg">
      {children}
    </h3>
  );
}

/** Grundriss, Lageplan und Schnitt einer Eigentumswohnung, gezeichnet aus Fläche und Baujahr laut Exposé. */
export function GrundrissBereich({
  bild,
  bewohnt,
  erklaeren,
  ebene = 2,
}: {
  bild: ObjektBild;
  bewohnt: boolean;
  erklaeren: boolean;
  ebene?: Ebene;
}) {
  return (
    <section aria-labelledby="grundriss-titel" className="mb-8">
      <Titel ebene={ebene} id="grundriss-titel">
        Grundriss
      </Titel>
      <PlanTafel
        g={bild.grundriss}
        lageplan={bild.lageplan}
        schnitt={bild.schnitt}
        belegung={{ bewohnt, einbaukueche: bild.einbaukueche }}
        erklaeren={erklaeren}
      />
    </section>
  );
}

/** Ein ganzes Mehrfamilienhaus: Ansicht von der Straße, darunter der Grundriss der gewählten Wohnung. */
export function HausBereich({
  bild,
  bewohnt,
  erklaeren,
  ebene = 2,
}: {
  bild: HausBild;
  /** Ist die Einheit mit dieser Nummer vermietet? */
  bewohnt: (nr: number) => boolean;
  erklaeren: boolean;
  ebene?: Ebene;
}) {
  const leer = bild.wohnungen.filter((w) => !bewohnt(w.nr));
  const [nr, setNr] = useState(() => leer[0]?.nr ?? 1);
  const w = bild.wohnungen.find((x) => x.nr === nr) ?? bild.wohnungen[0];
  if (!w) return null;
  return (
    <section aria-labelledby="haus-titel" className="mb-8">
      <Titel ebene={ebene} id="haus-titel">
        Das Haus
      </Titel>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        {bild.wohnungen.length} Wohnungen auf {bild.geschosse} Geschossen,{' '}
        {leer.length === 0
          ? 'alle vermietet'
          : leer.length === 1
            ? 'eine steht leer'
            : `${leer.length} stehen leer`}
        .{bild.nebenraeume ? ' Im Erdgeschoss rechts liegen Keller- und Fahrradräume.' : ''} Wähle eine
        Wohnung, dann siehst du ihren Grundriss.
      </p>
      <Hausansicht h={bild} bewohnt={bewohnt} gewaehlt={w.nr} waehle={setNr} />
      <div className="mt-6" aria-live="polite">
        <p className="mt-0 mb-1 text-lg font-medium">
          Einheit {w.nr}, {lageText(bild, w)}
        </p>
      </div>
      <PlanTafel
        key={w.nr}
        g={w.grundriss}
        lageplan={bild.lageplan}
        schnitt={w.schnitt}
        belegung={{ bewohnt: bewohnt(w.nr), einbaukueche: w.einbaukueche }}
        erklaeren={erklaeren}
        imHaus
      />
    </section>
  );
}

/** Die Zeichnungen zu einer Wohnung und was am Schnitt auffällt. */
function PlanTafel({
  g,
  lageplan,
  schnitt,
  belegung,
  erklaeren,
  imHaus = false,
}: {
  g: Grundriss;
  lageplan: LageplanDaten;
  schnitt: Schnitt;
  belegung: Belegung;
  erklaeren: boolean;
  /** Die Etage steht schon in der Überschrift. */
  imHaus?: boolean;
}) {
  const [zeit, setZeit] = useState<Tageszeit>('MITTAGS');
  const [hervor, setHervor] = useState<string | null>(null);
  const sonne = useMemo(() => sonnenstand(STUNDE[zeit]), [zeit]);
  const strasse = HIMMEL[g.strasse];
  const hof = HIMMEL[(g.strasse + 4) % 8];

  return (
    <>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        {g.zimmer === 1 ? '1 Zimmer' : `${g.zimmer} Zimmer`}
        {imHaus ? '' : `, ${etage(g)}`}. {einrichtungSatz(belegung)} Die Straße liegt im {strasse}, der Hof im{' '}
        {hof}.
      </p>
      <div className="grid grid-cols-1 gap-6 erweitert:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <GrundrissZeichnung
            g={g}
            sonne={sonne}
            hervor={hervor}
            belegung={belegung}
            lageplan={lageplan}
            titel={raumliste(g)}
            className="mx-auto max-h-[70vh] max-w-xl"
          />
        </div>
        <div className="min-w-0">
          <Lageplan plan={lageplan} g={g} sonne={sonne} titel="Lageplan von oben, Norden oben" />
          <p className="mt-2 mb-0 text-sm text-muted">
            Von oben: Ausgefüllt ist die Wohnung, umrandet das Haus.
          </p>
          <SonnenWahl g={g} zeit={zeit} setZeit={setZeit} />
        </div>
      </div>

      <details open={erklaeren} className="mt-5 border-t border-border-decor pt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Was am Schnitt auffällt</summary>
        <p className="mt-1 mb-3 text-lg font-medium">{URTEIL[schnitt.urteil]}</p>
        <Befunde g={g} schnitt={schnitt} hervor={hervor} setHervor={setHervor} />
        <p className="mt-4 mb-0 text-sm text-muted">
          Gezeichnet nach Fläche und Baujahr aus dem Exposé. Die Einschätzung folgt Faustregeln und ist
          geschätzt.{' '}
          <Link to="/lektion/$id" params={{ id: 'l24' }} className={textLink}>
            Lektion: {LEKTION_TITEL.l24}
          </Link>
        </p>
      </details>
    </>
  );
}

/** Uhrzeit wählen; darunter als Satz, in welche Räume die Sonne scheint. */
export function SonnenWahl({
  g,
  zeit,
  setZeit,
}: {
  g: Grundriss;
  zeit: Tageszeit;
  setZeit: (z: Tageszeit) => void;
}) {
  return (
    <fieldset className="mt-4 mb-0 border-0 p-0">
      <legend className="mb-2 font-medium">Sonne um</legend>
      <div className="flex flex-wrap gap-2">
        {ZEITEN.map(([z, name]) => (
          <button
            key={z}
            type="button"
            aria-pressed={zeit === z}
            onClick={() => setZeit(z)}
            className={`min-h-11 rounded-bedien border px-4 ${
              zeit === z
                ? 'border-primary bg-primary font-semibold text-on-primary'
                : 'border-border-control bg-raised hover:bg-surface'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 mb-0">
        {sonnenSatz(g, sonnenstand(STUNDE[zeit]), STUNDE[zeit])}
      </p>
      <p className="mt-1 mb-0 text-sm text-muted">
        Sonnenstand im März. Schatten der Nachbarhäuser siehst du nur im Lageplan.
      </p>
    </fieldset>
  );
}

/** Was am Schnitt dafür und dagegen spricht. */
export function Befunde({
  g,
  schnitt,
  hervor,
  setHervor,
  untereinander = false,
}: {
  g: Grundriss;
  schnitt: Schnitt;
  hervor: string | null;
  setHervor: (raum: string | null) => void;
  untereinander?: boolean;
}) {
  const { dafuer, dagegen } = useMemo(() => befunde(g, schnitt), [g, schnitt]);
  return (
    <div className={`grid grid-cols-1 gap-x-10 gap-y-5 ${untereinander ? '' : 'erweitert:grid-cols-2'}`}>
      <Liste titel="Spricht dafür" zeilen={dafuer} hervor={hervor} setHervor={setHervor} />
      <Liste titel="Spricht dagegen" zeilen={dagegen} hervor={hervor} setHervor={setHervor} />
    </div>
  );
}

function Liste({
  titel,
  zeilen,
  hervor,
  setHervor,
}: {
  titel: string;
  zeilen: readonly Befund[];
  hervor: string | null;
  setHervor: (raum: string | null) => void;
}) {
  return (
    <div>
      <h3 className="mt-0 mb-1 text-base">{titel}</h3>
      {zeilen.length === 0 ? (
        <p className="m-0 text-muted">Nichts Auffälliges.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {zeilen.map((z) => (
            <li key={z.code} className="border-b border-border-decor py-2 last:border-b-0">
              {z.text}
              {z.raum ? (
                <>
                  {' '}
                  <button
                    type="button"
                    aria-pressed={hervor === z.raum}
                    onClick={() => setHervor(hervor === z.raum ? null : (z.raum ?? null))}
                    className="min-h-6 text-primary underline hover:no-underline"
                  >
                    {hervor === z.raum ? 'Markierung aus' : 'Im Plan zeigen'}
                  </button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
