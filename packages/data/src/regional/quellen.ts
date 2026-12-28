/**
 * Quellen der Regionaldaten (Sprint Z4). Stufe: 1 Primaertext (Gesetz, Verordnung), 2 amtliche Statistik,
 * 4 Sekundaerquelle, 5 eigene Projektdokumentation (Annahme, die Stufenskala ist in docs/plan/05 nicht ausgefuehrt).
 * URLs nur, wenn sie in docs/research/25 oder in den Rechercheberichten vom 29.11.2026 stehen.
 * Abruf und Pruefung am 27.11.2026 (NDS, NRW, HB) und am 29.11.2026 (uebrige Laender, Destatis).
 */
import type { Quelle } from '../schema.ts';

const AMTLICH = 'Amtliches Werk, nicht urheberrechtlich geschützt (§ 5 UrhG)';
const ABGERUFEN = '2026-11-27';
const ABGERUFEN_LAENDER = '2026-11-29';
const ABGERUFEN_ZL = '2026-12-28';
const HAUFE_LIZENZ = 'Urheberrechtlich geschützt, nur Fakten übernommen, kein Textauszug';
const HAUFE_MPB = 'https://www.haufe.de/immobilien/verwaltung/mietpreisbremse-in-diesen-staedten-gilt-sie/';
const HAUFE_KAPPUNG =
  'https://www.haufe.de/immobilien/verwaltung/mietpreisdeckel-regelungen-der-bundeslaender-zur-kappungsgrenze/';
const DESTATIS_REALSTEUERN =
  'https://www.destatis.de/DE/Themen/Staat/Steuern/Steuereinnahmen/Publikationen/Downloads-Realsteuern/';
