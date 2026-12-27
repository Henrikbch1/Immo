/** Schritte mit Grundriss: ansehen, einen Raum finden, zwei Wohnungen vergleichen. Die Zeichnungen kommen aus dem Generator. */
import type { LektionSchritt } from '@immo/content';
import {
  beispielBild,
  type Grundriss,
  type ObjektBild,
  type Schnitt,
  sucheRaeume,
  zimmerVon,
} from '@immo/sim-core';
import { type ReactNode, useMemo, useState } from 'react';
import { Befunde, planText, raumliste, SonnenWahl } from '../../komponenten/grundriss/GrundrissBereich.tsx';
import {
  formatRaum,
  GrundrissZeichnung,
  raumM2,
  raumName,
} from '../../komponenten/grundriss/GrundrissZeichnung.tsx';
import { STUNDE, sonnenstand, type Tageszeit } from '../../komponenten/grundriss/sonne.ts';
import { TextMitBegriffen } from '../../komponenten/TextMitBegriffen.tsx';
import { Auswahl } from './Schritte.tsx';

/** In der Akademie sind alle Wohnungen eingerichtet, damit man sieht, was hineinpasst. */
const EINGERICHTET = { bewohnt: true, einbaukueche: true, moebliert: true } as const;

export function PlanSchritt({ s }: { s: Extract<LektionSchritt, { art: 'PLAN' }> }) {
  const bild = useMemo(() => beispielBild(s.plan), [s.plan]);
  const g = bild.grundriss;
  const [hervor, setHervor] = useState<string | null>(s.hervor ?? null);
  const [zeit, setZeit] = useState<Tageszeit>('MORGENS');
  return (
    <div>
      <p className="mt-0 mb-3 max-w-prose text-lg">
        <TextMitBegriffen text={s.text} />
      </p>
      <GrundrissZeichnung
        g={g}
        sonne={s.sonne ? sonnenstand(STUNDE[zeit]) : null}
        hervor={hervor}
        belegung={EINGERICHTET}
        lageplan={bild.lageplan}
        titel={raumliste(g)}
        className="max-h-[70vh] max-w-xl"
      />
      {s.sonne ? <SonnenWahl g={g} zeit={zeit} setZeit={setZeit} /> : null}
      {s.befunde ? (
        <div className="mt-4">
          <Befunde g={g} schnitt={bild.schnitt} hervor={hervor} setHervor={setHervor} />
        </div>
      ) : null}
    </div>
  );
}

/** Zimmer zur Auswahl mit Größe, damit zwei „Zimmer“ unterscheidbar bleiben. */
function raumWahl(g: Grundriss) {
  return zimmerVon(g).map((r) => ({ id: r.id, name: `${raumName(r)}, ${formatRaum(raumM2(r))}` }));
}

export function SuchbildSchritt({ s }: { s: Extract<LektionSchritt, { art: 'SUCHBILD' }> }) {
  const g = useMemo(() => beispielBild(s.plan).grundriss, [s.plan]);
  const raeume = useMemo(() => raumWahl(g), [g]);
  const loesung = sucheRaeume(g, s.suche)[0];
  const [wahl, setWahl] = useState<number | null>(null);
  const [fertig, setFertig] = useState(false);
  const waehle = (id: string) => {
    const i = raeume.findIndex((r) => r.id === id);
    if (i >= 0) setWahl(i);
  };
  return (
    <Auswahl
      frage={s.frage}
      antworten={raeume.map((r) => r.name)}
      richtig={raeume.findIndex((r) => r.id === loesung)}
      erklaerung={s.erklaerung}
      wahl={wahl}
      setWahl={setWahl}
      onBeantwortet={() => setFertig(true)}
    >
      <p className="mt-1 mb-2 max-w-prose text-muted">Tippe auf ein Zimmer oder wähle es in der Liste.</p>
      <GrundrissZeichnung
        g={g}
        hervor={fertig ? (loesung ?? null) : wahl === null ? null : (raeume[wahl]?.id ?? null)}
        belegung={EINGERICHTET}
        waehleRaum={fertig ? undefined : waehle}
        titel={planText(g)}
        className="max-h-[70vh] max-w-xl"
      />
    </Auswahl>
  );
}

function VergleichsWohnung({
  name,
  bild,
  aufgeloest,
}: {
  name: string;
  bild: { grundriss: Grundriss; schnitt: Schnitt };
  aufgeloest: boolean;
}) {
  const [hervor, setHervor] = useState<string | null>(null);
  return (
    <div className="min-w-0">
      <p className="mt-0 mb-1 font-display text-lg font-semibold">{name}</p>
      <GrundrissZeichnung
        g={bild.grundriss}
        hervor={hervor}
        belegung={EINGERICHTET}
        titel={`${name}. ${planText(bild.grundriss)}`}
        className="max-h-[60vh]"
      />
      {aufgeloest ? (
        <div className="mt-3">
          <Befunde
            g={bild.grundriss}
            schnitt={bild.schnitt}
            hervor={hervor}
            setHervor={setHervor}
            untereinander
          />
        </div>
      ) : null}
    </div>
  );
}

/** Zwei Wohnungen nebeneinander, eine Entscheidung; nach der Antwort steht an jeder, was auffällt. */
export function Vergleich({
  frage,
  a,
  b,
  richtig,
  erklaerung,
  onBeantwortet,
  children,
}: {
  frage: string;
  a: ObjektBild;
  b: ObjektBild;
  richtig: 'A' | 'B';
  erklaerung: string;
  onBeantwortet?: (richtig: boolean) => void;
  children?: ReactNode;
}) {
  const [wahl, setWahl] = useState<number | null>(null);
  const [fertig, setFertig] = useState(false);
  return (
    <Auswahl
      frage={frage}
      antworten={['Wohnung A', 'Wohnung B']}
      richtig={richtig === 'A' ? 0 : 1}
      erklaerung={erklaerung}
      wahl={wahl}
      setWahl={setWahl}
      reihe
      onBeantwortet={(r) => {
        setFertig(true);
        onBeantwortet?.(r);
      }}
    >
      {children}
      <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-6 erweitert:grid-cols-2">
        <VergleichsWohnung name="Wohnung A" bild={a} aufgeloest={fertig} />
        <VergleichsWohnung name="Wohnung B" bild={b} aufgeloest={fertig} />
      </div>
    </Auswahl>
  );
}

export function VergleichSchritt({ s }: { s: Extract<LektionSchritt, { art: 'VERGLEICH' }> }) {
  const a = useMemo(() => beispielBild(s.a), [s.a]);
  const b = useMemo(() => beispielBild(s.b), [s.b]);
  return <Vergleich frage={s.frage} a={a} b={b} richtig={s.richtig} erklaerung={s.erklaerung} />;
}
