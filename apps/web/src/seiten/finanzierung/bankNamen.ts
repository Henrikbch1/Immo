/** Namen der Banken im Spiel, erfunden und ohne Bezug zu echten Instituten. V1 bis V3 erreichst du nur über den Kreditvermittler. */
export const BANK_NAME: Readonly<Record<string, string>> = {
  B1: 'Stadtsparkasse',
  B2: 'Regionalbank',
  B3: 'Direktbank',
  V1: 'Hypothekenbank',
  V2: 'Genossenschaftsbank',
  V3: 'Pfandbriefbank',
};

export function bankName(id: string): string {
  return BANK_NAME[id] ?? `Bank ${id}`;
}