const DL_DE =
  'Datenlizenz Deutschland, Namensnennung, Version 2.0 (dl-de/by-2-0), Quelle: Statistisches Bundesamt';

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
  {
    quelle_id: 'haufe-mpb-bw-by-th',
    titel:
      'Haufe: Mietpreisbremse in Baden-Württemberg, Bayern und Thüringen (Gemeindelisten), Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_MPB}mietpreisbremse-in-baden-wuerttemberg-bayern-und-thueringen_258_334646.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-kappung-bw-by-th',
    titel: 'Haufe: Kappungsgrenze in Baden-Württemberg, Bayern und Thüringen, Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_KAPPUNG}kappungsgrenze-in-baden-wuerttemberg-bayern-und-thueringen_258_275638.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-bgh-viii-zr-161-24',
    titel: 'Haufe: BGH, Urteil vom 06.08.2025, VIII ZR 161/24 (Kündigungssperrfrist Bayern, Fassung 2021)',
    herausgeber: 'Haufe',
    stufe: 4,
    url: 'https://www.haufe.de/id/entscheidung/bgh-urteil-vom-06082025-viii-zr-16124-HI16909002.html',
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-mpb-he-nrw-rp-sl',
    titel: 'Haufe: Mietpreisbremse in Hessen, NRW, Rheinland-Pfalz und Saarland, Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_MPB}mietpreisbremse-in-hessen-nrw-rheinland-pfalz-und-saarland_258_334650.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-kappung-he-nrw-rp-sl',
    titel: 'Haufe: Kappungsgrenze in Hessen, NRW, Rheinland-Pfalz und Saarland, Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_KAPPUNG}kappungsgrenze-in-hessen-nrw-rheinland-pfalz-saarland_258_275642.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-he-mischuv-2026',
    titel: 'Haufe: Mietpreisbremse in Hessen (Mieterschutzverordnung vom 17.11.2026), Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: 'https://www.haufe.de/immobilien/wirtschaft-politik/mietpreisbremse-in-hessen_84342_328508.html',
    lizenz: HAUFE_LIZENZ,
    veroeffentlicht: '2026-11-20',
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-mpb-hb-hh-nds-sh-mv',
    titel:
      'Haufe: Mietpreisbremse in Bremen, Hamburg, Niedersachsen, Schleswig-Holstein und Mecklenburg-Vorpommern',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_MPB}mietpreisbremse-in-bremen-hamburg-niedersachsen-s-h-mv_258_334648.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-kappung-hb-hh-nds-sh-mv',
    titel:
      'Haufe: Kappungsgrenze in Bremen, Hamburg, Niedersachsen, Schleswig-Holstein und Mecklenburg-Vorpommern',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_KAPPUNG}kappungsgrenze-in-bremen-hamburg-niedersachsen-s-h-m-v_258_275640.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-mpb-be-bb-sn-st',
    titel: 'Haufe: Mietpreisbremse in Berlin, Brandenburg, Sachsen und Sachsen-Anhalt, Sekundärquelle',
    herausgeber: 'Haufe',
    stufe: 4,
    url: `${HAUFE_MPB}mietpreisbremse-in-berlin-brandenburg-sachsen-sachsen-anhalt_258_334652.html`,
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'haufe-250-laender',
    titel:
      'Haufe: Baulandmobilisierungsgesetz, das planen die Bundesländer (Umwandlungsschutz nach § 250 BauGB)',
    herausgeber: 'Haufe',
    stufe: 4,
    url: 'https://www.haufe.de/immobilien/wirtschaft-politik/baulandmobilisierungsgesetz-das-planen-die-bundeslaender_84342_547308.html',
    lizenz: HAUFE_LIZENZ,
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'recherche-laender-2026-11-29',
    titel:
      'Rechercheberichte vom 29.11.2026 zu den übrigen Ländern (Websuche, Suchtreffer ohne gelesenen Primärtext)',
    herausgeber: 'Immo-Projekt (eigene Dokumentation)',
    stufe: 5,
    lizenz: 'Eigene Projektdokumentation',
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'destatis-realsteuervergleich-2021',
    titel:
      'Statistisches Bundesamt: Realsteuervergleich 2021, Fachserie 14 Reihe 10.1, Tabelle 6.1 (gewogene Durchschnittshebesätze, Gemeinden insgesamt)',
    herausgeber: 'Statistisches Bundesamt (Destatis)',
    stufe: 2,
    url: `${DESTATIS_REALSTEUERN}realsteuervergleich-2141010217004.pdf`,
    lizenz: DL_DE,
    veroeffentlicht: '2022-08-29',
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'destatis-realsteuervergleich-2025',
    titel:
      'Statistisches Bundesamt: Statistischer Bericht Realsteuervergleich 2025, Tabelle 71231-b01 (gewogener Durchschnittshebesatz der Gewerbesteuer nach Ländern)',
    herausgeber: 'Statistisches Bundesamt (Destatis)',
    stufe: 2,
    url: `${DESTATIS_REALSTEUERN}statistischer-bericht-realsteuervergleich-2141010257005.xlsx?__blob=publicationFile&v=3`,
    lizenz: DL_DE,
    veroeffentlicht: '2026-10-15',
    abgerufen_am: ABGERUFEN_LAENDER,
  },
  {
    quelle_id: 'zensus-2022-miete',
    titel:
      'Zensus 2022: Durchschnittliche Nettokaltmiete und Anzahl der Wohnungen in Gitterzellen (1 km), je Kreis gemittelt',
    herausgeber: 'Statistische Ämter des Bundes und der Länder',
    stufe: 2,
    url: 'https://www.destatis.de/static/DE/zensus/gitterdaten/Durchschnittliche_Nettokaltmiete_und_Anzahl_der_Wohnungen.zip',
    lizenz:
      'Datenlizenz Deutschland, Namensnennung, Version 2.0 (dl-de/by-2-0), Quelle: Statistische Ämter des Bundes und der Länder, 2025, Daten verändert (je Kreis gemittelt)',
    veroeffentlicht: '2025-07-08',
    abgerufen_am: ABGERUFEN_ZL,
  },
  {
    quelle_id: 'lsa-grundstuecksmarkt-2025',
    titel:
      'Land Sachsen-Anhalt: Grundstücksmarkt in Sachsen-Anhalt auf stabilem Niveau (Pressemitteilung zu den Grundstücksmarktinformationen 2025), Suchauszug',
    herausgeber: 'Land Sachsen-Anhalt',
    stufe: 4,
    url: 'https://www.sachsen-anhalt.de/fileadmin/tsa_rssinclude/ressort_05_06_2025_pressemitteilung_grundstuecksmarkt-in-sachsen-anhalt-auf-stabilem-niveau.pdf',
    lizenz: HAUFE_LIZENZ,
    veroeffentlicht: '2025-06-05',
    abgerufen_am: ABGERUFEN_ZL,
  },
  {
    quelle_id: 'plan-zl-laender',
    titel: 'Sprintplan ZL: Referenzregionen der übrigen 13 Länder',
    herausgeber: 'Immo-Projekt (eigene Dokumentation)',
    stufe: 5,
    lizenz: 'Eigene Projektdokumentation',
    abgerufen_am: ABGERUFEN_ZL,
  },
];
