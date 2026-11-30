# ADR 0012 – Gestaltung: Katasterpapier, Register und Abreißkalender

**Status:** angenommen (30.11.2026, vor Z5) · ergänzt ADR 0006 und `03-ux-ui.md` §4 · erarbeitet mit dem Skill `frontend-design`

## Kontext
Bis Z4 sah die App aus wie jede Tailwind-Vorlage: Systemschrift, Blau als einzige Farbe, sechs gleiche Karten mit Rundung
und Schatten. Nutzer-Feedback vom 29.11.2026 verlangt weniger KI-Muster (keine Pillen, keine Mittelpunkte, keine
Gedankenstriche). Mit Z5 bekommt das Spiel Zeit und Zustand. Ab hier entstehen die Bildschirme, die man täglich sieht
(Cockpit, Posteingang, Zeitleiste). Die Gestaltung wird deshalb jetzt festgelegt, nicht erst am Ende.

## Gegenstand, Publikum, Aufgabe
- **Gegenstand:** Immobilien kaufen und verwalten in Deutschland. Die Welt dahinter besteht aus Flurkarten, Grundbuch,
  Kontoauszügen, Aktenordnern und Monatsabschlüssen.
- **Publikum:** Erwachsene ohne Vorwissen, die eine echte Entscheidung vorbereiten (Persona „Lena, 29“).
- **Aufgabe der Oberfläche:** Geld über Zeit sichtbar und nachvollziehbar machen. Jede Zahl lässt sich erklären.

## Entscheidung

### Farbe (hell)
| Name | Hex | Rolle (Token) |
|---|---|---|
| Katasterpapier | `#EEF1EC` | Seitengrund (`page`): kühles, leicht grünliches Grau wie eine Flurkarte |
| Blatt | `#FFFFFF` | Inhaltsblatt, Dialoge (`raised`); Zwischenfläche `#F6F7F4` (`surface`) |
| Tinte | `#1B2A35` | Text (`fg`); `muted` `#4A5761`, `subtle` `#66727C` |
| Petrol | `#0F5F66` | Handlung und Fokus (`primary`, `focus`) |
| Karmin | `#A61E3A` | die eine laute Farbe: Kopf des Kalenderblatts, Bildmarke, später „dein Besitz“ auf Karten |
| Siegelblau | `#24578F` | Information (`info`) |

Dunkel: Grund `#142026`, Fläche `#1B282F`, Blatt `#223139`, Tinte `#E3E9E5`, Petrol `#6CC3C2`, Karmin `#E57A8D`.
Kontrast-Thema bleibt Schwarz auf Weiß (Text 7:1, Fokus 3 px). Kartenskala wird auf eine Petrol-Folge umgestellt und
mit `validate_palette.js --ordinal` (Skill `dataviz`) geprüft. Negative Beträge: Minuszeichen plus `critical`, nie Farbe allein.

### Schrift
- **Fira Sans** (OFL 1.1, selbst gehostet über `@fontsource`) für Text und Bedienung. Fira stammt von FF Meta ab, der
  Hausschrift der Deutschen Bundespost: die Schrift deutscher Formulare und Ämter, gut lesbar auf kleinen Bildschirmen.
- **Fira Sans Condensed** für Überschriften und große Zahlen (Kontostand, Monat). Die schmale Breite trägt den Charakter,
  nicht eine zweite Familie.
- Zahlen immer mit `tabular-nums`. Skala 14 / 16 / 18 / 22 / 28 / 36 / 48 px, Grundtext 16 px, Zeilenhöhe 1,5,
  Lesespalte höchstens 72 Zeichen. Keine Versalien für Beschriftungen, Satzanfang groß.
- Ersetzt die Vorgabe „Inter Variable“ aus `03` §4.2 (deren Lizenzfrage entfällt damit).

### Layout
```
 Papier ──────────────────────────────────────────────────────────────
 │ ▣ Immo          │ Cockpit                      ┌────────┐  Konto    │
 │                 │                              │▀▀2026▀▀│  54.000 € │
 │ ▌Cockpit  ──────┤                              │  Nov.  │ [Weiter]  │
 │  Posteingang    │  ┌─ Blatt ──────────────────────────────────────┐ │
 │  Markt          │  │ Inhalt, linksbündig, Lesespalte              │ │
 │  Bestand        │  │                                              │ │
 │  Finanzen       │  └──────────────────────────────────────────────┘ │
```
- **Register:** Die Navigation ist das Register eines Aktenordners. Der aktive Eintrag ist ein weißer Reiter, der in das
  Inhaltsblatt übergeht (gleiche Fläche, Petrol-Kante links). Inaktive Einträge liegen auf dem Papier. Die Struktur
  zeigt, welcher Teil der Akte offen ist.
- **Inhaltsblatt:** Der Inhalt liegt auf einem weißen Blatt mit Haarlinie auf dem Papier. Innerhalb des Blatts gliedern
  Überschriften und Haarlinien, keine Kartenstapel. Kennzahlen stehen wie Zeilen eines Kontoauszugs: Beschriftung links,
  Betrag rechts, tabellarische Ziffern.
