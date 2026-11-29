/**
 * Quellen der Regionaldaten (Sprint Z4). Stufe: 1 Primaertext (Gesetz, Verordnung), 4 Sekundaerquelle,
 * 5 eigene Projektdokumentation (Annahme, die Stufenskala ist in docs/plan/05 nicht ausgefuehrt).
 * URLs nur, wenn sie in docs/research/25 stehen. Abruf und Pruefung am 27.11.2026.
 */
import type { Quelle } from '../schema.ts';

const AMTLICH = 'Amtliches Werk, nicht urheberrechtlich geschützt (§ 5 UrhG)';
const ABGERUFEN = '2026-11-27';

export const regionaleQuellen: readonly Quelle[] = [
  {
    quelle_id: 'nds-nmischuv',
    titel:
      'Verordnung zur Festlegung des Anwendungsbereichs bundesrechtlicher Mieterschutzvorschriften (Niedersächsische Mieterschutzverordnung, NMiSchuV), Nds. GVBl. 2024 Nr. 122',
    herausgeber: 'Land Niedersachsen',
    stufe: 1,
    url: 'https://www.verkuendung-niedersachsen.de/api/ndsgvbl/2024/122/0/nds-gvbl-2024-122.pdf',
    lizenz: AMTLICH,
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'nds-nmischuv-aend',
    titel:
      'Änderungsverordnung vom 03.12.2025 zur NMiSchuV, Nds. GVBl. 2025 Nr. 93 (Verlängerung bis 31.12.2029)',
    herausgeber: 'Land Niedersachsen',
    stufe: 1,
    url: 'https://www.verkuendung-niedersachsen.de/ndsgvbl/2025/93/',
    lizenz: AMTLICH,
    veroeffentlicht: '2025-12-03',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'nds-250-vo',
    titel:
      'Niedersächsische Verordnung zur Bestimmung von Gebieten mit angespannten Wohnungsmärkten im Sinne des § 250 des Baugesetzbuchs, Nds. GVBl. 2025 Nr. 91',
    herausgeber: 'Land Niedersachsen',
    stufe: 1,
    url: 'https://www.mw.niedersachsen.de/download/224034',
    lizenz: AMTLICH,
    veroeffentlicht: '2025-11-27',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'nrw-mietschvo',
    titel:
      'Verordnung zur Festlegung des Anwendungsbereiches bundesrechtlicher Mieterschutzvorschriften im Land Nordrhein-Westfalen (Mieterschutzverordnung NRW, MietSchVO NRW), GV. NRW. 2025 S. 111, mit Anlage',
    herausgeber: 'Land Nordrhein-Westfalen',
    stufe: 1,
    url: 'https://recht.nrw.de/lrgv/rechtsverordnung/07112025-mieterschutzverordnung-nrw-mietschvo-nrw/',
    lizenz: AMTLICH,
    veroeffentlicht: '2025-01-28',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'nrw-mietschvo-aend',
    titel: 'Änderungsverordnung vom 28.10.2025 zur MietSchVO NRW, GV. NRW. 2025 S. 848',
    herausgeber: 'Land Nordrhein-Westfalen',
    stufe: 1,
    url: 'https://recht.nrw.de/gvnrw/2025-s848',
    lizenz: AMTLICH,
    veroeffentlicht: '2025-10-28',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'hb-mietenbegrenzungsvo',
    titel:
      'Verordnung über die zulässige Miethöhe gemäß § 556d Absatz 2 BGB (Mietenbegrenzungsverordnung), Brem.GBl. 2025 Nr. 127, S. 1254',
    herausgeber: 'Freie Hansestadt Bremen',
    stufe: 1,
    url: 'https://www.gesetzblatt.bremen.de/fastmedia/218/2025_11_28_GBl_Nr_0127_signed.pdf',
    lizenz: AMTLICH,
    veroeffentlicht: '2025-11-28',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'hb-kappungsgrenzenvo',
    titel:
      'Verordnung zur Senkung der Kappungsgrenze gemäß § 558 Absatz 3 BGB (Kappungsgrenzen-Verordnung), Brem.GBl. 2024 S. 598',
    herausgeber: 'Freie Hansestadt Bremen',
    stufe: 1,
    lizenz: AMTLICH,
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'bgb-556d',
    titel: 'Bürgerliches Gesetzbuch, § 556d (zulässige Miethöhe bei Mietbeginn, Mietpreisbremse)',
    herausgeber: 'Bundesrepublik Deutschland, gesetze-im-internet.de',
    stufe: 1,
    lizenz: AMTLICH,
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'bgb-558',
    titel: 'Bürgerliches Gesetzbuch, § 558 Absatz 3 (Kappungsgrenze)',
    herausgeber: 'Bundesrepublik Deutschland, gesetze-im-internet.de',
    stufe: 1,
    lizenz: AMTLICH,
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'bgb-577a',
    titel: 'Bürgerliches Gesetzbuch, § 577a (Kündigungsbeschränkung bei Wohnungsumwandlung)',
    herausgeber: 'Bundesrepublik Deutschland, gesetze-im-internet.de',
    stufe: 1,
    url: 'https://www.gesetze-im-internet.de/bgb/__577a.html',
    lizenz: AMTLICH,
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'haufe-nds-gemeindeliste',
    titel:
      'Haufe: Niedersachsen führt Mietpreisbremse ein (Gemeindeliste, Kappungsgrenze und Kündigungssperrfrist), Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: 'https://www.haufe.de/immobilien/wirtschaft-politik/niedersachsen-fuehrt-mietpreisbremse-ein_84342_383998.html',
    lizenz: 'Urheberrechtlich geschützt, nur Fakten übernommen, kein Textauszug',
    veroeffentlicht: '2025-11-28',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'plan-09-fokuslaender',
    titel: 'Projektplan 09: Fokusländer, Referenzregionen, Marktzahlen, Zweckentfremdung',
    herausgeber: 'Immo-Projekt (eigene Dokumentation)',
    stufe: 5,
    lizenz: 'Eigene Projektdokumentation',
    abgerufen_am: ABGERUFEN,
  },
  {
    quelle_id: 'research-24-hebesaetze',
    titel: 'Recherche 24: Webrecherche Länder NDS, NRW, HB (Hebesätze Grundsteuer B, Bandbreite)',
    herausgeber: 'Immo-Projekt (eigene Dokumentation)',
    stufe: 5,
    lizenz: 'Eigene Projektdokumentation',
    abgerufen_am: ABGERUFEN,
  },
];
