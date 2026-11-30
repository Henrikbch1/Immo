# Sprint Z5 – Spiel I: Zustand, Start, Zeit, Cockpit, Post (30.11.2026), mit Design-Durchgang

## Gebaut
- **Design-Durchgang mit dem Skill `frontend-design`** (ADR 0012): Katasterpapier als Grund, Inhalt auf einem weißen
  Blatt, Navigation als Register eines Aktenordners, Spielzeit als Abreißkalender mit Karmin-Kopf. Fira Sans und Fira Sans
  Condensed (OFL, selbst gehostet, im Precache). Tokens hell, dunkel, Kontrast neu belegt und nachgerechnet (Text mindestens
  4,8 : 1). Kartenskala als Petrol-Folge, mit `validate_palette.js --ordinal` (Skill `dataviz`) geprüft. Startseite neu,
  Bereiche als Liste statt sechs gleicher Karten. Alle Seiten auf Rang-Radien und Tokens umgestellt.
- **Rechenkern** (`sim-core` 0.3.0): `Spielstand` als kleine Teilmenge von 02 §1, Startprofile S1 bis S6 über die
  Parameter-Registry (Werte DESIGN nach 01 §5.2, Lebenshaltung GESCHÄTZT, LR-51), Befehle `nachrichtLesen`,
  `ereignisEntscheiden`, `lebenshaltungAnpassen` mit Validierung, Monatsschritt (A01 Gehalt und Lebenshaltung, A14 Abschluss,
  B01 Kalender, B05 Januar, B08 Fristen), Weiter-Modi Monat, bis Datum, bis Ereignis. S4 schwankt über den Zufallsstrom
  `player`. Kontostand mit Rechenweg (`kontoErklaerung`).
- **Speicher** `@immo/storage` (Dexie, ADR 0005 angenommen): Autosave-Slot mit Prüfsumme, Schema- und Regelstand-Prüfung.
- **Oberfläche**: Startassistent `/neu` in drei Schritten (Modus, Startprofil, Start mit Folgenvorschau), „Mit
  Standardwerten starten“ ab Schritt 1. Zeitleiste mit Kalenderblatt, Kontostand, „Weiter“, Menü „Bis zum nächsten
  Ereignis“ und „Bis Jahresende“, Strg+Enter. Cockpit mit Kontostand, Überschuss mit Vormonatsvergleich, Reserve in
  Monaten, Kontoauszug, „Zu entscheiden“, „Demnächst“, „Nächster Schritt“. Posteingang mit Filtern, Monatsgruppen,
  Detailansicht und Entscheidungen, virtualisiert. Buchungsliste unter Finanzen. „Spiel löschen“ in den Einstellungen.
- `code-review` (Stufe medium) über den Sprint-Diff: 9 Befunde (u. a. Überschreiben des Spielstands während des Ladens,
  Wettlauf beim Löschen), alle behoben, je mit Test. 228 Tests grün, `pnpm verify` grün, Determinismus-Hash unverändert.

## Bewusst weggelassen / verschoben
- Aktionspunkte, Makro, Ereigniskatalog (P3). Spieler-Ziel, Hilfestufe und Marktschwierigkeit im Assistenten (Z6 ff.).
- Lernpfad im Assistenten nur als Hinweis (Z18). Die geerbte Wohnung von S5 ist ein Merker, sie kommt mit dem Bestand (Z8).
- Gemeindesuche für S6: vorerst Auswahl aus den 23 Referenzregionen.
- Keyframes, Export/Import `.immosave` (Z8, ADR 0005).

## Bekannte Punkte
- Lebenshaltung S1 bis S6 ist geschätzt (LR-51, Destatis EVS noch nicht ausgewertet).
- Eine offene Entscheidung stoppt jeden Weiter-Modus; 02 nimmt „1 Monat“ davon aus. Der Knopf bleibt bedienbar und meldet
  den Stopp, statt „n offen“ als Hauptknopf zu zeigen (03 K-02).
- Hauptbündel jetzt 237 KB gzip (vorher 156 KB): neue Seiten und Dexie. Aufteilen nach Routen steht an.
- PNG-App-Icons noch im alten Blau, kursiver Fira-Schnitt nicht geladen („geschätzt“ ist künstlich schräg).
- Keine Komponenten-Tests (Testing Library fehlt), kein axe-Lauf. Abnahme per Playwright-Skript (alle Punkte bestanden).
- Region wird jetzt als Referenzregion-ID plus ARS der Referenzregion gespeichert (Bremen `04011`).

## Abnahme-Checkliste
Live-URL `https://henrikbch1.github.io/Immo/` (nach Merge auf `main`).
1. Startseite, „Neues Spiel starten“, „Mit Standardwerten starten“: nach 2 Klicks im Cockpit, Kalender Nov. 2026, 45.000 €.
2. 12 × „Weiter“: Kontostand 54.000,00 €, Kalender Nov. 2027. „Wie wurde das berechnet?“ zeigt 45.000 + 37.200 − 28.200.
3. Seite neu laden: Spiel ist noch da, Startseite bietet „Weiterspielen“.
4. Assistent mit S2 bis S6: Startkapital 80.000, 20.000, 120.000, 30.000 €, bei S6 die eigenen Werte.
5. Posteingang: Monatsabschlüsse nach Monat gruppiert, Öffnen markiert als gelesen. S6 mit Lebenshaltung über Netto: Konto
   im Minus stoppt „Weiter“ mit einer Entscheidung.
6. Design: Register-Reiter links, Abreißkalender oben, Fira-Schrift, Thema dunkel unter Einstellungen. Fußzeile Sprint Z5.
