/** Begründungen des Hausgeld-Übersetzers (AK-S25-1): zu jedem Code des Katalogs ein Satz. */
export const BETRKV_NAME: Readonly<Record<number, string>> = {
  1: 'laufende öffentliche Lasten, etwa Grundsteuer',
  2: 'Wasserversorgung',
  3: 'Entwässerung',
  4: 'Heizung',
  5: 'Warmwasser',
  7: 'Aufzug',
  8: 'Müllbeseitigung und Straßenreinigung',
  9: 'Gebäudereinigung',
  10: 'Gartenpflege',
  11: 'Beleuchtung und Allgemeinstrom',
  12: 'Schornsteinreinigung',
  13: 'Sach- und Haftpflichtversicherung',
  14: 'Hauswart',
  15: 'Antennen- und Kabelanlage',
  16: 'Wascheinrichtung',
  17: 'sonstige Betriebskosten, nur wenn im Mietvertrag einzeln benannt',
};

const NICHT: Readonly<Record<string, string>> = {
  'nicht.verwaltung': 'Verwaltungskosten sind nach § 1 Abs. 2 BetrKV nie umlagefähig. Sie bleiben bei dir.',
  'nicht.kontofuehrung': 'Die Kontoführung gehört zur Verwaltung und ist nie umlagefähig.',
  'nicht.versammlung': 'Kosten der Eigentümerversammlung sind Verwaltungskosten und nie umlagefähig.',
  'nicht.pauschale': 'Eine Verwaltungspauschale ist Verwaltung und nie umlagefähig.',
  'nicht.instandhaltung': 'Instandhaltung und Reparaturen trägst du als Vermieter (§ 1 Abs. 2 BetrKV).',
  'nicht.modernisierung':
    'Modernisierung ist keine Betriebskostenposition. Eine Mieterhöhung wegen Modernisierung ist ein eigener Weg.',
  'nicht.anschaffung': 'Neuanschaffungen sind Investitionen und nicht umlagefähig.',
  'nicht.ruecklage':
    'Die Rücklage ist Vermögensaufbau der Gemeinschaft und nicht umlagefähig. Sie bleibt bei dir.',
  'nicht.sonderumlage': 'Eine Sonderumlage finanziert meist eine Instandsetzung und ist nicht umlagefähig.',
  'nicht.versicherung': 'Diese Versicherung nennt § 2 BetrKV nicht. Sie bleibt bei dir.',
  'nicht.co2': 'Den Vermieteranteil der CO₂-Kosten trägst du nach dem Stufenmodell des CO2KostAufG.',
  'nicht.kabel': 'Die Grundgebühr des Kabelanschlusses ist seit dem 1. Juli 2024 nicht mehr umlagefähig.',
  'nicht.rauchmelderMiete':
    'Nach der Rechtsprechung im Vault nicht umlagefähig (BGH VIII ZR 379/20). Die Primärquelle ist noch zu prüfen.',
  'nicht.leerstand': 'Kosten für Monate ohne Mieter bleiben bei dir.',
};

/** Satz zur Position; `null`, wenn der Code unbekannt ist (der Test sichert die Vollständigkeit). */
export function grundText(code: string): string | null {
  const m = /^betrkv\.nr(\d+)$/.exec(code);
  if (m) {
    const nr = Number(m[1]);
    const name = BETRKV_NAME[nr];
    return name
      ? `Nr. ${nr} des § 2 BetrKV: ${name}. Du kannst sie umlegen, wenn der Mietvertrag es vereinbart.`
      : null;
  }
  return NICHT[code] ?? null;
}
