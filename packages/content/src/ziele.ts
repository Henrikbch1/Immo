/** Zielvorlagen (01 §9, 03 S-37, Z21 T3): Inhalt, kein Code. Die Rechnung liegt im Kern (`wertung/ziele.ts`). */
import daten from '../daten/ziele/vorlagen.json' with { type: 'json' };
import type { ZielVorlage } from './schema/ziele.ts';

/** Das Schema (`schema/ziele.ts`) prüfen die Tests, nicht jeder Start (P-03). */
export const ZIEL_VORLAGEN: readonly ZielVorlage[] = daten.vorlagen as ZielVorlage[];
