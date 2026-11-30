import type { MonthIndex } from '@immo/sim-core';
import { jahrVon, monatVon } from '@immo/sim-core';
import { formatMonat, formatMonatTeile } from '@immo/ui';
import { useEffect, useRef, useState } from 'react';

export type KalenderGroesse = 'klein' | 'normal' | 'gross';

export interface KalenderblattProps {
  /** Spielmonat; `null` zeigt ein leeres Blatt („Kein Spiel“). */
  monat: MonthIndex | null;
  groesse: KalenderGroesse;
  /** Beim Monatswechsel reißt das alte Blatt kurz ab (CSS, entfällt bei reduzierter Bewegung). */
  animiereWechsel?: boolean;
}

const MASSE: Record<
  KalenderGroesse,
  { blatt: string; kopf: string; jahr: string; monat: string; leer: string }
> = {
  klein: {
    blatt: 'w-10',
    kopf: 'h-3.5',
    jahr: 'text-[0.6875rem] leading-none',
    monat: 'h-6 text-base',
    leer: 'h-6 text-[0.6875rem] leading-none',
  },
  normal: {
    blatt: 'w-14 kalender-stapel',
    kopf: 'h-4',
    jahr: 'text-xs leading-none',
    monat: 'h-8 text-xl',
    leer: 'h-8 text-xs leading-none',
  },
  gross: {
    blatt: 'w-28 mittel:w-36 erweitert:w-44 kalender-stapel',
    kopf: 'h-7 mittel:h-8 erweitert:h-10',
    jahr: 'text-base mittel:text-lg erweitert:text-xl leading-none',
    monat:
      'h-[4.5rem] mittel:h-24 erweitert:h-32 text-[2.75rem] mittel:text-[3.5rem] erweitert:text-[4.5rem]',
    leer: 'h-[4.5rem] mittel:h-24 erweitert:h-32 text-lg',
  },
};

/**
 * Abreißkalender (ADR 0012): das eine laute Element. Karmin-Kopf mit Jahr, darunter der Monat in
 * Fira Sans Condensed. Für Screenreader ein Bild mit vollständigem Monatsnamen.
 */
export function Kalenderblatt({ monat, groesse, animiereWechsel = false }: KalenderblattProps) {
  const [abriss, setAbriss] = useState<{ nr: number; monat: MonthIndex } | null>(null);
  const vorher = useRef(monat);
  const zaehler = useRef(0);

  useEffect(() => {
    const alt = vorher.current;
    vorher.current = monat;
    if (!animiereWechsel || alt === null || monat === null || alt === monat) return;
    zaehler.current += 1;
    setAbriss({ nr: zaehler.current, monat: alt });
  }, [monat, animiereWechsel]);

  const label =
    monat === null ? 'Kein Spiel geladen' : `Spielmonat ${formatMonat(jahrVon(monat), monatVon(monat))}`;

  return (
    <div role="img" aria-label={label} className="relative shrink-0">
      <Blatt monat={monat} groesse={groesse} />
      {abriss ? (
        <div
          key={abriss.nr}
          aria-hidden
          className="kalender-abriss absolute inset-0"
          onAnimationEnd={() => setAbriss(null)}
        >
          <Blatt monat={abriss.monat} groesse={groesse} />
        </div>
      ) : null}
    </div>
  );
}

function Blatt({ monat, groesse }: { monat: MonthIndex | null; groesse: KalenderGroesse }) {
  const m = MASSE[groesse];
  const teile = monat === null ? null : formatMonatTeile(jahrVon(monat), monatVon(monat));
  return (
    <div
      aria-hidden
      className={`${m.blatt} flex select-none flex-col overflow-hidden rounded-kalender border border-border-decor bg-raised text-center`}
    >
      <div className={`${m.kopf} flex items-center justify-center bg-karmin text-on-karmin`}>
        {teile ? <span className={`${m.jahr} tabular font-semibold`}>{teile.jahr}</span> : null}
      </div>
      {teile ? (
        <div
          className={`${m.monat} flex items-center justify-center font-display font-semibold leading-none tracking-tight`}
        >
          {teile.monat}
        </div>
      ) : (
        <div
          className={`${m.leer} flex items-center justify-center px-1 font-display font-medium text-muted`}
        >
          Kein Spiel
        </div>
      )}
    </div>
  );
}
