/**
 * Texte der Katalog-Ereignisse (02 §2.15, Z11 T6). Schlüssel stehen im Katalog (`@immo/data`, `ereignisse/katalog/*.json`):
 * `ev.<Kürzel>.titel`, `ev.<Kürzel>.text` und `lern.<Name>`; Antwortbeschriftungen je Ereignis unter `<Ereignis-ID>/<Options-ID>`.
 * du-Anrede, keine Gedankenstriche, keine Rechts- oder Steuerberatung.
 */

export const EREIGNIS_TEXTE: Readonly<Record<string, string>> = {
  'ev.E01.titel': 'Die Miete ist ausgeblieben',
  'ev.E01.text':
    'Dein Mieter hat die Miete nicht oder nicht vollständig gezahlt. Je früher du reagierst, desto eher bleibt der Rückstand klein. Wartest du, wächst er mit jedem Monat.',
  'ev.E02.titel': 'Der Mieter zahlt gar nicht mehr',
  'ev.E02.text':
    'Seit mehreren Monaten kommt keine Miete mehr an. Die Wohnung ist vermietet, aber ohne Einnahmen. Jetzt entscheidet sich, ob du die Räumung einleitest.',
  'ev.E04.titel': 'Dein Mieter bittet um Stundung',
  'ev.E04.text':
    'Dein Mieter schildert eine knappe Lage und bittet, einen Teil der Miete später zu zahlen. Eine schriftliche Stundung mit Ratenplan hält den Mieter in der Wohnung, kostet dich aber Liquidität.',
  'ev.E11.titel': 'Du kannst die Miete erhöhen',
  'ev.E11.text':
    'Die Miete ist seit mehr als 15 Monaten unverändert. Verlangen darfst du eine Erhöhung ein Jahr nach der letzten, wirksam wird sie frühestens 15 Monate danach; beides ist jetzt erfüllt. Erhöhen darfst du bis zur ortsüblichen Vergleichsmiete und innerhalb der Kappung. Der Assistent in der Einheit rechnet dir den Spielraum vor.',
  'ev.E12.titel': 'Die Indexmiete kann steigen',
  'ev.E12.text':
    'Seit der letzten Anpassung ist ein Jahr vergangen. Bei einer Indexmiete folgt die Miete dem Verbraucherpreisindex, wenn du es in Textform erklärst. Ohne Erklärung bleibt sie, wie sie ist.',
  'ev.E13.titel': 'Der Mieter stimmt nicht zu',
  'ev.E13.text':
    'Dein Mieter hat der Erhöhung nicht zugestimmt. Du kannst auf Zustimmung klagen oder auf die Erhöhung verzichten. Die Klage kostet Gebühren und Zeit.',
  'ev.E09.titel': 'Dein Mieter mindert die Miete',
  'ev.E09.text':
    'Wegen eines Mangels oder laufender Bauarbeiten zahlt dein Mieter weniger Miete. Die Minderung endet, sobald der Mangel behoben ist. Sie ist kein Rückstand.',
  'ev.E26.titel': 'Die Heizung ist ausgefallen',
  'ev.E26.text':
    'Die Heizung in deiner Wohnung läuft nicht mehr. Der Mieter mindert die Miete, bis sie wieder läuft. Du kannst sie notdürftig reparieren lassen, was die Restlebensdauer verkürzt, oder den Tausch planen.',
  'ev.EG1.titel': 'Der Handwerker meldet Mehrkosten',
  'ev.EG1.text':
    'Beim Umbau sind Arbeiten aufgetaucht, die im Angebot nicht standen. Die Mehrkosten zahlst du mit der Abnahme. Günstige Angebote bergen dieses Risiko häufiger.',
  'ev.EG3.titel': 'Die Modernisierung ist abgenommen',
  'ev.EG3.text':
    'Die Arbeiten sind fertig. Du kannst die Kosten anteilig auf die Miete umlegen: acht Prozent der anrechenbaren Kosten im Jahr, begrenzt durch die Kappung. Das vereinfachte Verfahren spart Aufwand, sperrt aber weitere Umlagen grundsätzlich für fünf Jahre.',
  'ev.E22.titel': 'Die Eigentümerversammlung stimmt ab',
  'ev.E22.text':
    'Die Gemeinschaft stimmt über eine Maßnahme ab. Reicht die Rücklage nicht, zahlen alle Eigentümer eine Sonderumlage nach ihrem Anteil. Mit deiner Stimme beeinflusst du das Ergebnis, die Mehrheit entscheidet.',
  'ev.E24.titel': 'Die Gemeinschaft erwägt Elementarschutz',
  'ev.E24.text':
    'Auf der Versammlung steht eine Elementarversicherung zur Wahl. Sie deckt Starkregen und Überschwemmung, die die normale Gebäudeversicherung nicht trägt. Ohne sie zahlst du solche Schäden selbst.',
  'ev.E27.titel': 'Ein Rohr ist gebrochen',
  'ev.E27.text':
    'Wasser läuft aus einer Leitung. Die Reparatur ist erledigt, jetzt zählt, ob die Gebäudeversicherung zahlt. Bei einer Eigentumswohnung ist das die Police der Gemeinschaft. Häufen sich Leitungswasserschäden, kann der Versicherer kündigen.',
  'ev.E28.titel': 'Sturm oder Hagel hat das Dach beschädigt',
  'ev.E28.text':
    'Ein Unwetter hat Ziegel beschädigt. Die Gemeinschaft lässt reparieren. Die Gebäudeversicherung der Gemeinschaft kann den Schaden tragen, wenn Sturm und Hagel versichert sind.',
  'ev.E29.titel': 'Starkregen hat dein Haus überflutet',
  'ev.E29.text':
    'Starkregen oder Rückstau hat Wasser ins Gebäude gedrückt. Die normale Gebäudeversicherung zahlt das nur mit Elementarbaustein. Ohne ihn trägst du den Schaden.',
  'ev.EV1.titel': 'Es hat gebrannt',
  'ev.EV1.text':
    'Ein Brand hat Schäden an der Wohnung oder am Gemeinschaftseigentum verursacht. Bei einer Eigentumswohnung zahlt die Gebäudeversicherung der Gemeinschaft. Brand ist dort in der Regel versichert; reicht die Versicherungssumme nicht, kann der Versicherer kürzen.',
  'ev.E35.titel': 'Ein Dritter fordert Schadenersatz',
  'ev.E35.text':
    'Ein Passant ist auf dem Gehweg gestürzt und fordert Schadenersatz. Ob du haftest, hängt davon ab, wer die Verkehrssicherung trägt und ob sie verletzt wurde. Eine Haus- und Grundbesitzerhaftpflicht prüft solche Ansprüche und deckt sie in der Regel.',
  'ev.E36.titel': 'Öl ist ausgelaufen',
  'ev.E36.text':
    'Aus dem Öltank ist Öl ausgetreten. Die Sanierung des Bodens kann teuer werden. Solche Schäden deckt meist erst eine Gewässerschadenhaftpflicht, die normale Haftpflicht oft nicht.',
  'ev.E38.titel': 'Der Versicherer kündigt die Gebäudeversicherung',
  'ev.E38.text':
    'Nach mehreren Leitungswasserschäden kann der Versicherer kündigen, und hier hat er es getan. Bei einer Eigentumswohnung ist es die Police der Gemeinschaft; im Spiel kümmerst du dich selbst um den neuen Vertrag. Ohne ihn ist das Gebäude ab dem Vertragsende ungedeckt. Nach den Schäden fällt die Prämie meist höher aus.',
  'ev.EV2.titel': 'Die Wohnung steht leer',
  'ev.EV2.text':
    'Seit zwei Monaten ist die Wohnung nicht vermietet. Viele Gebäudeversicherungen verlangen die Meldung längerer Leerstände. Meldest du nicht und es kommt ein Schaden, kürzt der Versicherer die Leistung.',
  'ev.ES1.titel': 'Deine Steuererklärung steht an',
  'ev.ES1.text':
    'Für das vergangene Jahr gibst du die Anlage V ab. Das Hauptbuch liefert Einnahmen, Werbungskosten und Abschreibung. Gibst du nicht rechtzeitig ab, schätzt im Spiel das Finanzamt. Die Regeln dafür stehen in der Erklärung der Steuerzahl.',
  'ev.ES2.titel': 'Der Steuerbescheid verlangt eine Nachzahlung',
  'ev.ES2.text':
    'Das Finanzamt hat die Steuer für das Vorjahr festgesetzt. Die Nachzahlung wird mit dem Bescheid fällig und ist von deinem Konto abgebucht. Im Spiel gibt es keine Vorauszahlungen, die Steuer kommt erst mit dem Bescheid.',
  'ev.ES3.titel': 'Das Finanzamt rechnet ein Jahr neu',
  'ev.ES3.text':
    'Deine Arbeiten am Objekt haben die 15-Prozent-Grenze der ersten drei Jahre überschritten. Der Aufwand zählt damit als Herstellungskosten und wird über die Abschreibung verteilt. Im Spiel rechnet das Finanzamt die betroffenen Jahre rückwirkend neu und ändert den Bescheid. Ob und wie die Rückwirkung im echten Fall greift, ist nicht abschließend geklärt.',
  'ev.E14.titel': 'Die Frist der Abrechnung läuft ab',
  'ev.E14.text':
    'Du musst die Nebenkostenabrechnung innerhalb von zwölf Monaten nach Ende des Abrechnungsjahres zustellen. Nach Fristablauf verlierst du Nachforderungen, ein Guthaben bleibt.',
  'ev.E19.titel': 'Grundsteuer und Gebühren steigen',
  'ev.E19.text':
    'Die Gemeinde erhöht Grundsteuer und Gebühren. Umlagefähig ist das nur, wenn es im Mietvertrag steht. Wer die Erhöhung nicht in der nächsten Abrechnung weitergibt, trägt sie allein.',
  'ev.E33.titel': 'Fernablesbare Zähler werden Pflicht',
  'ev.E33.text':
    'Ende des Jahres müssen Heizungs- und Warmwasserzähler fernablesbar sein. Sonst darf der Mieter ab dem Folgejahr drei Prozent der Heizkosten kürzen. Die Erstinstallation trägst du, sie ist nicht umlagefähig.',
  'ev.EM1.titel': 'Die Bank hat geantwortet',
  'ev.EM1.text':
    'Die Bank meldet sich zu deinem Kreditantrag. Mit einem Angebot kannst du annehmen oder ablehnen. Rückfragen und Absagen stehen ebenfalls hier.',
  'ev.EM2.titel': 'Der Verkäufer hat geantwortet',
  'ev.EM2.text':
    'Der Verkäufer antwortet auf dein Kaufangebot. Bei einem Gegenangebot entscheidest du, ob du darauf eingehst. Sagst du nichts, verfällt es.',
  'ev.EP1.titel': 'Im Alltag ändert sich etwas',
  'ev.EP1.text':
    'Ein Ereignis in deinem Leben, ein Umzug, ein Jobwechsel oder eine größere Anschaffung, kostet Zeit und Geld. Ein Liquiditätspuffer fängt solche Monate auf. Das Ereignis hat im Spiel noch keine Geldwirkung.',
  'ev.EP2.titel': 'Dir wird eine neue Stelle angeboten',
  'ev.EP2.text':
    'Eine andere Firma will dich haben und zahlt mehr. Die Einarbeitung kostet Zeit, und für die Bank gilt dein Einkommen in der Probezeit noch nicht als sicher. Wenn du gerade ein Darlehen brauchst, überleg dir den Zeitpunkt.',
  'ev.EP3.titel': 'Deine Firma meldet Kurzarbeit an',
  'ev.EP3.text':
    'Ab nächstem Monat arbeitest du nur noch die Hälfte. Die Arbeitsagentur ersetzt einen Teil des fehlenden Lohns, aber nicht alles. Deine Raten laufen in voller Höhe weiter.',
  'ev.EP4.titel': 'Du fällst für längere Zeit krank aus',
  'ev.EP4.text':
    'Die sechs Wochen Lohnfortzahlung sind vorbei. Ab nächstem Monat zahlt die Krankenkasse, das ist weniger als dein Gehalt. Um deine Immobilien musst du dich trotzdem kümmern, selbst oder mit Hilfe.',
  'ev.EP5.titel': 'Dein Auto ist kaputt',
  'ev.EP5.text':
    'Die Werkstatt nennt dir einen Preis für die Reparatur. Ohne Auto dauert jeder Weg zu Besichtigungen und Mietern länger.',
  'ev.EP6.titel': 'Deine Firma belohnt dich',
  'ev.EP6.text': 'Es war ein gutes Jahr. Du kannst dir eine Prämie auszahlen lassen oder freie Tage nehmen.',
  'ev.EP7.titel': 'Ein Kunde will dich für ein großes Projekt',
  'ev.EP7.text':
    'Der Auftrag bringt einige Monate lang deutlich mehr Geld. In dieser Zeit bleibt wenig für deine Immobilien übrig.',
  'lern.mietausfall':
    'Ein Mieter, der zahlt, ist wichtiger als jeder Hebel. Schriftlich zu reagieren schützt dich, wenn es später vor Gericht geht.',
  'lern.probezeit':
    'Viele Banken geben in der Probezeit kein Darlehen, weil dir in dieser Zeit leichter gekündigt werden kann. Im Spiel lehnt so lange jede Bank ab. In Wirklichkeit helfen manchmal eine Übernahmezusage der Firma oder ein zweiter Kreditnehmer.',
  'lern.kurzarbeit':
    'Kurzarbeitergeld ersetzt 60 Prozent des Nettolohns, der ausfällt, mit Kind 67 Prozent. Gerechnet wird mit Pauschalen. Wer nur knapp über seinen Raten verdient, braucht dafür ein Polster.',
  'lern.krankengeld':
    'Krankengeld beträgt 70 Prozent vom Brutto, höchstens 90 Prozent vom Netto. Davon gehen noch Sozialbeiträge ab. Für dieselbe Krankheit gibt es in drei Jahren höchstens 78 Wochen, die Lohnfortzahlung zählt mit.',
  'lern.zeitgeld':
    'Zeit ist bei Immobilien auch Geld wert. Wer selbst besichtigt, verwaltet und verhandelt, spart Gebühren und findet mehr.',
  'lern.raeumung':
    'Eine Räumung ist ein gerichtliches Verfahren. Eigenmächtiges Räumen ist verboten und kann dich teuer zu stehen kommen.',
  'lern.stundung':
    'Eine Stundung schriftlich zu vereinbaren schützt beide Seiten. Mündliche Zusagen lassen sich später kaum beweisen.',
  'lern.mieterhoehung':
    'Eine Erhöhung nach § 558 BGB braucht Textform, Begründung und Zeit. Zustimmung ist nicht selbstverständlich, bei Ablehnung bleibt nur die Klage.',
  'lern.minderung':
    'Eine Minderung kürzt die Miete kraft Gesetz, du musst sie nicht vereinbaren. Ihre Höhe ist im Spiel vereinfacht.',
  'lern.heizung':
    'Fällt die Heizung aus, entscheidest du zwischen Notreparatur und Tausch. Bei einem Tausch lohnt sich der Blick auf Förderung und Umlage nach § 559e BGB.',
  'lern.mehrkosten':
    'Ein Festpreisangebot gilt nur für den beschriebenen Umfang. Unvorhergesehenes kann extra kosten.',
  'lern.umlage559':
    'Nur Modernisierung ist umlagefähig, Instandhaltung nie. Die Umlage ist begrenzt: drei Euro je Quadratmeter Wohnfläche im Monat, in sechs Jahren, bei niedriger Miete zwei Euro.',
  'lern.sonderumlage':
    'Eine Sonderumlage trifft alle Eigentümer nach Miteigentumsanteil. Sie ist nicht umlagefähig auf den Mieter, solange es Instandhaltung ist.',
  'lern.elementar':
    'Elementarschäden sind in der Gebäudeversicherung nicht enthalten. Wer nicht versichert, trägt das Risiko, auch fern von Gewässern.',
  'lern.schadenmeldung':
    'Schäden meldest du unverzüglich, so verlangen es die Versicherungsbedingungen. Im Spiel gilt dafür eine feste Frist, sie steht bei jedem Schaden. Eine Meldung kann die Prämie erhöhen, ein kleiner Schaden unter dem Selbstbehalt lohnt die Meldung nicht.',
  'lern.kuendigung':
    'Wer oft Schäden meldet, zahlt meist mehr, und der Versicherer kann kündigen. Leitungen zu sanieren ist oft günstiger als ein neuer Vertrag.',
  'lern.leerstand':
    'Leerstand ist eine Obliegenheit: Melden schützt deinen Anspruch. Bei Verstoß darf der Versicherer kürzen.',
  'lern.steuererklaerung':
    'Wer vermietet, erklärt die Einkünfte jedes Jahr in der Anlage V. Das Ergebnis ist Einnahmen minus Werbungskosten. Zu den Werbungskosten zählen Zinsen, Hausgeld und die Abschreibung, das Spiel zeigt die Abschreibung getrennt. Tilgung gehört nicht dazu.',
  'lern.bescheid':
    'Im Spiel kommt die Steuer auf deine Vermietung erst mit dem Bescheid des Folgejahres. Vorauszahlungen gibt es nicht, deshalb schlägt ein gutes Jahr später auf dein Konto durch.',
  'lern.anschaffungsnah':
    'Wer in den ersten drei Jahren nach der Anschaffung mehr als 15 Prozent der Gebäudekosten (netto) in Instandsetzung und Modernisierung steckt, hat Herstellungskosten statt sofort abziehbarem Aufwand. Im Spiel zählen alle Rechnungen dieser 36 Monate ab dem Nutzen-Lasten-Wechsel zusammen.',
  'lern.nkafrist':
    'Die Abrechnungsfrist ist eine Ausschlussfrist. Eine WEG-Abrechnung abzuwarten entschuldigt nicht.',
  'lern.grundsteuer':
    'Du kannst nur Kosten umlegen, die im Mietvertrag vereinbart sind. Eine nicht umgelegte Erhöhung ist ein typischer Fehler.',
  'lern.zaehler':
    'Fehlt die Fernablesung, darf der Mieter kürzen. Die Kürzung trifft nur den Heizkostenanteil.',
  'lern.kreditangebot':
    'Ein Kreditangebot gilt befristet. Vergleiche Zins, Bindung und Tilgung, bevor du annimmst.',
  'lern.puffer': 'Rücklagen für das eigene Leben gehören neben die Rücklage für die Immobilie.',
};

