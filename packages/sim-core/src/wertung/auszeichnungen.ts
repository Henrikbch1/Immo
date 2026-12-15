/**
 * Auszeichnungen (01 §9, 02 §2.18 Anti-Manipulation, Z21 T1): sparsam und nur für Sorgfalt und Kompetenz. Keine Streaks,
 * keine Login-Belohnungen, nichts für Vermögen oder Tempo. Abgeleitet aus Befehlslog, Posteingang und Historie (INV-04);
 * nichts davon wird gespeichert. Der Kern liefert Codes und Zahlen, die Oberfläche formuliert.
 */
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { vollstaendigGepruefteKaeufe } from './nettovermoegen.ts';

export type AuszeichnungId =
  | 'SORGFALT_KAEUFE'
  | 'NKA_FRISTGERECHT'
  | 'STEUER_FRISTGERECHT'
  | 'RESERVE_GEHALTEN';

export interface Auszeichnung {
  id: AuszeichnungId;
  erreicht: boolean;
  /** Ist und Ziel für den Fortschrittssatz. */
  ist: number;
  ziel: number;
}

function hat(s: Spielstand, code: string): boolean {
  return Object.values(s.posteingang).some((n) => n.code === code);
}

/**
 * Monate seit dem ersten Objekt, in denen das Konto am Monatsende über der eigenen Reserve lag. Gezählt wird insgesamt,
 * nicht in Folge: ein Monat darunter nimmt nichts weg (keine Streaks, `06` 6.6).
 */
function reserveMonate(s: Spielstand): number {
  const erstes = Math.min(...Object.values(s.objekte).map((o) => o.nlw));
  if (!Number.isFinite(erstes)) return 0;
  return s.historie.filter(
    (h) => h.monat >= erstes && h.kontostandCent >= s.einstellungen.reserveSchwelleCent,
  ).length;
}

export function auszeichnungen(s: Spielstand): Auszeichnung[] {
  const kaeufe = vollstaendigGepruefteKaeufe(s).length;
  const nka = Object.values(s.abrechnungen).filter((a) => a.status === 'ZUGEGANGEN').length;
  const bescheide = Object.values(s.steuer.bescheide).filter((b) => b.art === 'ERST' && b.gebucht).length;
  const fenster = pw('wertung.fenster.monate');
  const reserve = reserveMonate(s);
  return [
    {
      id: 'SORGFALT_KAEUFE',
      erreicht: kaeufe >= pw('wertung.auszeichnung.kaeufe'),
      ist: kaeufe,
      ziel: pw('wertung.auszeichnung.kaeufe'),
    },
    { id: 'NKA_FRISTGERECHT', erreicht: nka > 0 && !hat(s, 'NKA_FRIST_VERSTRICHEN'), ist: nka, ziel: 1 },
    {
      id: 'STEUER_FRISTGERECHT',
      erreicht: bescheide > 0 && !hat(s, 'STEUERSCHAETZUNG'),
      ist: bescheide,
      ziel: 1,
    },
    { id: 'RESERVE_GEHALTEN', erreicht: reserve >= fenster, ist: Math.min(reserve, fenster), ziel: fenster },
  ];
}
