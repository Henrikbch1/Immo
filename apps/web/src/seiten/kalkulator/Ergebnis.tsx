import { ALLE_PARAMETER, type Kennzahl as KennzahlDaten } from '@immo/sim-core';
import { CircleAlert, CircleCheck, CircleX, Info, type LucideIcon } from 'lucide-react';
import { Kennzahl } from '../../komponenten/Kennzahl.tsx';
import { StatusBadge } from '../../komponenten/StatusBadge.tsx';
import { gruppeVon } from '../../lernpfad/modellStufe.ts';
import { formatWert, KENNZAHL_TEXTE } from '../../texte/kennzahlen.ts';
import type { ErgebnisAnsicht, Ton } from './ansicht.ts';

export type Erklaere = (k: KennzahlDaten) => () => void;

const TON: Record<Ton, { icon: LucideIcon; klasse: string }> = {
  critical: { icon: CircleX, klasse: 'border-critical bg-critical-tint text-critical' },
  warning: { icon: CircleAlert, klasse: 'border-warning bg-warning-tint text-warning' },
  positive: { icon: CircleCheck, klasse: 'border-positive bg-positive-tint text-positive' },
  info: { icon: Info, klasse: 'border-info bg-info-tint text-info' },
};

export function KennzahlKachel({
  k,
  erklaere,
  zusatz,
}: {
  k: KennzahlDaten;
  erklaere: Erklaere;
  zusatz?: string;
}) {
  return (
    <Kennzahl
      titel={KENNZAHL_TEXTE[k.schluessel]?.titel ?? k.schluessel}
      wert={formatWert(k.wert, k.einheit)}
      status={k.status}
      onErklaeren={erklaere(k)}
      gruppe={gruppeVon(k.schluessel)}
      zusatz={
        <>
          {k.enthaeltSchaetzung ? <span>enthält Schätzung</span> : null}
          {zusatz ? <span>{zusatz}</span> : null}
        </>
      }
    />
  );
}

/** Stufe 1: Bierdeckel mit Ampel und vier Kennzahlen. */
export function BierdeckelTeil({ e, erklaere }: { e: ErgebnisAnsicht; erklaere: Erklaere }) {
  const bd = e.r.bierdeckel;
  const a = e.ampel;
  const ton = TON[a.ton];
  const schwelle = ALLE_PARAMETER[a.schwelle as keyof typeof ALLE_PARAMETER];
  return (
    <section aria-labelledby="bierdeckel" className="mt-8">
      <h2 id="bierdeckel" className="text-2xl font-semibold">
        Bierdeckel
      </h2>
      <div role="status" className={`flex items-start gap-3 rounded-blatt border p-4 ${ton.klasse}`}>
        <ton.icon aria-hidden size={28} className="shrink-0" />
        <div>
          <p className="m-0 font-semibold">
            Bruttorendite {formatWert(bd.bruttorendite.wert, 'BP')}: {a.titel}
          </p>
          <p className="m-0 text-fg">{a.text}</p>
          <p className="mt-1 mb-0 flex flex-wrap items-center gap-2 text-sm text-muted">
            Schwellen 5, 6, 8 und 10 %. <StatusBadge status={schwelle.status} quelle={schwelle.quelle} />
            Der Bierdeckel ist nur ein Erstfilter und ersetzt keine Vollkalkulation.
          </p>
        </div>
      </div>
      <dl className="mt-4 grid gap-4 mittel:grid-cols-2 gross:grid-cols-4">
        <KennzahlKachel k={bd.bruttorendite} erklaere={erklaere} />
        <KennzahlKachel k={bd.faktor} erklaere={erklaere} zusatz="Jahreskaltmieten" />
        <KennzahlKachel k={bd.preisJeM2} erklaere={erklaere} />
        <KennzahlKachel k={bd.mieteJeM2} erklaere={erklaere} />
      </dl>
    </section>
  );
}