- **Abreißkalender (das eine laute Element):** Die Spielzeit steht als Kalenderblatt in der Kopfzeile, mit Karmin-Kopf
  (Jahr) und großem Monat in Fira Sans Condensed. „Weiter“ reißt das Blatt ab: eine kurze Bewegung, die genau zeigt, was
  passiert ist, und mit `prefers-reduced-motion` entfällt. Sonst gibt es keine Bewegung ohne Anlass.
- Rundung nach Rang: Blätter 2 px (Papier), Bedienelemente 6 px, Kalenderblatt 3 px. Schatten nur als Papierkante
  (`0 1px 0`), keine weichen Schatten unter Karten.
- Ausrichtung linksbündig, Beträge rechtsbündig. Mobil: Register wird Tab-Leiste unten, Kalenderblatt klein in der Zeitleiste.

### Grundsätze
1. Eine laute Stelle (Kalenderblatt), alles andere ruhig.
2. Struktur ist Information: Reiter, Haarlinien und Nummern nur, wo sie etwas bedeuten (Schritte im Startassistenten ja,
   Bereiche nein).
3. Wörter aus der Welt der Nutzer: Kontoauszug, Monatsabschluss, Posteingang, nicht Systembegriffe.
4. Keine Pillen, keine Mittelpunkte, keine Gedankenstriche, keine Pfeile an Knöpfen, keine Augenbrauen-Labels.

## Prüfung gegen den Auftrag (frontend-design, zweiter Durchgang)
- Erster Entwurf war ein „Bauplan“-Look (weiße Linien auf Blaupausenblau). Verworfen: Das ist das allgemeine Klischee für
  „Architektur“ und passt zu keinem Kauf- oder Geldvorgang. Ersetzt durch Katasterpapier und Aktenordner, die im
  deutschen Kaufprozess wirklich vorkommen.
- Zweite Schrift (eine Serifenschrift für Überschriften) verworfen: Serif-Display auf hellem Grund ist ein Standardmuster.
  Fira Sans Condensed hält eine Familie und gibt trotzdem eine eigene Stimme.
- Kein Creme-Grund, kein Terrakotta, kein Neon auf Schwarz, keine gleichförmigen Karten, keine Monospace-Beschriftung.

## Folgen
- Tokens in `packages/ui/src/tokens.css` neu belegt; Komponenten bleiben bei semantischen Tokens.
- Neue Bausteine in `apps/web`: `Kalenderblatt`, Register-Navigation, Inhaltsblatt, Kontoauszug-Zeile für Kennzahlen.
- Jede neue Oberfläche wird mit dem Skill `frontend-design` gegen dieses ADR gebaut; Diagramme mit dem Skill `dataviz`.
- Nach dem letzten Sprint (Z21) folgt ein eigener Design-Durchgang mit `frontend-design` über die ganze Oberfläche.

## Umsetzung und Abweichungen (Z5, 30.11.2026)
Kontrast nachgerechnet (WCAG, Text ≥ 4,5:1 gegen `page` und `raised`, Bedien-Grenzen und Fokus ≥ 3:1):
- **`subtle` hell `#5F6B75` statt `#66727C`**: `#66727C` erreicht auf Katasterpapier nur 4,32:1. `#5F6B75` hat 4,79:1
  (Papier) und 5,46:1 (Blatt). `#66727C` bleibt als `border-control` (4,32:1 bzw. 4,93:1, Grenze 3:1).
- Dunkel ergänzt: `muted` `#A9B5B3`, `subtle` `#8D9A9A`, `border-control` `#7D8B8E`, Siegelblau `info` `#8DB4E8`.
  Alle Textfarben ≥ 4,6:1 gegen Grund und Blatt; `on-karmin` dunkel ist Grund `#142026` (5,9:1).
- Datenreihe 1 nicht Petrol selbst (zu wenig Buntheit für den Farbcheck von `dataviz`), sondern `#009096` hell,
  `#1FA8A8` dunkel; Reihe 2 bleibt Orange. Beide Paare bestehen `validate_palette.js`.
- Kartenskala Petrol hell `#74B1AE #4C9897 #2B7A7D #135C61 #0A3D42`, dunkel `#2F7275 #3F8E8F #5AAAA9 #8ACBC8 #C4E8E4`,
  geprüft mit `validate_palette.js --ordinal` gegen Blatt und Grund (alle Prüfungen bestanden).
- Kontrast-Thema: Petrol `#063A3F`, Karmin `#7A0E25`, Siegelblau `#0A2F6E` (alle ≥ 10:1 auf Weiß), Papierkante entfällt.
- Kleingedrucktes (Fußzeile, Jahr im Kalenderkopf) 13 px, im kleinen Kalenderblatt der mobilen Zeitleiste 11 px.
- Neben der Papierkante gibt es genau einen weiteren Schatten, `schwebend`, nur für Menü, Tooltip und Dialog über dem Blatt.