/** Beschriftung der Antworten je Ereignis, Schlüssel `<Ereignis-ID>/<Options-ID>`. */
export const EREIGNIS_OPTION_TEXTE: Readonly<Record<string, string>> = {
  'E-S1-steuererklaerung/abgeben': 'Erklärung abgeben',
  'E-S2-bescheid/verstanden': 'Verstanden',
  'E-S3-aenderung/verstanden': 'Verstanden',
  'E-01-zahlungsverzug/mahnen': 'Mahnen',
  'E-01-zahlungsverzug/stunden': 'Stunden',
  'E-01-zahlungsverzug/kuendigen': 'Kündigen',
  'E-01-zahlungsverzug/abwarten': 'Abwarten',
  'E-02-zahlungsausfall/raeumungsklage': 'Räumungsklage einreichen',
  'E-02-zahlungsausfall/abwarten': 'Abwarten',
  'E-04-stundungsanfrage/annehmen': 'Stundung annehmen',
  'E-04-stundungsanfrage/ablehnen': 'Ablehnen',
  'E-11-erhoehungsfenster/pruefen': 'Spielraum prüfen',
  'E-11-erhoehungsfenster/spaeter': 'Später',
  'E-12-indexanpassung/pruefen': 'Anpassung prüfen',
  'E-12-indexanpassung/spaeter': 'Später',
  'E-13-erhoehung-abgelehnt/klage': 'Auf Zustimmung klagen',
  'E-13-erhoehung-abgelehnt/verzichten': 'Verzichten',
  'E-09-mangelanzeige/verstanden': 'Verstanden',
  'E-26-heizungsausfall/notreparatur': 'Notreparatur beauftragen',
  'E-26-heizungsausfall/tausch': 'Heizungstausch planen',
  'E-26-heizungsausfall/abwarten': 'Abwarten',
  'E-G1-mehrkosten-im-bau/verstanden': 'Verstanden',
  'E-G3-modernisierung-abgenommen/regulaer': 'Umlage regulär erklären',
  'E-G3-modernisierung-abgenommen/einfach': 'Vereinfachtes Verfahren',
  'E-G3-modernisierung-abgenommen/verzichten': 'Nicht umlegen',
  'E-22-sonderumlage/zustimmen': 'Zustimmen',
  'E-22-sonderumlage/ablehnen': 'Ablehnen',
  'E-22-sonderumlage/enthalten': 'Enthalten',
  'E-24-elementarschutz/abschliessen': 'Elementar abschließen',
  'E-24-elementarschutz/verzichten': 'Verzichten',
  'E-27-leitungswasser/melden': 'Beim Versicherer melden',
  'E-27-leitungswasser/selbstTragen': 'Selbst tragen',
  'E-28-sturm-hagel/melden': 'Beim Versicherer melden',
  'E-28-sturm-hagel/selbstTragen': 'Selbst tragen',
  'E-29-starkregen/melden': 'Beim Versicherer melden',
  'E-29-starkregen/selbstTragen': 'Selbst tragen',
  'E-V1-brand/melden': 'Beim Versicherer melden',
  'E-V1-brand/selbstTragen': 'Selbst tragen',
  'E-35-haftpflicht/melden': 'Beim Versicherer melden',
  'E-35-haftpflicht/selbstTragen': 'Selbst tragen',
  'E-36-gewaesserschaden/melden': 'Beim Versicherer melden',
  'E-36-gewaesserschaden/selbstTragen': 'Selbst tragen',
  'E-38-versicherer-kuendigt/neuAbschliessen': 'Neue Versicherung abschließen',
  'E-38-versicherer-kuendigt/abwarten': 'Abwarten',
  'E-V2-leerstand/melden': 'Leerstand melden',
  'E-V2-leerstand/nichtMelden': 'Nicht melden',
  'E-14-nka-frist/verstanden': 'Verstanden',
  'E-19-grundsteuer/verstanden': 'Verstanden',
  'E-33-zaehler/verstanden': 'Verstanden',
  'E-M1-bankangebot/annehmen': 'Annehmen',
  'E-M1-bankangebot/ablehnen': 'Ablehnen',
  'E-M1-bankangebot/ok': 'Verstanden',
  'E-M2-verkaeufer-gegenangebot/annehmen': 'Annehmen',
  'E-M2-verkaeufer-gegenangebot/ablehnen': 'Ablehnen',
  'E-M2-verkaeufer-gegenangebot/ok': 'Verstanden',
  'E-P1-lebensereignis/verstanden': 'Verstanden',
  'E-P2-stelle/wechseln': 'Stelle wechseln',
  'E-P2-stelle/bleiben': 'Bleiben',
  'E-P3-kurzarbeit/sparen': 'Ausgaben senken',
  'E-P3-kurzarbeit/weiter': 'Weiterleben wie bisher',
  'E-P4-krankheit/hilfe': 'Hilfe bezahlen',
  'E-P4-krankheit/allein': 'Selbst weitermachen',
  'E-P5-auto/reparieren': 'Reparieren lassen',
  'E-P5-auto/ohne': 'Ohne Auto auskommen',
  'E-P6-praemie/geld': 'Prämie auszahlen lassen',
  'E-P6-praemie/zeit': 'Freie Tage nehmen',
  'E-P7-auftrag/annehmen': 'Auftrag annehmen',
  'E-P7-auftrag/ablehnen': 'Absagen',
};

export const EREIGNIS_TEXT_SCHLUESSEL: ReadonlySet<string> = new Set(Object.keys(EREIGNIS_TEXTE));

/** Beschriftung einer Antwort; ohne Katalogtext die allgemeine Beschriftung `fallback`. */
export function ereignisOptionText(
  ereignisId: string,
  optionId: string,
  fallback: (id: string) => string,
): string {
  return EREIGNIS_OPTION_TEXTE[`${ereignisId}/${optionId}`] ?? fallback(optionId);
}
