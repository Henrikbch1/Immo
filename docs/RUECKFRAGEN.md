# Rückfragen an dich (Stand 27.11.2026)

Alles unten blockiert nichts Akutes; ich arbeite mit dem genannten Standard weiter, bis du antwortest. Kurz mit Nummer antworten reicht (z. B. „Q2 ja, Q4 B“).

| # | Frage | Mein Standard | Dringlichkeit |
|---|---|---|---|
| Q1 | **Soll ich 02 und 03 jetzt auf Widersprüche zu 00/01/04/06 querlesen?** (Teil des alten Übergabe-Auftrags, bisher nicht gemacht; kostet ca. 1 Sonnet-Subagent) | ja, als nächster Schritt | vor Freigabe |
| Q2 | **Dein Wohn-/Zielort** als zusätzliche Referenzregion (und ob Start „Mein echtes Profil“ dort sofort laufen soll)? | nur die 23 Regionen aus `09` §6 | vor P2 |
| Q3 | **Webzugriff auf amtliche Seiten:** In dieser Sitzung waren gesetze-im-internet.de, bundesbank.de, ecb.europa.eu, haufe.de u. a. gesperrt. Kannst du die Hosts in der Umgebung freischalten (Netzwerk-Allowlist)? Sonst bleiben alle Zahlen in `09` unbelegt. | bleiben GESCHÄTZT | vor Strang W |
| Q4 | **Referenzregionen** in `09` §6: Passt die Auswahl (23)? Fehlt etwas Wichtiges (z. B. Lüneburg, Oldenburger Münsterland, Kreis Heinsberg), oder soll etwas raus? | wie vorgeschlagen | vor P2 |
| Q5 | **Historische Szenarien** H1–H4: noch ein fünftes (z. B. „Boom 2015–2021“ oder „Ruhrgebiet-Strukturwandel“) für die Fokusländer? | nein | vor P6 |
| Q6 | **Mietrecht II / CO₂-Korridor 2027:** Ich führe sie als „zukünftig, mit Wahrscheinlichkeit“, nicht als geltendes Recht (Beschluss nicht belegt). Einverstanden? | ja | P4 |
| Q7 | **Anrede „du“ (O7), Hosting Cloudflare (O11), UI-Kit shadcn (O1):** Empfehlungen aus `08` einfach freigeben? | ja, wie empfohlen | P0 |
| Q8 | **Wann willst du die Freigabe des Masterplans** und P0 starten? Danach ginge es mit Code los. | nach Q1 | – |

Nicht gefragt, aber von dir bei Gelegenheit zu klären (spätere Phasen): O13 Monetarisierung, O14 Lizenzen, O18 Mobile-Konten, O19 Spielname.

## Nachtrag nach Querlesen (27.11.)

| # | Frage | Mein Standard |
|---|---|---|
| Q9 | Standardregion für Persona „Einsteiger 2026“ und Tests: **Stadt Bremen** (statt bisher Leipzig)? | ja |
| Q10 | Lernstufen (5 Stufen in 03) und Lernpfad-Kapitel (10 in 01) sind nicht deckungsgleich. Soll ich die Zuordnung vorschlagen (Steuern bekommt ein eigenes Kapitel)? | ja, Vorschlag in der Plan-Konsolidierung |
| Q11 | Plan-Konsolidierung (Querlese-Beschlüsse in 02/03/06 einarbeiten) jetzt machen oder erst nach deiner Durchsicht? | jetzt |

Die Sachentscheidungen O-1…O-19 des Querlesens stehen in `plan/10-…` §5 – bei Widerspruch bitte melden.

## Nachtrag Primärprüfung (27.11.)

| # | Frage | Standard |
|---|---|---|
| Q12 | Für die Primärprüfung NDS/Bremen fehlen noch Hosts: `www.mw.niedersachsen.de`, `www.verkuendung-niedersachsen.de`, `www.voris.niedersachsen.de`, `www.bremen.de`, `www.rathaus.bremen.de`, `www.transparenz.bremen.de`. Freischalten (ich schlage es per Umgebungs-Änderung vor, du bestätigst im Dialog)? | ja, beim nächsten Batch |

## Nachtrag Umsetzung/Demo (27.11.)

| # | Frage | Standard |
|---|---|---|
| ~~Q13~~ | **Erledigt (29.11.2026):** Pages läuft, deployt von `main` und `claude/*`. **Vor Z0:** GitHub Pages aktivieren (*Settings → Pages → Source: GitHub Actions*). Deploy-Weg: **A** Sprint-Branch → PR nach `main` → Merge (Pages deployt von `main`) oder **B** Branch `claude/compassionate-hypatia-ty5f91` in *Settings → Environments → github-pages* als Deploy-Branch erlauben? | A |
| **Q14** | Ist das Repo öffentlich oder privat? Bei **privat** braucht Pages einen bezahlten GitHub-Plan, und die Seite ist trotzdem öffentlich im Web. Dürfen aggregierte Vault-/Datenpaket-Inhalte (Regeln, Kennzahlen mit Quelle) in die öffentliche Demo? | ja, nur aggregierte Daten mit Quellenvermerk; „Mein echtes Profil“ bleibt lokal |
| Q15 | Zielzeitpunkt/Tempo: ein Sprint pro 5-h-Fenster, also grob 1–2 Sprints pro Tag. Reihenfolge Z0→Z21 so recht (Meilenstein „Erste Wohnung“ = Z8)? | ja |

