import {
  type AngebotSicht,
  type RundgangSicht,
  richtungVon,
  type Station,
  type Stelle,
  stellenImPlan,
} from '@immo/sim-core';
import { useMemo } from 'react';
import { HIMMEL } from '../../komponenten/grundriss/befunde.ts';
import { GrundrissZeichnung } from '../../komponenten/grundriss/GrundrissZeichnung.tsx';
import { Hausansicht, lageText } from '../../komponenten/grundriss/Hausansicht.tsx';
import { Lageplan, stellenDraussen } from '../../komponenten/grundriss/Lageplan.tsx';
import type { Marke } from '../../komponenten/grundriss/Marken.tsx';
import type { Plan } from '../../komponenten/grundriss/PlanAnsicht.tsx';

/** Zeichnung zur Station mit den Marken der Stellen. Im Mehrfamilienhaus siehst du eine Wohnung: die erste leere, sonst Nummer 1. */
export function RundgangPlan({
  plan,
  r,
  station,
  gewaehlt,
  waehle,
  sicht,
}: {
  plan: Plan;
  r: RundgangSicht;
  station: Station;
  gewaehlt: Stelle | null;
  waehle?: (stelle: Stelle) => void;
  sicht: AngebotSicht;
}) {
  const bewohnt = (nr: number) =>
    (sicht.einheiten?.[nr - 1]?.exposeMieteCent ?? sicht.expose.istMieteCent) > 0;
  const wohnung =
    plan.art === 'MFH'
      ? (plan.bild.wohnungen.find((w) => !bewohnt(w.nr)) ?? plan.bild.wohnungen[0])
      : undefined;
  const g = plan.art === 'ETW' ? plan.bild.grundriss : wohnung?.grundriss;
  const imPlan = useMemo(() => (g ? stellenImPlan(g, plan.art) : {}), [g, plan.art]);
  if (!g) return null;

  const offen = r.stellen
    .filter((s) => s.station === station)
    .map((s) => ({
      stelle: s.stelle,
      stand: s.angestrichen ? ('ANGESTRICHEN' as const) : s.blick ? ('GESEHEN' as const) : ('OFFEN' as const),
      gewaehlt: gewaehlt === s.stelle,
    }));
  const an = (lage: Partial<Record<Stelle, { x: number; y: number }>>): Marke[] =>
    offen.flatMap((m) => {
      const l = lage[m.stelle];
      return l ? [{ ...m, x: l.x, y: l.y }] : [];
    });
  const wahl = waehle ? { waehleMarke: waehle } : {};

  if (station === 'DRAUSSEN')
    return plan.art === 'MFH' ? (
      <Hausansicht h={plan.bild} bewohnt={bewohnt} marken={offen} {...wahl} />
    ) : (
      <div className="mx-auto max-w-md">
        <Lageplan
          plan={plan.bild.lageplan}
          g={g}
          titel="Lageplan von oben, Norden oben"
          marken={an(stellenDraussen(plan.bild.lageplan))}
          {...wahl}
        />
      </div>
    );
  const einbaukueche = plan.art === 'ETW' ? plan.bild.einbaukueche : (wohnung?.einbaukueche ?? false);
  return (
    <>
      <GrundrissZeichnung
        g={g}
        belegung={{ bewohnt: bewohnt(wohnung?.nr ?? 1), einbaukueche }}
        lageplan={plan.bild.lageplan}
        titel={`Grundriss der Wohnung, die Straße liegt im ${HIMMEL[richtungVon(g.strasse, 'STRASSE')]}`}
        marken={an(imPlan)}
        {...wahl}
        className="mx-auto max-h-[min(70vh,calc(100vh-11rem))] max-w-xl"
      />
      <p className="mt-2 mb-0 text-sm text-muted">
        {plan.art === 'MFH' && wohnung
          ? `Du siehst dir Wohnung ${wohnung.nr} an, ${lageText(plan.bild, wohnung)}. `
          : ''}
        {station === 'HAUS'
          ? plan.art === 'MFH'
            ? 'Keller und Heizung liegen unter dem Haus und stehen nur in der Liste.'
            : 'Der Keller liegt unter dem Haus und steht nur in der Liste.'
          : ''}
      </p>
    </>
  );
}
