// Pflichtvermerke, wörtlich nach BKG "Nutzungsbedingungen und Quellenvermerk VG250 und VG250-EW"
// (Stand Dokument 19.08.2025) und "Aufstellung der Datenurheber/Bereitsteller" (Stand 09.07.2026).

export const BKG_VERMERK =
  '© BKG (2026) dl-de/by-2-0, Datenquellen: https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf';

/** Verlinkungspflicht auf Webseiten: Text des Links und Ziel. */
export const BKG_LINKS = [
  { text: 'BKG', url: 'https://www.bkg.bund.de' },
  { text: 'dl-de/by-2-0', url: 'https://www.govdata.de/dl-de/by-2-0' },
] as const;

export const BKG_DATENQUELLEN_URL =
  'https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf';

/** Veränderungshinweis (Pflicht, weil die Daten bearbeitet wurden). */
export const VERAENDERUNGSHINWEIS =
  'Geometrien vereinfacht und auf Länder und Kreise reduziert, Gebietsliste aus Schlüsseln, Einwohnerzahlen und Flächen zusammengestellt.';

export const DESTATIS_VERMERK =
  '© Daten (im Auftrag der Herausgebergemeinschaft Statistische Ämter des Bundes und der Länder) Statistisches Bundesamt (Destatis), 2026';

export const DESTATIS_FUER = [
  'Einwohnerzahlen',
  'Katasterflächen',
  'Statistische Schlüssel (Gemeindeverzeichnis)',
] as const;

export const DESTATIS_LIZENZ = {
  text: 'dl-de/by-2-0',
  url: 'https://www.govdata.de/dl-de/by-2-0',
} as const;

export const VG250_DATENSATZ = {
  name: 'Verwaltungsgebiete 1 : 250 000 mit Einwohnerzahlen (VG250-EW)',
  stand: '31.12.2025',
  uri: 'https://daten.gdz.bkg.bund.de/produkte/vg/vg250-ew_ebenen_1231/aktuell/',
  datenbezug: '29.11.2026',
} as const;
