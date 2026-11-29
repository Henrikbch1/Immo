/** ARS im Suchparameter der Regionen-Seite (eigene Datei, damit das Hauptbündel klein bleibt). */
const ARS_LAENGEN = [2, 5, 9, 12] as const;

/**
 * ARS aus dem Suchparameter. Von Hand eingegebene Ziffern liest der Router als Zahl und verliert die
 * führende Null; sie wird bis zur nächsten gültigen ARS-Länge ergänzt.
 */
export function arsAusSuche(wert: unknown): string | undefined {
  const s = typeof wert === 'number' && Number.isSafeInteger(wert) && wert >= 0 ? String(wert) : wert;
  if (typeof s !== 'string' || !/^\d{1,12}$/.test(s)) return undefined;
  const laenge = ARS_LAENGEN.find((l) => l >= s.length) ?? 12;
  return s.padStart(laenge, '0');
}