## Nachtrag Planüberarbeitung (03.12.)

| # | Frage | Standard |
|---|---|---|
| **Q16** | Neue Abhängigkeiten aus ADR 0013 Stufe 2: Base UI (Dialoge, Popover, Menüs; Z6), Immer (Kern-Entwürfe; Z6), `@tanstack/zod-adapter` (Suchparameter; Z6), d3-scale/d3-shape/d3-array statt ECharts (Z8), comlink + Web Worker (Z11, nur wenn messbar nötig). TanStack Form war schon entschieden (O2) und kommt in Z7. Einverstanden? | ja, wie in ADR 0013 empfohlen |
| Q17 | Sprint ZQ (Qualitätsfundament) vor Z6 einschieben, damit Tests, E2E, axe und Schichtregeln ab Z6 automatisch greifen? | ja |
| Q18 | Fälligkeit der Kaufnebenkosten im Spiel: bei Beurkundung (`02` Zeile 852) oder erst nach Zahlung des Kaufpreises (`03` S-19)? Z7 legt dafür den Parameter `acq.dauer.knkNachBeurkundung` an. | wie `02`: bei Beurkundung, GrESt mit Bescheid. **Entschieden 04.12.:** 1 Monat nach Beurkundung, vor oder mit der Kaufpreisfälligkeit; `02`/`03` angeglichen |

## Nachtrag Erlebnis und Lernen (22.12.)

| # | Frage | Standard |
|---|---|---|
| **Q19** | Reihenfolge aus `plan/13-erlebnis-und-lernen.md` §7: erst Folgen, Besichtigung, Unterlagen, Auflösung und Menschen, dann Design-Durchgang (ZD), dann Akademie, GmbH (heute Z34, früher Z23) zuletzt? | **Beantwortet 22.12.2026: „Mit Folgen starten“** (Sprint ZF erledigt). Rest der Reihenfolge wie vorgeschlagen |
| **Q20** | Objekte als Tuschezeichnung (Fassade und Grundriss aus dem Seed) statt Fotos oder 3D? | ja |
| **Q21** | Wissens-Block „Baukunde“ im Vault (höchstens 20 Notizen, Freigabe durch dich) und dafür die Hosts von BBSR und Umweltbundesamt freischalten? | ja, neben Paket 1 |
| **Q22** | Besichtigung mit begrenzten Blicken (etwa 8 von 14 Stellen, DESIGN), damit du Prioritäten lernst? Alternative: alles ansehen dürfen, dafür kostet jeder Termin mehr Aktionspunkte | **Beantwortet 27.12.2026: „Alles ansehen“**, der Termin kostet mehr Aktionspunkte (`plan/sprints/ZR.md`) |
| **Q23** | Gefällt das Aussehen von Grundriss, Karte und Hausansicht (ADR 0014)? Darauf baut der Rundgang auf | **Beantwortet 27.12.2026: „Ja, mit kleinen Änderungen“**: weniger Text, kurze Etage, keine beweglichen Möbel (`plan/sprints/ZR.md`, T7a) |

## Nachtrag Gesamtplanung (27.12.)

Alle offenen Punkte haben einen Sprint: `plan/11-umsetzung-sprints.md` §3.1. Der Rundgang (Z23 im ersten Entwurf) ist als ZR gebaut.

| # | Frage | Standard | Wann nötig |
|---|---|---|---|
| **Q24** | Reihenfolge ab Z24 so recht? Alternative: der kurze Weg zur Veröffentlichung (Z24, Z25, ZD, ZQ2, Z37), alles andere später als Update | wie geplant | vor Z28 |
| **Q25** | Drei Entwicklungs-Werkzeuge für ZQ2 (`size-limit`, `knip`, `dependency-cruiser`)? Sie landen nicht in der App | ja, wie ADR 0013 | vor ZQ2 |
| **Q26** | Lebensereignisse mit Geldwirkung (Krankheit, Trennung, Kind, Kurzarbeit) im Spiel? | ja, abschaltbar, sachlicher Ton | vor Z29 |
| **Q27** | Unterlagen selbst lesen (Z25): Was passiert mit einer wichtigen Stelle, die du überliest? Alternative: in jeder Stufe sofort zeigen und in die Akte legen, dann kostet Überlesen nie etwas | **Beantwortet 28.12.2026: „Erst nach dem Kauf“**: Standard und Profi zeigen sie erst nach dem Kauf oder wenn das Angebot weg ist, der Lernmodus sofort (`plan/sprints/Z25.md`) | erledigt |

**Nur du kannst das erledigen:**
1. GitHub, Settings, Pages: Quelle auf „GitHub Actions“ stellen.
2. Hosts `www.bbsr.bund.de` und `www.umweltbundesamt.de` freigeben (Q21), damit der Rundgang belegte Zeichen bekommt.
3. Usability-Test 2 nach `docs/qa/usability/test-2-leitfaden.md`, am besten vor ZD.
4. Q14 (öffentliche Daten) bestätigen, spätestens vor Z37. Dann auch Name des Spiels, Impressum, Hosting.
5. Repo `henrikbch1/ic` an eine Sitzung anhängen, wenn der Rückfluss in den Vault dran ist (ZW W5).
